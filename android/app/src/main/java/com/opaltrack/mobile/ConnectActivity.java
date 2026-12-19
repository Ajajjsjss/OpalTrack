package com.opaltrack.mobile;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputFilter;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.GridLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * Pure native Android connect screen (NO WebView).
 * Includes real EditText inputs (with forced soft keyboard) AND a built-in
 * touch keypad (0-9, '.', backspace) so entering PC IP + PIN works 100% of
 * the time even if the device's system keyboard fails to appear.
 */
public class ConnectActivity extends Activity {
    public static final String EXTRA_URL = "extra_url";
    public static final String EXTRA_PIN = "extra_pin";

    private EditText ipInput;
    private EditText pinInput;
    private EditText activeField;

    private int dp(int v) {
        return (int) TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()
        );
    }

    private GradientDrawable roundedBox(int fillHex, int strokeHex, int strokeDp, int radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fillHex);
        d.setCornerRadius(dp(radiusDp));
        if (strokeDp > 0) {
            d.setStroke(dp(strokeDp), strokeHex);
        }
        return d;
    }

    private void updateFieldBorders() {
        ipInput.setBackground(roundedBox(
            Color.parseColor("#13131f"),
            activeField == ipInput ? Color.parseColor("#8b5cf6") : Color.parseColor("#2d2d42"),
            activeField == ipInput ? 2 : 1,
            12
        ));
        pinInput.setBackground(roundedBox(
            Color.parseColor("#13131f"),
            activeField == pinInput ? Color.parseColor("#8b5cf6") : Color.parseColor("#2d2d42"),
            activeField == pinInput ? 2 : 1,
            12
        ));
    }

    private void appendKey(String ch) {
        EditText target = activeField != null ? activeField : ipInput;
        String cur = target.getText().toString();
        if (target == pinInput) {
            if (".".equals(ch)) return;
            if (cur.length() >= 6) return;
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

    private Button makeKeyButton(String label, boolean isAction) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(isAction ? Color.parseColor("#a78bfa") : Color.parseColor("#f5f5f9"));
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setBackground(roundedBox(Color.parseColor("#181826"), Color.parseColor("#2e2e44"), 1, 12));
        GridLayout.LayoutParams lp = new GridLayout.LayoutParams();
        lp.width = 0;
        lp.height = dp(54);
        lp.columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f);
        lp.setMargins(dp(4), dp(4), dp(4), dp(4));
        b.setLayoutParams(lp);
        return b;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#050507"));
        window.setNavigationBarColor(Color.parseColor("#050507"));
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#050507"));
        scroll.setFillViewport(true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(36), dp(20), dp(24));
        root.setBackgroundColor(Color.parseColor("#050507"));

        // Header
        TextView title = new TextView(this);
        title.setText("Mit Windows-PC verbinden");
        title.setTextColor(Color.parseColor("#f5f5f9"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(title);

        TextView sub = new TextView(this);
        sub.setText("OpalTrack v1.2.0 • Tippe deine PC-IP und deinen 6-stelligen PIN ein (gleiches WLAN).");
        sub.setTextColor(Color.parseColor("#9898ad"));
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        sub.setPadding(0, dp(6), 0, dp(20));
        root.addView(sub);

        String initialUrl = getIntent().getStringExtra(EXTRA_URL);
        if (initialUrl == null) initialUrl = "";
        initialUrl = initialUrl.replaceFirst("^https?://", "").replaceFirst(":47322/?$", "");
        String initialPin = getIntent().getStringExtra(EXTRA_PIN);
        if (initialPin == null) initialPin = "";

        // IP Label + EditText
        TextView ipLabel = new TextView(this);
        ipLabel.setText("PC-IP-ADRESSE (z. B. 192.168.178.42)");
        ipLabel.setTextColor(Color.parseColor("#8b5cf6"));
        ipLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        ipLabel.setTypeface(Typeface.DEFAULT_BOLD);
        ipLabel.setPadding(0, 0, 0, dp(6));
        root.addView(ipLabel);

        ipInput = new EditText(this);
        ipInput.setHint("192.168.178.42");
        ipInput.setHintTextColor(Color.parseColor("#5c5c75"));
        ipInput.setTextColor(Color.parseColor("#f5f5f9"));
        ipInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        ipInput.setSingleLine(true);
        ipInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        ipInput.setPadding(dp(14), dp(14), dp(14), dp(14));
        ipInput.setText(initialUrl);
        ipInput.setSelection(initialUrl.length());
        ipInput.setOnFocusChangeListener((v, hasFocus) -> {
            if (hasFocus) {
                activeField = ipInput;
                updateFieldBorders();
            }
        });
        ipInput.setOnClickListener(v -> {
            activeField = ipInput;
            updateFieldBorders();
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(ipInput, InputMethodManager.SHOW_IMPLICIT);
        });
        root.addView(ipInput);

        // PIN Label + EditText
        TextView pinLabel = new TextView(this);
        pinLabel.setText("6-STELLIGER VERBINDUNGS-PIN");
        pinLabel.setTextColor(Color.parseColor("#38bdf8"));
        pinLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        pinLabel.setTypeface(Typeface.DEFAULT_BOLD);
        pinLabel.setPadding(0, dp(16), 0, dp(6));
        root.addView(pinLabel);

        pinInput = new EditText(this);
        pinInput.setHint("123456");
        pinInput.setHintTextColor(Color.parseColor("#5c5c75"));
        pinInput.setTextColor(Color.parseColor("#f5f5f9"));
        pinInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        pinInput.setSingleLine(true);
        pinInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        pinInput.setFilters(new InputFilter[]{new InputFilter.LengthFilter(6)});
        pinInput.setPadding(dp(14), dp(14), dp(14), dp(14));
        pinInput.setText(initialPin);
        pinInput.setSelection(initialPin.length());
        pinInput.setOnFocusChangeListener((v, hasFocus) -> {
            if (hasFocus) {
                activeField = pinInput;
                updateFieldBorders();
            }
        });
        pinInput.setOnClickListener(v -> {
            activeField = pinInput;
            updateFieldBorders();
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(pinInput, InputMethodManager.SHOW_IMPLICIT);
        });
        root.addView(pinInput);

        // Built-in Keypad (works even if Android system keyboard never opens!)
        TextView padHint = new TextView(this);
        padHint.setText("Integrierte Tastatur (funktioniert immer):");
        padHint.setTextColor(Color.parseColor("#7a7a92"));
        padHint.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        padHint.setGravity(Gravity.CENTER);
        padHint.setPadding(0, dp(18), 0, dp(6));
        root.addView(padHint);

        GridLayout grid = new GridLayout(this);
        grid.setColumnCount(3);
        grid.setLayoutParams(new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        ));
        String[] keys = {"1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"};
        for (final String k : keys) {
            boolean isAction = ".".equals(k) || "⌫".equals(k);
            Button btn = makeKeyButton(k, isAction);
            btn.setOnClickListener(v -> {
                if ("⌫".equals(k)) backspaceKey();
                else appendKey(k);
            });
            grid.addView(btn);
        }
        root.addView(grid);

        // Quick switch button between IP & PIN
        LinearLayout switchRow = new LinearLayout(this);
        switchRow.setOrientation(LinearLayout.HORIZONTAL);
        switchRow.setPadding(0, dp(8), 0, dp(12));
        Button toIp = new Button(this);
        toIp.setText("Feld: IP");
        toIp.setAllCaps(false);
        toIp.setTextColor(Color.parseColor("#f5f5f9"));
        toIp.setBackground(roundedBox(Color.parseColor("#181826"), Color.parseColor("#2e2e44"), 1, 10));
        LinearLayout.LayoutParams swLp = new LinearLayout.LayoutParams(0, dp(42), 1f);
        swLp.setMargins(0, 0, dp(4), 0);
        toIp.setLayoutParams(swLp);
        toIp.setOnClickListener(v -> {
            activeField = ipInput;
            ipInput.requestFocus();
            updateFieldBorders();
        });

        Button toPin = new Button(this);
        toPin.setText("Feld: PIN");
        toPin.setAllCaps(false);
        toPin.setTextColor(Color.parseColor("#f5f5f9"));
        toPin.setBackground(roundedBox(Color.parseColor("#181826"), Color.parseColor("#2e2e44"), 1, 10));
        LinearLayout.LayoutParams swLp2 = new LinearLayout.LayoutParams(0, dp(42), 1f);
        swLp2.setMargins(dp(4), 0, 0, 0);
        toPin.setLayoutParams(swLp2);
        toPin.setOnClickListener(v -> {
            activeField = pinInput;
            pinInput.requestFocus();
            updateFieldBorders();
        });
        switchRow.addView(toIp);
        switchRow.addView(toPin);
        root.addView(switchRow);

        // Connect button
        Button connectBtn = new Button(this);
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
        connectBtn.setLayoutParams(cLp);
        connectBtn.setOnClickListener(v -> {
            Intent res = new Intent();
            res.putExtra(EXTRA_URL, ipInput.getText().toString().trim());
            res.putExtra(EXTRA_PIN, pinInput.getText().toString().trim());
            setResult(RESULT_OK, res);
            finish();
        });
        root.addView(connectBtn);

        // Cancel button
        Button cancelBtn = new Button(this);
        cancelBtn.setText("Abbrechen");
        cancelBtn.setAllCaps(false);
        cancelBtn.setTextColor(Color.parseColor("#9898ad"));
        cancelBtn.setBackgroundColor(Color.TRANSPARENT);
        LinearLayout.LayoutParams xLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(44)
        );
        xLp.setMargins(0, dp(6), 0, 0);
        cancelBtn.setLayoutParams(xLp);
        cancelBtn.setOnClickListener(v -> {
            setResult(RESULT_CANCELED);
            finish();
        });
        root.addView(cancelBtn);

        scroll.addView(root);
        setContentView(scroll);

        activeField = ipInput;
        updateFieldBorders();
        ipInput.requestFocus();
    }
}
