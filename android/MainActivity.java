package io.github.ivotabako.later;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;

public final class MainActivity extends Activity {
    private ChannelFiles files;

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        files.result(request, result, data);
    }

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);

        WebView browser = new WebView(this);
        WebSettings settings = browser.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        browser.setWebViewClient(new LocalContentClient(this));
        files = new ChannelFiles(this, browser);
        browser.addJavascriptInterface(files, "LaterFiles");

        FrameLayout frame = new FrameLayout(this);
        frame.addView(browser);
        frame.setOnApplyWindowInsetsListener(new SystemBarPadding());
        setContentView(frame);
        browser.loadUrl(LocalContentClient.HOME);
    }

    // Android 15 draws edge to edge. Apply padding outside the WebView so
    // fixed controls remain above the navigation bar on older devices too.
    private static final class SystemBarPadding implements View.OnApplyWindowInsetsListener {
        @Override
        @SuppressWarnings("deprecation") // Compatible with API 26 through 35.
        public WindowInsets onApplyWindowInsets(View view, WindowInsets insets) {
            view.setPadding(
                insets.getSystemWindowInsetLeft(),
                insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),
                insets.getSystemWindowInsetBottom()
            );
            return insets;
        }
    }
}
