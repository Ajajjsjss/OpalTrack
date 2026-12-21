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
import java.net.ConnectException;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;

/**
 * Pure native Android start/connect screen (NO WebView).
 * - Explicit IP, Port (default 47322), and 6-digit PIN fields
 * - Built-in touch keypad (0-9, '.', backspace)
 * - 2-step HTTP diagnostic (/api/ping -> /api/sync) showing exact URL tested
 * - Direct "Demo ansehen" button
 */
public class ConnectActivity extends Activity {
    public static final String PREFS = "opaltrack_native_prefs";
    public static final String KEY_URL = "pc_url";
    public static final String KEY_PIN = "pc_pin";
    public static final String EXTRA_FORCE = "extra_force";
    public static final String EXTRA_DEMO = "extra_demo";
    public static final String DEFAULT_PORT = "47322";

    private EditText ipInput;
    private EditText portInput;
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
            Color.parseColor("#1a1a1e"),
            activeField == ipInput ? Color.parseColor("#7c6cf6") : Color.parseColor("#2e2e36"),
            activeField == ipInput ? 2 : 1,
            12
        ));
        portInput.setBackground(roundedBox(
            Color.parseColor("#1a1a1e"),
            activeField == portInput ? Color.parseColor("#ff6a1a") : Color.parseColor("#2e2e36"),
            activeField == portInput ? 2 : 1,
            12
        ));
        pinInput.setBackground(roundedBox(
            Color.parseColor("#1a1a1e"),
            activeField == pinInput ? Color.parseColor("#34d399") : Color.parseColor("#2e2e36"),
            activeField == pinInput ? 2 : 1,
            12
        ));
    }

    private void appendKey(String ch) {
        EditText target = activeField != null ? activeField : ipInput;
        String cur = target.getText().toString();
        if (target == pinInput && (".".equals(ch) || cur.length() >= 6)) return;
        if (target == portInput && (".".equals(ch) || cur.length() >= 5)) return;
        int pos = target.getSelectionStart();
        if (pos < 0 || pos > cur.length()) pos = cur.length();
        String next = cur.substring(0, pos) + ch + cur.substring(pos);
        if (target == pinInput && next.length() > 6) return;
        if (target == portInput && next.length() > 5) return;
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
        b.setTextColor(accent ? Color.parseColor("#c7c0ff") : Color.parseColor("#f4f4f7"));
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setBackground(roundedBox(Color.parseColor("#1a1a1e"), Color.parseColor("#2e2e36"), 1, 12));
        GridLayout.LayoutParams lp = new GridLayout.LayoutParams();
        lp.width = 0;
        lp.height = dp(50);
        lp.columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f);
        lp.setMargins(dp(4), dp(4), dp(4), dp(4));
        b.setLayoutParams(lp);
        return b;
    }

    private String buildFullUrl() {
        String rawIp = ipInput.getText().toString().trim();
        String rawPort = portInput.getText().toString().trim();
        if (rawIp.isEmpty()) return "";

        // Strip protocol and trailing slashes if user pasted full URL
        String host = rawIp.replaceFirst("^https?://", "").replaceAll("/.*$", "").trim();
        String port = rawPort.isEmpty() ? DEFAULT_PORT : rawPort.replaceAll("[^0-9]", "");
        if (port.isEmpty()) port = DEFAULT_PORT;

        // If user typed "192.168.1.10:47322" inside the IP field, extract port cleanly
        if (host.contains(":")) {
            String[] parts = host.split(":", 2);
            host = parts[0].trim();
            if (parts.length > 1 && !parts[1].trim().isEmpty()) {
                port = parts[1].replaceAll("[^0-9]", "");
                final String extractedPort = port;
                runOnUiThread(() -> portInput.setText(extractedPort));
            }
        }
        return "http://" + host + ":" + port;
    }

    private void showStatus(String msg, int colorHex) {
        statusText.setVisibility(View.VISIBLE);
        statusText.setText(msg);
        statusText.setTextColor(colorHex);
    }

    private void resetConnectBtn() {
        connectBtn.setEnabled(true);
        connectBtn.setText("Mit PC verbinden");
    }

    private void testAndOpenDashboard() {
        final String fullUrl = buildFullUrl();
        final String pin = pinInput.getText().toString().trim();
        if (fullUrl.isEmpty() || pin.isEmpty()) {
            showStatus("Bitte PC-IP-Adresse, Port (47322) und 6-stelligen PIN eingeben.", Color.parseColor("#fbbf24"));
            return;
        }
        connectBtn.setEnabled(false);
        connectBtn.setText("Verbinde...");
        showStatus("Prüfe " + fullUrl + "/api/ping ...", Color.parseColor("#9898a8"));

        new Thread(() -> {
            HttpURLConnection pingConn = null;
            HttpURLConnection syncConn = null;
            try {
                // Step 1: Ping PC server explicitly on chosen port (default 47322)
                URL pingUrl = new URL(fullUrl + "/api/ping");
                pingConn = (HttpURLConnection) pingUrl.openConnection();
                pingConn.setRequestMethod("GET");
                pingConn.setConnectTimeout(4500);
                pingConn.setReadTimeout(4500);
                int pingCode = pingConn.getResponseCode();
                if (pingCode != 200) {
                    runOnUiThread(() -> {
                        resetConnectBtn();
                        showStatus("Fehler bei " + fullUrl + "/api/ping (HTTP " + pingCode + "). Läuft OpalTrack am PC?", Color.parseColor("#fb7185"));
                    });
                    return;
                }
                pingConn.disconnect();
                pingConn = null;

                // Step 2: Sync with PIN
                runOnUiThread(() -> showStatus("PC erreichbar! Prüfe PIN auf " + fullUrl + " ...", Color.parseColor("#c7c0ff")));
                URL syncUrl = new URL(fullUrl + "/api/sync?pin=" + pin);
                syncConn = (HttpURLConnection) syncUrl.openConnection();
                syncConn.setRequestMethod("GET");
                syncConn.setRequestProperty("X-Opal-Pin", pin);
                syncConn.setConnectTimeout(5000);
                syncConn.setReadTimeout(5000);
                int syncCode = syncConn.getResponseCode();
                if (syncCode == 401) {
                    runOnUiThread(() -> {
                        resetConnectBtn();
                        showStatus("PC erreicht auf " + fullUrl + ", aber PIN ist falsch!", Color.parseColor("#fb7185"));
                    });
                    return;
                }
                if (syncCode != 200) {
                    runOnUiThread(() -> {
                        resetConnectBtn();
                        showStatus("Sync fehlgeschlagen (HTTP " + syncCode + ") auf " + fullUrl, Color.parseColor("#fb7185"));
                    });
                    return;
                }
                BufferedReader br = new BufferedReader(new InputStreamReader(syncConn.getInputStream()));
                while (br.readLine() != null) { /* drain */ }
                br.close();

                SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
                prefs.edit().putString(KEY_URL, fullUrl).putString(KEY_PIN, pin).apply();

                runOnUiThread(() -> {
                    resetConnectBtn();
                    Intent i = new Intent(ConnectActivity.this, MainActivity.class);
                    i.putExtra(KEY_URL, fullUrl);
                    i.putExtra(KEY_PIN, pin);
                    i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                    startActivity(i);
                    finish();
                });
            } catch (SocketTimeoutException te) {
                runOnUiThread(() -> {
                    resetConnectBtn();
                    showStatus("Timeout bei " + fullUrl + "\n→ Klicke am PC in Einstellungen auf \"Firewall freigeben (Port 47322)\" und prüfe, ob Handy & PC im selben WLAN sind.", Color.parseColor("#fb7185"));
                });
            } catch (ConnectException ce) {
                runOnUiThread(() -> {
                    resetConnectBtn();
                    showStatus("Verbindung abgelehnt auf " + fullUrl + "\n→ Ist OpalTrack am PC geöffnet und \"Android Handy-Sync\" aktiviert?", Color.parseColor("#fb7185"));
                });
            } catch (Exception ex) {
                final String err = ex.getMessage() == null ? ex.getClass().getSimpleName() : ex.getMessage();
                runOnUiThread(() -> {
                    resetConnectBtn();
                    showStatus("Fehler bei " + fullUrl + ": " + err, Color.parseColor("#fb7185"));
                });
            } finally {
                if (pingConn != null) pingConn.disconnect();
                if (syncConn != null) syncConn.disconnect();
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

        if (!forceScreen && !savedUrl.isEmpty() && !savedPin.isEmpty()) {
            Intent i = new Intent(this, MainActivity.class);
            i.putExtra(KEY_URL, savedUrl);
            i.putExtra(KEY_PIN, savedPin);
            startActivity(i);
            finish();
            return;
        }

        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#121214"));
        window.setNavigationBarColor(Color.parseColor("#121214"));
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#121214"));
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
        root.setPadding(dp(20), dp(20), dp(20), dp(20));
        root.setBackgroundColor(Color.parseColor("#121214"));

        TextView badge = new TextView(this);
        badge.setText("OPALTRACK • v1.8.0");
        badge.setTextColor(Color.parseColor("#7c6cf6"));
        badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        badge.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(badge);

        TextView title = new TextView(this);
        title.setText("Mit Windows-PC verbinden");
        title.setTextColor(Color.parseColor("#f4f4f7"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setPadding(0, dp(4), 0, dp(4));
        root.addView(title);

        TextView sub = new TextView(this);
        sub.setText("Standard-Port ist 47322. Beide Geräte müssen im selben WLAN sein.");
        sub.setTextColor(Color.parseColor("#9898a8"));
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        sub.setPadding(0, 0, 0, dp(14));
        root.addView(sub);

        // Parse saved URL into IP + Port
        String displayIp = savedUrl.replaceFirst("^https?://", "").replaceAll("/.*$", "");
        String displayPort = DEFAULT_PORT;
        if (displayIp.contains(":")) {
            String[] p = displayIp.split(":", 2);
            displayIp = p[0];
            if (p.length > 1 && !p[1].isEmpty()) displayPort = p[1];
        }

        // Row: IP (flex) + Port (fixed width)
        LinearLayout ipPortRow = new LinearLayout(this);
        ipPortRow.setOrientation(LinearLayout.HORIZONTAL);

        LinearLayout ipCol = new LinearLayout(this);
        ipCol.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams ipColLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 2.2f);
        ipColLp.setMargins(0, 0, dp(6), 0);
        ipCol.setLayoutParams(ipColLp);

        TextView ipLabel = new TextView(this);
        ipLabel.setText("PC-IP-ADRESSE");
        ipLabel.setTextColor(Color.parseColor("#c7c0ff"));
        ipLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        ipLabel.setTypeface(Typeface.DEFAULT_BOLD);
        ipLabel.setPadding(0, 0, 0, dp(5));
        ipCol.addView(ipLabel);

        ipInput = new EditText(this);
        ipInput.setHint("192.168.178.42");
        ipInput.setHintTextColor(Color.parseColor("#636372"));
        ipInput.setTextColor(Color.parseColor("#f4f4f7"));
        ipInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        ipInput.setSingleLine(true);
        ipInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        ipInput.setPadding(dp(12), dp(12), dp(12), dp(12));
        ipInput.setText(displayIp);
        ipInput.setSelection(displayIp.length());
        ipInput.setOnFocusChangeListener((v, hasFocus) -> { if (hasFocus) { activeField = ipInput; updateFieldBorders(); } });
        ipInput.setOnClickListener(v -> {
            activeField = ipInput; updateFieldBorders();
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(ipInput, InputMethodManager.SHOW_IMPLICIT);
        });
        ipCol.addView(ipInput);
        ipPortRow.addView(ipCol);

        LinearLayout portCol = new LinearLayout(this);
        portCol.setOrientation(LinearLayout.VERTICAL);
        portCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView portLabel = new TextView(this);
        portLabel.setText("PORT");
        portLabel.setTextColor(Color.parseColor("#ff6a1a"));
        portLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        portLabel.setTypeface(Typeface.DEFAULT_BOLD);
        portLabel.setPadding(0, 0, 0, dp(5));
        portCol.addView(portLabel);

        portInput = new EditText(this);
        portInput.setHint(DEFAULT_PORT);
        portInput.setHintTextColor(Color.parseColor("#636372"));
        portInput.setTextColor(Color.parseColor("#f4f4f7"));
        portInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        portInput.setSingleLine(true);
        portInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        portInput.setFilters(new InputFilter[]{new InputFilter.LengthFilter(5)});
        portInput.setPadding(dp(12), dp(12), dp(12), dp(12));
        portInput.setText(displayPort);
        portInput.setSelection(displayPort.length());
        portInput.setOnFocusChangeListener((v, hasFocus) -> { if (hasFocus) { activeField = portInput; updateFieldBorders(); } });
        portInput.setOnClickListener(v -> {
            activeField = portInput; updateFieldBorders();
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(portInput, InputMethodManager.SHOW_IMPLICIT);
        });
        portCol.addView(portInput);
        ipPortRow.addView(portCol);
        root.addView(ipPortRow);

        // PIN
        TextView pinLabel = new TextView(this);
        pinLabel.setText("6-STELLIGER VERBINDUNGS-PIN");
        pinLabel.setTextColor(Color.parseColor("#34d399"));
        pinLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        pinLabel.setTypeface(Typeface.DEFAULT_BOLD);
        pinLabel.setPadding(0, dp(12), 0, dp(5));
        root.addView(pinLabel);

        pinInput = new EditText(this);
        pinInput.setHint("123456");
        pinInput.setHintTextColor(Color.parseColor("#636372"));
        pinInput.setTextColor(Color.parseColor("#f4f4f7"));
        pinInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 19);
        pinInput.setSingleLine(true);
        pinInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        pinInput.setFilters(new InputFilter[]{new InputFilter.LengthFilter(6)});
        pinInput.setPadding(dp(14), dp(11), dp(14), dp(11));
        pinInput.setText(savedPin);
        pinInput.setSelection(savedPin.length());
        pinInput.setOnFocusChangeListener((v, hasFocus) -> { if (hasFocus) { activeField = pinInput; updateFieldBorders(); } });
        pinInput.setOnClickListener(v -> {
            activeField = pinInput; updateFieldBorders();
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(pinInput, InputMethodManager.SHOW_IMPLICIT);
        });
        root.addView(pinInput);

        // 3-field quick switcher (IP / Port / PIN)
        LinearLayout switchRow = new LinearLayout(this);
        switchRow.setOrientation(LinearLayout.HORIZONTAL);
        switchRow.setPadding(0, dp(10), 0, dp(8));

        Button toIp = makeSwitchBtn("IP", () -> { activeField = ipInput; ipInput.requestFocus(); updateFieldBorders(); });
        Button toPort = makeSwitchBtn("Port", () -> { activeField = portInput; portInput.requestFocus(); updateFieldBorders(); });
        Button toPin = makeSwitchBtn("PIN", () -> { activeField = pinInput; pinInput.requestFocus(); updateFieldBorders(); });
        switchRow.addView(toIp);
        switchRow.addView(toPort);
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

        statusText = new TextView(this);
        statusText.setVisibility(View.GONE);
        statusText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        statusText.setGravity(Gravity.CENTER);
        statusText.setPadding(dp(4), dp(10), dp(4), dp(6));
        root.addView(statusText);

        connectBtn = new Button(this);
        connectBtn.setText("Mit PC verbinden");
        connectBtn.setAllCaps(false);
        connectBtn.setTextColor(Color.parseColor("#111114"));
        connectBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f);
        connectBtn.setTypeface(Typeface.DEFAULT_BOLD);
        connectBtn.setBackground(roundedBox(Color.parseColor("#ffffff"), 0, 0, 26));
        LinearLayout.LayoutParams cLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(50));
        cLp.setMargins(0, dp(10), 0, 0);
        connectBtn.setLayoutParams(cLp);
        connectBtn.setOnClickListener(v -> testAndOpenDashboard());
        root.addView(connectBtn);

        Button demoBtn = new Button(this);
        demoBtn.setText("Demo ansehen (ohne PC)");
        demoBtn.setAllCaps(false);
        demoBtn.setTextColor(Color.parseColor("#d4d4e0"));
        demoBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        demoBtn.setBackground(roundedBox(Color.parseColor("#1a1a1e"), Color.parseColor("#2e2e36"), 1, 24));
        LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44));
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

    private Button makeSwitchBtn(String text, Runnable onClick) {
        Button b = new Button(this);
        b.setText("Feld: " + text);
        b.setAllCaps(false);
        b.setTextColor(Color.parseColor("#f4f4f7"));
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        b.setBackground(roundedBox(Color.parseColor("#1a1a1e"), Color.parseColor("#2e2e36"), 1, 20));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(38), 1f);
        lp.setMargins(dp(3), 0, dp(3), 0);
        b.setLayoutParams(lp);
        b.setOnClickListener(v -> onClick.run());
        return b;
    }
}
