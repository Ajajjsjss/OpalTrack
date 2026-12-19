package com.opaltrack.mobile;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.text.InputFilter;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.GridLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Pure native Android start/connect screen (NO WebView at all).
 * - Guaranteed clickable native Android buttons & EditText fields
 * - Built-in on-screen numeric keypad (0-9, '.', backspace) so typing ALWAYS works
 * - Tests the PC connection directly in Java via HttpURLConnection with clear status text
 * - Includes direct "Demo ansehen" button to enter the dashboard immediately
 */
public class ConnectActivity extends Activity {
    public static final String PREFS = "opaltrack_native_prefs";
    public static final String KEY_URL = "pc_url";
    public static final String KEY_PIN = "pc_pin";
    public static final String EXTRA_FORCE = "extra_force";
    public static final String EXTRA_DEMO = "extra_demo";

    private EditText ipInput;
    private EditText pinInput;
    private EditText activeField;
    private TextView statusText;
    private Button connectBtn;

    private int dp(int v) {
        return (int) TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()
        );
    }

    private GradientDrawable roundedBox(int fillHex, int strokeHex, int strokeDp, int radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fillHex);
        d.setCornerRadius(dp(radiusDp));
        if (strokeDp > 0) d.setStroke(dp(strokeDp), strokeHex);
        return d;
    }

    private void updateFieldBorders() {
        ipInput.setBackground(roundedBox(
            Color.parseColor("#13131f"),
            activeField == ipInput ? Color.parseColor("#8b5cf6") : Color.parseColor("#2e2e46"),
            activeField == ipInput ? 2 : 1,
            12
        ));
        pinInput.setBackground(roundedBox(
            Color.parseColor("#13131f"),
            activeField == pinInput ? Color.parseColor("#38bdf8") : Color.parseColor("#2e2e46"),
            activeField == pinInput ? 2 : 1,
            12
        ));
    }

    private void appendKey(String ch) {
        EditText target = activeField != null ? activeField : ipInput;
        String cur = target.getText().toString();
        if (target == pinInput) {
            if (".".equals(ch) || cur.length() >= 6) return;
        }
        int pos = target.getSelectionStart();
        if (pos < 0 || pos > cur.length()) pos = cur.length();
        String next = cur.substring(0, pos) + ch + cur.substring(pos);
        if (target == pinInput && next.length() > 6) return;
        target.setText(next);
        target.setSelection(Math.min(pos + ch.length(), next.length()));
    }

    private void backspaceKey() {
        EditText target = activeField != null ? activeField : ipInput;
        String cur = target.getText().toString();
        if (cur.isEmpty()) return;
        int pos = target.getSelectionStart();
        if (pos <= 0 || pos > cur.length()) pos = cur.length();
        if (pos == 0) return;
        String next = cur.substring(0, pos - 1) + cur.substring(pos);
        target.setText(next);
        target.setSelection(Math.max(0, pos - 1));
    }

    private Button makeKeyButton(String label, boolean accent) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(accent ? Color.parseColor("#a78bfa") : Color.parseColor("#f5f5f9"));
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setBackground(roundedBox(Color.parseColor("#181826"), Color.parseColor("#32324c"), 1, 12));
        GridLayout.LayoutParams lp = new GridLayout.LayoutParams();
        lp.width = 0;
        lp.height = dp(52);
        lp.columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f);
        lp.setMargins(dp(4), dp(4), dp(4), dp(4));
        b.setLayoutParams(lp);
        return b;
    }

    private String normalizeUrl(String raw) {
        String u = raw == null ? "" : raw.trim();
        if (u.isEmpty()) return "";
        if (!u.startsWith("http://") && !u.startsWith("https://")) u = "http://" + u;
        while (u.endsWith("/")) u = u.substring(0, u.length() - 1);
        if (!u.matches(".*:\\d+$")) u = u + ":47322";
        return u;
    }

    private void showStatus(String msg, int colorHex) {
        statusText.setVisibility(View.VISIBLE);
        statusText.setText(msg);
        statusText.setTextColor(colorHex);
    }

    private void testAndOpenDashboard() {
        final String fullUrl = normalizeUrl(ipInput.getText().toString());
        final String pin = pinInput.getText().toString().trim();
        if (fullUrl.isEmpty() || pin.isEmpty()) {
            showStatus("Bitte PC-IP-Adresse und 6-stelligen PIN eingeben.", Color.parseColor("#fbbf24"));
            return;
        }
        connectBtn.setEnabled(false);
        connectBtn.setText("Verbinde...");
        showStatus("Teste Verbindung zu " + fullUrl + " ...", Color.parseColor("#9898ad"));

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(fullUrl + "/api/sync?pin=" + pin);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setRequestProperty("X-Opal-Pin", pin);
                conn.setConnectTimeout(4500);
                conn.setReadTimeout(4500);
                int code = conn.getResponseCode();
                if (code == 401) {
                    runOnUiThread(() -> {
                        connectBtn.setEnabled(true);
                        connectBtn.setText("Mit PC verbinden");
                        showStatus("Falscher PIN! Bitte prüfe den 6-stelligen PIN am PC.", Color.parseColor("#fb7185"));
                    });
                    return;
                }
                if (code != 200) {
                    runOnUiThread(() -> {
                        connectBtn.setEnabled(true);
                        connectBtn.setText("Mit PC verbinden");
                        showStatus("PC antwortete mit HTTP " + code, Color.parseColor("#fb7185"));
                    });
                    return;
                }
                // Consume body briefly so connection is clean
                BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream()));
                while (br.readLine() != null) { /* drain */ }
                br.close();

                SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
                prefs.edit().putString(KEY_URL, fullUrl).putString(KEY_PIN, pin).apply();

                runOnUiThread(() -> {
                    connectBtn.setEnabled(true);
                    connectBtn.setText("Mit PC verbinden");
                    Intent i = new Intent(ConnectActivity.this, MainActivity.class);
                    i.putExtra(KEY_URL, fullUrl);
                    i.putExtra(KEY_PIN, pin);
                    i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                    startActivity(i);
                    finish();
                });
            } catch (Exception ex) {
                final String err = ex.getMessage() == null ? ex.getClass().getSimpleName() : ex.getMessage();
                runOnUiThread(() -> {
                    connectBtn.setEnabled(true);
                    connectBtn.setText("Mit PC verbinden");
                    showStatus("PC nicht erreichbar (" + err + "). Gleiches WLAN? Windows-Firewall erlauben!", Color.parseColor("#fb7185"));
                });
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        String savedUrl = prefs.getString(KEY_URL, "");
        String savedPin = prefs.getString(KEY_PIN, "");
        boolean forceScreen = getIntent().getBooleanExtra(EXTRA_FORCE, false);

        // If already paired and user just opened the app icon, go straight to Dashboard
        if (!forceScreen && !savedUrl.isEmpty() && !savedPin.isEmpty()) {
            Intent i = new Intent(this, MainActivity.class);
            i.putExtra(KEY_URL, savedUrl);
            i.putExtra(KEY_PIN, savedPin);
            startActivity(i);
            finish();
            return;
        }

        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#050507"));
        window.setNavigationBarColor(Color.parseColor("#050507"));
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#050507"));
        scroll.setFillViewport(true);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            scroll.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(22), dp(20), dp(22));
        root.setBackgroundColor(Color.parseColor("#050507"));

        // Header
        TextView badge = new TextView(this);
        badge.setText("OPALTRACK • v1.3.0");
        badge.setTextColor(Color.parseColor("#8b5cf6"));
        badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        badge.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(badge);

        TextView title = new TextView(this);
        title.setText("Mit Windows-PC verbinden");
        title.setTextColor(Color.parseColor("#f5f5f9"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 23);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setPadding(0, dp(4), 0, dp(4));
        root.addView(title);

        TextView sub = new TextView(this);
        sub.setText("Öffne am PC: OpalTrack → Einstellungen → Android Handy-Sync (gleiches WLAN).");
        sub.setTextColor(Color.parseColor("#9898ad"));
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        sub.setPadding(0, 0, 0, dp(16));
        root.addView(sub);

        // IP Label + EditText
        TextView ipLabel = new TextView(this);
        ipLabel.setText("PC-IP-ADRESSE (z. B. 192.168.178.42)");
        ipLabel.setTextColor(Color.parseColor("#a78bfa"));
        ipLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        ipLabel.setTypeface(Typeface.DEFAULT_BOLD);
        ipLabel.setPadding(0, 0, 0, dp(5));
        root.addView(ipLabel);

        String displayUrl = savedUrl.replaceFirst("^https?://", "").replaceFirst(":47322/?$", "");
        ipInput = new EditText(this);
        ipInput.setHint("192.168.178.42");
        ipInput.setHintTextColor(Color.parseColor("#636378"));
        ipInput.setTextColor(Color.parseColor("#f5f5f9"));
        ipInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        ipInput.setSingleLine(true);
        ipInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        ipInput.setPadding(dp(14), dp(12), dp(14), dp(12));
        ipInput.setText(displayUrl);
        ipInput.setSelection(displayUrl.length());
        ipInput.setOnFocusChangeListener((v, hasFocus) -> {
            if (hasFocus) { activeField = ipInput; updateFieldBorders(); }
        });
        ipInput.setOnClickListener(v -> {
            activeField = ipInput; updateFieldBorders();
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(ipInput, InputMethodManager.SHOW_IMPLICIT);
        });
        root.addView(ipInput);

        // PIN Label + EditText
        TextView pinLabel = new TextView(this);
        pinLabel.setText("6-STELLIGER VERBINDUNGS-PIN");
        pinLabel.setTextColor(Color.parseColor("#38bdf8"));
        pinLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        pinLabel.setTypeface(Typeface.DEFAULT_BOLD);
        pinLabel.setPadding(0, dp(12), 0, dp(5));
        root.addView(pinLabel);

        pinInput = new EditText(this);
        pinInput.setHint("123456");
        pinInput.setHintTextColor(Color.parseColor("#636378"));
        pinInput.setTextColor(Color.parseColor("#f5f5f9"));
        pinInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        pinInput.setSingleLine(true);
        pinInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        pinInput.setFilters(new InputFilter[]{new InputFilter.LengthFilter(6)});
        pinInput.setPadding(dp(14), dp(12), dp(14), dp(12));
        pinInput.setText(savedPin);
        pinInput.setSelection(savedPin.length());
        pinInput.setOnFocusChangeListener((v, hasFocus) -> {
            if (hasFocus) { activeField = pinInput; updateFieldBorders(); }
        });
        pinInput.setOnClickListener(v -> {
            activeField = pinInput; updateFieldBorders();
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(pinInput, InputMethodManager.SHOW_IMPLICIT);
        });
        root.addView(pinInput);

        // Field switcher
        LinearLayout switchRow = new LinearLayout(this);
        switchRow.setOrientation(LinearLayout.HORIZONTAL);
        switchRow.setPadding(0, dp(10), 0, dp(8));

        Button toIp = new Button(this);
        toIp.setText("Eingabe: IP");
        toIp.setAllCaps(false);
        toIp.setTextColor(Color.parseColor("#f5f5f9"));
        toIp.setBackground(roundedBox(Color.parseColor("#181826"), Color.parseColor("#383854"), 1, 10));
        LinearLayout.LayoutParams swLp1 = new LinearLayout.LayoutParams(0, dp(40), 1f);
        swLp1.setMargins(0, 0, dp(4), 0);
        toIp.setLayoutParams(swLp1);
        toIp.setOnClickListener(v -> { activeField = ipInput; ipInput.requestFocus(); updateFieldBorders(); });

        Button toPin = new Button(this);
        toPin.setText("Eingabe: PIN");
        toPin.setAllCaps(false);
        toPin.setTextColor(Color.parseColor("#f5f5f9"));
        toPin.setBackground(roundedBox(Color.parseColor("#181826"), Color.parseColor("#383854"), 1, 10));
        LinearLayout.LayoutParams swLp2 = new LinearLayout.LayoutParams(0, dp(40), 1f);
        swLp2.setMargins(dp(4), 0, 0, 0);
        toPin.setLayoutParams(swLp2);
        toPin.setOnClickListener(v -> { activeField = pinInput; pinInput.requestFocus(); updateFieldBorders(); });

        switchRow.addView(toIp);
        switchRow.addView(toPin);
        root.addView(switchRow);

        // Built-in Keypad
        GridLayout grid = new GridLayout(this);
        grid.setColumnCount(3);
        String[] keys = {"1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"};
        for (final String k : keys) {
            Button btn = makeKeyButton(k, ".".equals(k) || "⌫".equals(k));
            btn.setOnClickListener(v -> {
                if ("⌫".equals(k)) backspaceKey();
                else appendKey(k);
            });
            grid.addView(btn);
        }
        root.addView(grid);

        // Status message
        statusText = new TextView(this);
        statusText.setVisibility(View.GONE);
        statusText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        statusText.setGravity(Gravity.CENTER);
        statusText.setPadding(0, dp(10), 0, dp(6));
        root.addView(statusText);

        // Connect button
        connectBtn = new Button(this);
        connectBtn.setText("Mit PC verbinden");
        connectBtn.setAllCaps(false);
        connectBtn.setTextColor(Color.parseColor("#07070b"));
        connectBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        connectBtn.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable grad = new GradientDrawable(
            GradientDrawable.Orientation.LEFT_RIGHT,
            new int[]{Color.parseColor("#a78bfa"), Color.parseColor("#8b5cf6"), Color.parseColor("#38bdf8")}
        );
        grad.setCornerRadius(dp(14));
        connectBtn.setBackground(grad);
        LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(52)
        );
        cLp.setMargins(0, dp(10), 0, 0);
        connectBtn.setLayoutParams(cLp);
        connectBtn.setOnClickListener(v -> testAndOpenDashboard());
        root.addView(connectBtn);

        // Demo button
        Button demoBtn = new Button(this);
        demoBtn.setText("Demo ansehen (ohne PC)");
        demoBtn.setAllCaps(false);
        demoBtn.setTextColor(Color.parseColor("#d4d4e4"));
        demoBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        demoBtn.setBackground(roundedBox(Color.parseColor("#141420"), Color.parseColor("#2e2e46"), 1, 12));
        LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(46)
        );
        dLp.setMargins(0, dp(8), 0, 0);
        demoBtn.setLayoutParams(dLp);
        demoBtn.setOnClickListener(v -> {
            Intent i = new Intent(ConnectActivity.this, MainActivity.class);
            i.putExtra(EXTRA_DEMO, true);
            startActivity(i);
            finish();
        });
        root.addView(demoBtn);

        scroll.addView(root);
        setContentView(scroll);

        activeField = ipInput;
        updateFieldBorders();
    }
}
