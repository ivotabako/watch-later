package io.github.ivotabako.later;

import android.net.Uri;
import android.text.Html;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONObject;

/** Read only public channel metadata on the WebView request thread. */
final class ChannelProfile {
    static boolean isChannel(String url) {
        return url != null && Uri.decode(url).matches(
            "https://www\\.youtube\\.com/(?:@|channel/|user/|c/)[\\p{L}\\p{M}\\p{N}_.·-]{1,120}");
    }

    private static String property(String head, String key) {
        // YouTube varies attribute order and can use itemprop instead of Open Graph.
        String field = "image".equals(key) ? "image" : "name";
        Matcher match = Pattern.compile("<meta\\b(?=[^>]*(?:property=[\"']og:" + key
                + "[\"']|itemprop=[\"']" + field + "[\"']))[^>]*?content=[\"']([^\"']+)[\"']",
                Pattern.CASE_INSENSITIVE).matcher(head);
        return match.find() ? Html.fromHtml(match.group(1), Html.FROM_HTML_MODE_LEGACY).toString() : "";
    }

    static WebResourceResponse fetch(String url) {
        HttpURLConnection connection = null;
        JSONObject data = new JSONObject();
        try {
            if (isChannel(url)) {
                connection = (HttpURLConnection) new URL(Uri.encode(url, ":/@")).openConnection();
                connection.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36");
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(5000);
                connection.setReadTimeout(5000);
                if (connection.getResponseCode() == 200) {
                    try (InputStreamReader input = new InputStreamReader(
                            connection.getInputStream(), StandardCharsets.UTF_8)) {
                        StringBuilder head = new StringBuilder();
                        char[] buffer = new char[8192];
                        int n;
                        while (head.length() < 524288 && (n = input.read(buffer)) > 0) {
                            head.append(buffer, 0, n);
                            if (head.indexOf("</head>") >= 0) break;
                        }
                        data.put("name", property(head.toString(), "title"));
                        data.put("image", property(head.toString(), "image"));
                    }
                }
            }
        } catch (Exception unavailable) {
            // Offline and restricted channels retain the saved handle.
        } finally {
            if (connection != null) connection.disconnect();
        }
        return new WebResourceResponse("application/json", "UTF-8",
                new ByteArrayInputStream(data.toString().getBytes(StandardCharsets.UTF_8)));
    }
}
