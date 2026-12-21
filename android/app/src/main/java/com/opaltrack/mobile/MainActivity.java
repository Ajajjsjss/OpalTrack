package com.opaltrack.mobile;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONObject;

/**
 * Hosts the OpalTrack dark glass dashboard WebView with a guaranteed native
 * Android top bar ("PC" button always opens the pure-native ConnectActivity).
 */
public class MainActivity extends Activity {
    private WebView webView;
    private String pcUrl = "";
    private String pcPin = "";
    private boolean demoMode = false;

    private int dp(int v) {
        return (int) TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()
        );
    }

    private void openConnectScreen() {
        Intent i = new Intent(this, ConnectActivity.class);
        i.putExtra(ConnectActivity.EXTRA_FORCE, true);
        startActivity(i);
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        SharedPreferences prefs = getSharedPreferences(ConnectActivity.PREFS, MODE_PRIVATE);
        demoMode = getIntent().getBooleanExtra(ConnectActivity.EXTRA_DEMO, false);
        pcUrl = getIntent().getStringExtra(ConnectActivity.KEY_URL);
        if (pcUrl == null) pcUrl = prefs.getString(ConnectActivity.KEY_URL, "");
        pcPin = getIntent().getStringExtra(ConnectActivity.KEY_PIN);
        if (pcPin == null) pcPin = prefs.getString(ConnectActivity.KEY_PIN, "");

        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#050507"));
        window.setNavigationBarColor(Color.parseColor("#07070b"));

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#050507"));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets ime = insets.getInsets(WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
                return insets;
            });
        }

        // Guaranteed native Android top control strip (works even if WebView is ignored)
        LinearLayout topStrip = new LinearLayout(this);
        topStrip.setOrientation(LinearLayout.HORIZONTAL);
        topStrip.setGravity(Gravity.CENTER_VERTICAL);
        topStrip.setPadding(dp(12), dp(6), dp(12), dp(6));
        topStrip.setBackgroundColor(Color.parseColor("#0a0a12"));

        TextView label = new TextView(this);
        label.setText(demoMode ? "OpalTrack v1.8.0 • Demo" : "OpalTrack v1.8.0");
        label.setTextColor(Color.parseColor("#9898ad"));
        label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams lblLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        label.setLayoutParams(lblLp);
        topStrip.addView(label);

        Button switchPcBtn = new Button(this);
        switchPcBtn.setText("PC IP / PIN");
        switchPcBtn.setAllCaps(false);
        switchPcBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        switchPcBtn.setTextColor(Color.parseColor("#f5f5f9"));
        GradientDrawable btnBg = new GradientDrawable();
        btnBg.setColor(Color.parseColor("#1f1f33"));
        btnBg.setCornerRadius(dp(8));
        btnBg.setStroke(dp(1), Color.parseColor("#4a4a70"));
        switchPcBtn.setBackground(btnBg);
        switchPcBtn.setPadding(dp(12), dp(4), dp(12), dp(4));
        switchPcBtn.setMinimumHeight(dp(30));
        switchPcBtn.setOnClickListener(v -> openConnectScreen());
        topStrip.addView(switchPcBtn);

        root.addView(topStrip);

        webView = new WebView(this);
        webView.setLayoutParams(new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
        ));
        webView.setBackgroundColor(Color.parseColor("#050507"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.addJavascriptInterface(new OpalNativeBridge(), "OpalNative");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (demoMode) {
                    view.evaluateJavascript("window.onNativeDemo && window.onNativeDemo();", null);
                } else if (!pcUrl.isEmpty() && !pcPin.isEmpty()) {
                    String jsUrl = JSONObject.quote(pcUrl);
                    String jsPin = JSONObject.quote(pcPin);
                    view.evaluateJavascript(
                        "window.onNativeConnect && window.onNativeConnect(" + jsUrl + ", " + jsPin + ");",
                        null
                    );
                }
            }
        });

        root.addView(webView);
        setContentView(root);
        webView.loadUrl("file:///android_asset/www/index.html");
    }

    private class OpalNativeBridge {
        @JavascriptInterface
        public boolean isNativeAndroid() { return true; }

        @JavascriptInterface
        public void openConnectDialog(final String currentUrl, final String currentPin) {
            runOnUiThread(() -> openConnectScreen());
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) { webView.destroy(); webView = null; }
        super.onDestroy();
    }
}
