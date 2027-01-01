package io.github.ivotabako.later;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** Only the document chosen by the user is accessible. No storage permission needed. */
public final class ChannelFiles {
    private static final int OPEN = 31, SAVE = 32;
    private static final int LIMIT = 5 * 1024 * 1024;
    private final Activity activity;
    private final WebView browser;
    private String pending;

    ChannelFiles(Activity activity, WebView browser) {
        this.activity = activity;
        this.browser = browser;
    }

    @JavascriptInterface public void open() { choose(null); }
    @JavascriptInterface public void save(String json) {
        if (json != null) choose(json);
    }

    private void choose(final String json) {
        activity.runOnUiThread(new Runnable() {
            public void run() {
                if (!LocalContentClient.HOME.equals(browser.getUrl())) return;
                pending = json;
                Intent intent = new Intent(json == null ? Intent.ACTION_OPEN_DOCUMENT : Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(json == null ? "*/*" : "application/json");
                if (json != null) intent.putExtra(Intent.EXTRA_TITLE, "later-channels.json");
                try {
                    activity.startActivityForResult(intent, json == null ? OPEN : SAVE);
                } catch (RuntimeException unavailable) {
                    pending = null;
                    message("Could not open the file picker.");
                }
            }
        });
    }

    private void message(String text) {
        activity.runOnUiThread(new Runnable() {
            public void run() {
                if (LocalContentClient.HOME.equals(browser.getUrl())) {
                    browser.evaluateJavascript("window.laterMessage(" + JSONObject.quote(text) + ")", null);
                }
            }
        });
    }

    void result(int request, int result, Intent data) {
        if (request != OPEN && request != SAVE) return;
        final String json = pending;
        pending = null;
        if (result != Activity.RESULT_OK || data == null) return;
        final Uri uri = data.getData();
        if (uri == null || !"content".equals(uri.getScheme()) || (request == SAVE && json == null)) {
            message("Please choose the file again.");
            return;
        }
        new Thread(new Runnable() {
            public void run() {
                try {
                    if (request == SAVE) {
                        try (OutputStream out = activity.getContentResolver().openOutputStream(uri, "wt")) {
                            out.write(json.getBytes(StandardCharsets.UTF_8));
                        }
                        message("Channels exported");
                        return;
                    }
                    try (InputStream in = activity.getContentResolver().openInputStream(uri)) {
                        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                        byte[] buffer = new byte[8192];
                        int n;
                        while ((n = in.read(buffer)) != -1) {
                            if (bytes.size() + n > LIMIT) {
                                message("Choose a file up to 5 MB.");
                                return;
                            }
                            bytes.write(buffer, 0, n);
                        }
                        String text = JSONObject.quote(bytes.toString("UTF-8"));
                        browser.post(new Runnable() {
                            public void run() {
                                if (LocalContentClient.HOME.equals(browser.getUrl())) {
                                    browser.evaluateJavascript("window.receiveChannels(" + text + ")", null);
                                }
                            }
                        });
                    }
                } catch (Exception failure) {
                    message(request == SAVE ? "Could not save channels." : "Could not read the file.");
                }
            }
        }).start();
    }
}
