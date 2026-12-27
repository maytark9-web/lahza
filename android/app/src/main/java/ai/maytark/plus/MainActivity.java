package ai.maytark.plus;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

public class MainActivity extends Activity {

    private static final String START_URL = "https://lahza-20n.pages.dev/";
    private static final int REQ_FILE = 1001;

    private WebView web;
    private View splash;
    private View offline;
    private ValueCallback<Uri[]> filePathCallback;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        web = findViewById(R.id.web);
        splash = findViewById(R.id.splash);
        offline = findViewById(R.id.offline);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString());

        web.setBackgroundColor(Color.parseColor("#0B0B10"));
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                String host = u.getHost() == null ? "" : u.getHost().toLowerCase();
                // مطابقة دقيقة: أي دومين تاني (حتى لو بينتهي بنفس الاسم) يفتح برة التطبيق
                if (host.equals("lahza-20n.pages.dev") || host.endsWith(".lahza-20n.pages.dev")) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (ActivityNotFoundException ignored) { }
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                splash.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) showOffline();
            }

            @Override
            public void onReceivedHttpError(WebView v, WebResourceRequest req, android.webkit.WebResourceResponse res) {
                if (req.isForMainFrame() && res != null && res.getStatusCode() >= 500) showOffline();
            }
        });

        web.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void retry() {
                runOnUiThread(new Runnable() {
                    public void run() {
                        offline.setVisibility(View.GONE);
                        splash.setVisibility(View.VISIBLE);
                        web.loadUrl(START_URL);
                    }
                });
            }
        }, "PlusBridge");

        findViewById(R.id.retry).setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                offline.setVisibility(View.GONE);
                splash.setVisibility(View.VISIBLE);
                web.loadUrl(START_URL);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = cb;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("*/*");
                pick.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"video/*", "image/*"});
                Intent capture = new Intent(MediaStore.ACTION_VIDEO_CAPTURE);
                Intent chooser = Intent.createChooser(pick, "اختار فيديو");
                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{capture});
                try {
                    startActivityForResult(chooser, REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "مفيش تطبيق يفتح الملفات", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customView != null) { callback.onCustomViewHidden(); return; }
                customView = view;
                customViewCallback = callback;
                FrameLayout root = findViewById(R.id.root);
                root.addView(view, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                web.setVisibility(View.GONE);
            }

            @Override
            public void onHideCustomView() {
                if (customView == null) return;
                FrameLayout root = findViewById(R.id.root);
                root.removeView(customView);
                customView = null;
                web.setVisibility(View.VISIBLE);
                if (customViewCallback != null) customViewCallback.onCustomViewHidden();
                customViewCallback = null;
            }
        });

        findViewById(R.id.retry).setOnClickListener(v -> {
            offline.setVisibility(View.GONE);
            splash.setVisibility(View.VISIBLE);
            web.loadUrl(START_URL);
        });

        web.loadUrl(START_URL);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (filePathCallback == null) return;
            Uri[] out = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getData() != null) out = new Uri[]{data.getData()};
                else if (data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    out = new Uri[n];
                    for (int i = 0; i < n; i++) out[i] = data.getClipData().getItemAt(i).getUri();
                }
            }
            filePathCallback.onReceiveValue(out);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    private void showOffline() {
        splash.setVisibility(View.GONE);
        if (web.getUrl() != null && web.getUrl().startsWith("file:///android_asset/offline.html")) return;
        web.loadUrl("file:///android_asset/offline.html");
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            if (customView != null) {
                web.evaluateJavascript("document.exitFullscreen&&document.exitFullscreen()", null);
                return true;
            }
            handleBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    private void handleBack() {
        web.evaluateJavascript(
            "(function(){try{return !!(window.plusBack&&window.plusBack())}catch(e){return false}})()",
            value -> {
                if ("true".equals(value)) return;
                if (web.canGoBack()) { web.goBack(); return; }
                if (Build.VERSION.SDK_INT >= 21) moveTaskToBack(true);
                else finish();
            });
    }
}
