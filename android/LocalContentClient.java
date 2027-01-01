package io.github.ivotabako.later;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.IOException;

/** Serves the packaged UI offline and delegates link opening to Android. */
final class LocalContentClient extends WebViewClient {
    // This origin owns localStorage. Keep it stable across upgrades.
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    static final String HOME = ORIGIN + "/index.html";

    private final Activity activity;

    LocalContentClient(Activity activity) {
        this.activity = activity;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        String url = uri.toString();
        if (HOME.equals(url)) {
            return asset("index.html", "text/html");
        }


        if (!request.isForMainFrame() && url.startsWith(ORIGIN + "/profile?")) {
            return ChannelProfile.fetch(uri.getQueryParameter("url"));
        }
        if (!request.isForMainFrame() && "https".equals(uri.getScheme())
                && ("i.ytimg.com".equals(uri.getHost())
                    || ("unavatar.io".equals(uri.getHost()) && uri.getPath().startsWith("/youtube/"))
                    || "yt3.ggpht.com".equals(uri.getHost())
                    || "yt3.googleusercontent.com".equals(uri.getHost()))) {
            return null; // Only thumbnails may use the network inside the WebView.
        }
        return blocked();
    }

    private WebResourceResponse asset(String path, String mimeType) {
        try {
            return new WebResourceResponse(mimeType, "UTF-8", activity.getAssets().open(path));
        } catch (IOException missing) {
            // A missing file must never fall back to a network request.
            return blocked();
        }
    }

    private static WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "UTF-8", null);
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (HOME.equals(uri.toString())) return false;

        boolean webLink = "https".equals(uri.getScheme()) || "http".equals(uri.getScheme());
        if (request.isForMainFrame() && webLink && uri.getHost() != null) {
            if (ChannelProfile.isChannel(uri.toString())) {
                try {
                    activity.startActivity(new Intent(Intent.ACTION_VIEW, uri)
                            .setPackage("com.google.android.youtube"));
                    return true;
                } catch (ActivityNotFoundException missing) {
                    // Fall back to the default web handler.
                }
            }
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException missing) {
                Toast.makeText(activity, "Install a browser to open links.",
                               Toast.LENGTH_LONG).show();
            }
        }
        return true;
    }
}
