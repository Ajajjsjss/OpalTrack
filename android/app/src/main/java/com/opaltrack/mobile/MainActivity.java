package com.opaltrack.mobile;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.text.InputFilter;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView webView;

    @SuppressLint({"SetJavaScriptEnabled", "ClickableViewAccessibility", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#050507"));
        window.setNavigationBarColor(Color.parseColor("#07070b"));
        window.setSoftInputMode(
            WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE |
            WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN
        );

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#050507"));
        root.setLayoutParams(new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets ime = insets.getInsets(WindowInsets.Type.ime());
                int bottom = Math.max(bars.bottom, ime.bottom);
                v.setPadding(bars.left, bars.top, bars.right, bottom);
                return insets;
            });
        } else {
            root.setFitsSystemWindows(true);
        }

        webView = new WebView(this);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));
        webView.setBackgroundColor(Color.parseColor("#050507"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        webView.setOnTouchListener((v, event) -> {
            if (event.getAction() == MotionEvent.ACTION_DOWN || event.getAction() == MotionEvent.ACTION_UP) {
                if (!v.hasFocus()) {
                    v.requestFocus();
                }
            }
            return false;
        });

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
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);

        // Native Android EditText bridge — guaranteed keyboard input on ALL Android phones
        webView.addJavascriptInterface(new OpalNativeBridge(), "OpalNative");

        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                return super.onConsoleMessage(consoleMessage);
            }
        });

        root.addView(webView);
        setContentView(root);
        webView.requestFocus(View.FOCUS_DOWN);

        if (savedInstanceState == null) {
            webView.loadUrl("file:///android_asset/www/index.html");
        } else {
            webView.restoreState(savedInstanceState);
        }
    }

    private int dp(int value) {
        return (int) TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()
        );
    }

    private EditText createDarkEditText(String hint, String initialText, int inputType, int maxLen) {
        EditText et = new EditText(this);
        et.setHint(hint);
        et.setHintTextColor(Color.parseColor("#7a7a92"));
        et.setTextColor(Color.parseColor("#f5f5f9"));
        et.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        et.setSingleLine(true);
        et.setInputType(inputType);
        et.setPadding(dp(14), dp(12), dp(14), dp(12));
        if (maxLen > 0) {
            et.setFilters(new InputFilter[]{new InputFilter.LengthFilter(maxLen)});
        }
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#181826"));
        bg.setCornerRadius(dp(12));
        bg.setStroke(dp(1), Color.parseColor("#3a3a55"));
        et.setBackground(bg);
        if (initialText != null && !initialText.isEmpty()) {
            et.setText(initialText);
            et.setSelection(initialText.length());
        }
        return et;
    }

    private void showSoftKeyboard(final View view) {
        view.requestFocus();
        view.postDelayed(() -> {
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) {
                imm.showSoftInput(view, InputMethodManager.SHOW_IMPLICIT);
            }
        }, 120);
    }

    private class OpalNativeBridge {
        @JavascriptInterface
        public boolean isNativeAndroid() {
            return true;
        }

        @JavascriptInterface
        public void openConnectDialog(final String currentUrl, final String currentPin) {
            runOnUiThread(() -> {
                LinearLayout layout = new LinearLayout(MainActivity.this);
                layout.setOrientation(LinearLayout.VERTICAL);
                layout.setPadding(dp(20), dp(14), dp(20), dp(6));
                layout.setBackgroundColor(Color.parseColor("#0c0c14"));

                TextView ipLabel = new TextView(MainActivity.this);
                ipLabel.setText("PC-IP-Adresse (z. B. 192.168.178.42)");
                ipLabel.setTextColor(Color.parseColor("#a1a1b5"));
                ipLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
                ipLabel.setPadding(0, 0, 0, dp(6));
                layout.addView(ipLabel);

                String cleanUrl = currentUrl == null ? "" : currentUrl
                    .replaceFirst("^https?://", "")
                    .replaceFirst(":47322/?$", "");
                final EditText ipInput = createDarkEditText(
                    "192.168.178.42",
                    cleanUrl,
                    InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI,
                    80
                );
                layout.addView(ipInput);

                TextView pinLabel = new TextView(MainActivity.this);
                pinLabel.setText("6-stelliger Verbindungs-PIN");
                pinLabel.setTextColor(Color.parseColor("#a1a1b5"));
                pinLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
                pinLabel.setPadding(0, dp(14), 0, dp(6));
                layout.addView(pinLabel);

                final EditText pinInput = createDarkEditText(
                    "123456",
                    currentPin == null ? "" : currentPin,
                    InputType.TYPE_CLASS_NUMBER,
                    6
                );
                pinInput.setGravity(Gravity.CENTER_VERTICAL);
                layout.addView(pinInput);

                AlertDialog dialog = new AlertDialog.Builder(MainActivity.this, AlertDialog.THEME_DEVICE_DEFAULT_DARK)
                    .setTitle("Mit Windows-PC verbinden")
                    .setView(layout)
                    .setPositiveButton("Verbinden", (d, which) -> {
                        String url = ipInput.getText().toString().trim();
                        String pin = pinInput.getText().toString().trim();
                        String jsUrl = JSONObject.quote(url);
                        String jsPin = JSONObject.quote(pin);
                        webView.evaluateJavascript(
                            "window.onNativeConnect && window.onNativeConnect(" + jsUrl + ", " + jsPin + ");",
                            null
                        );
                    })
                    .setNegativeButton("Abbrechen", null)
                    .create();

                if (dialog.getWindow() != null) {
                    dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
                }
                dialog.show();
                showSoftKeyboard(ipInput);
            });
        }

        @JavascriptInterface
        public void openSearchDialog(final String currentQuery) {
            runOnUiThread(() -> {
                LinearLayout layout = new LinearLayout(MainActivity.this);
                layout.setOrientation(LinearLayout.VERTICAL);
                layout.setPadding(dp(20), dp(14), dp(20), dp(6));
                layout.setBackgroundColor(Color.parseColor("#0c0c14"));

                final EditText qInput = createDarkEditText(
                    "Suchen...",
                    currentQuery == null ? "" : currentQuery,
                    InputType.TYPE_CLASS_TEXT,
                    80
                );
                layout.addView(qInput);

                AlertDialog dialog = new AlertDialog.Builder(MainActivity.this, AlertDialog.THEME_DEVICE_DEFAULT_DARK)
                    .setTitle("Suchen")
                    .setView(layout)
                    .setPositiveButton("Filtern", (d, which) -> {
                        String q = JSONObject.quote(qInput.getText().toString().trim());
                        webView.evaluateJavascript("window.onNativeSearch && window.onNativeSearch(" + q + ");", null);
                    })
                    .setNeutralButton("Löschen", (d, which) ->
                        webView.evaluateJavascript("window.onNativeSearch && window.onNativeSearch('');", null)
                    )
                    .setNegativeButton("Abbrechen", null)
                    .create();

                if (dialog.getWindow() != null) {
                    dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
                }
                dialog.show();
                showSoftKeyboard(qInput);
            });
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.requestFocus();
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
