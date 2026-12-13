package io.github.ivotabako.later;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import java.io.IOException;

public final class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/index.html";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WebView view = new WebView(this);
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(view);
        frame.setOnApplyWindowInsetsListener(new android.view.View.OnApplyWindowInsetsListener() {
            public android.view.WindowInsets onApplyWindowInsets(android.view.View v, android.view.WindowInsets insets) {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                         insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
                return insets;
            }
        });
        WebSettings settings = view.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        view.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (HOME.equals(uri.toString())) {
                    try {
                        return new WebResourceResponse("text/html", "UTF-8", getAssets().open("index.html"));
                    } catch (IOException missing) {
                        return new WebResourceResponse("text/plain", "UTF-8", null);
                    }
                }
                if (!req.isForMainFrame() && "https".equals(uri.getScheme())
                        && "i.ytimg.com".equals(uri.getHost())) return null;
                return new WebResourceResponse("text/plain", "UTF-8", null);
            }

            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (HOME.equals(uri.toString())) return false;
                if (req.isForMainFrame() && "https".equals(uri.getScheme()) && "youtu.be".equals(uri.getHost())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (ActivityNotFoundException e) {
                        Toast.makeText(MainActivity.this, "Install YouTube or a browser to play videos.", Toast.LENGTH_LONG).show();
                    }
                }
                return true;
            }
        });
        setContentView(frame);
        view.loadUrl(HOME);
    }
}
