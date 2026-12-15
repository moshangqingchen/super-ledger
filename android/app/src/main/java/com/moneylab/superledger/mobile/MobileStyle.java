package com.moneylab.superledger.mobile;

import android.app.AlertDialog;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.LayerDrawable;
import android.graphics.drawable.RippleDrawable;
import android.graphics.drawable.StateListDrawable;
import android.os.Build;
import android.view.View;
import android.widget.Button;

/** Shared native presentation tokens; no ledger or preference state lives here. */
public final class MobileStyle {
    public static final int BG = 0xFFF5F5FE, INK = 0xFF282844, MUTED = 0xFF5C6383;
    public static final int ACCENT = 0xFF5744CF, LINE = 0xFFE2E0F7, SOFT = 0xFFECE9FF;
    public static final int GREEN = 0xFF0E775F, GLASS = 0xD8FFFFFF;
    private static final int PRESS = 0x1C5744CF;
    private MobileStyle() {}

    public static int dp(Context context, float value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
    }
    public static GradientDrawable surface(Context context, int color, float radiusDp) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color); drawable.setCornerRadius(dp(context, radiusDp)); return drawable;
    }
    public static GradientDrawable outlined(Context context, int color, int strokeColor, float radiusDp) {
        GradientDrawable drawable = surface(context, color, radiusDp);
        drawable.setStroke(Math.max(1, dp(context, 1)), strokeColor); return drawable;
    }
    public static GradientDrawable backdrop() {
        return new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xFFEDEBFF, BG, 0xFFF2F4FF});
    }
    /** A thin lower rim gives depth even on devices that suppress elevation shadows. */
    private static LayerDrawable raised(Context context, float radius, float lift, int rim, int highlight, int... colors) {
        GradientDrawable face = new GradientDrawable(GradientDrawable.Orientation.TL_BR, colors);
        face.setCornerRadius(dp(context, radius));
        face.setStroke(Math.max(1, dp(context, 1)), highlight);
        LayerDrawable layers = new LayerDrawable(new Drawable[]{surface(context, rim, radius), face});
        layers.setPaddingMode(LayerDrawable.PADDING_MODE_STACK);
        layers.setLayerInset(1, 0, 0, 0, dp(context, lift));
        return layers;
    }
    public static LayerDrawable panel(Context context) {
        return raised(context, 22, 1, 0x32594F96, Color.WHITE, 0xEEFFFFFF, GLASS, 0xE9FBFAFF);
    }
    public static LayerDrawable material(Context context, int tint, float radiusDp) {
        return raised(context, radiusDp, 1.5f, blend(Color.WHITE, tint, .25f), Color.WHITE,
                Color.WHITE, blend(Color.WHITE, tint, .035f), blend(Color.WHITE, tint, .12f));
    }
    public static LayerDrawable heroSurface(Context context) {
        return raised(context, 22, 1, 0x66594F96, 0xFFE0D8FF, 0xFFFFFFFF, 0xFFF5F0FF, 0xFFE6E6FF);
    }
    public static LayerDrawable quickSurface(Context context) {
        LayerDrawable panel = raised(context, 22, 2, 0xFF362C54, 0xFF716296,
                0xFF493B6B, 0xFF604F8B, 0xFF352C51);
        GradientDrawable glow = new GradientDrawable();
        glow.setCornerRadius(dp(context, 22));
        glow.setGradientType(GradientDrawable.RADIAL_GRADIENT);
        glow.setGradientCenter(.95f, 0f);
        glow.setGradientRadius(dp(context, 185));
        glow.setColors(new int[]{0x807F70D1, 0x557F70D1, 0x007F70D1});
        panel.addLayer(glow);
        return panel;
    }
    public static RippleDrawable onDark(Context context, boolean filled) {
        return new RippleDrawable(ColorStateList.valueOf(0x42FFFFFF),
                outlined(context, filled ? 0x2FFFFFFF : 0x00FFFFFF, filled ? 0x66FFFFFF : 0x00FFFFFF, 12),
                surface(context, Color.WHITE, 12));
    }
    public static int blend(int base, int tint, float proportion) {
        float p = Math.max(0, Math.min(1, proportion));
        return Color.argb(Math.round(Color.alpha(base) * (1 - p) + Color.alpha(tint) * p),
                Math.round(Color.red(base) * (1 - p) + Color.red(tint) * p),
                Math.round(Color.green(base) * (1 - p) + Color.green(tint) * p),
                Math.round(Color.blue(base) * (1 - p) + Color.blue(tint) * p));
    }
    public static void softElevation(View view, float elevationDp) {
        view.setElevation(dp(view.getContext(), elevationDp));
        if (Build.VERSION.SDK_INT >= 28) {
            view.setOutlineAmbientShadowColor(0x604D4378);
            view.setOutlineSpotShadowColor(0x80625695);
        }
    }
    public static RippleDrawable buttonBackground(Context context, boolean primary) {
        LayerDrawable content = primary
                ? raised(context, 14, 1, 0xFF4734AF, 0x60DDD8FF, 0xFF7562EC, ACCENT, 0xFF4C38C0)
                : raised(context, 14, 1, 0xFFDCD8F7, Color.WHITE, 0xFFFFFFFF, 0xFFFAF9FF, 0xFFEEECFF);
        return new RippleDrawable(ColorStateList.valueOf(primary ? 0x30FFFFFF : PRESS),
                content, surface(context, Color.WHITE, 14));
    }
    public static RippleDrawable cardRipple(Context context, int tint, float radiusDp) {
        return new RippleDrawable(ColorStateList.valueOf(PRESS), material(context, tint, radiusDp),
                surface(context, Color.WHITE, radiusDp));
    }
    public static StateListDrawable inputSurface(Context context) {
        StateListDrawable drawable = new StateListDrawable();
        drawable.addState(new int[]{android.R.attr.state_focused}, outlined(context, Color.WHITE, ACCENT, 12));
        drawable.addState(new int[]{android.R.attr.state_pressed}, outlined(context, Color.WHITE, 0xFFBFB7F8, 12));
        drawable.addState(new int[]{}, outlined(context, 0xFFFDFCFF, LINE, 12));
        return drawable;
    }
    public static RippleDrawable ripple(Context context, int color, float radiusDp) {
        int ink = color == ACCENT ? 0x35FFFFFF : PRESS;
        return new RippleDrawable(ColorStateList.valueOf(ink), surface(context, color, radiusDp), surface(context, Color.WHITE, radiusDp));
    }
    /** Call after showing a standard Android dialog, when its action buttons exist. */
    public static void styleDialog(AlertDialog dialog) {
        Context context = dialog.getContext();
        if (dialog.getWindow() != null) dialog.getWindow().setBackgroundDrawable(material(context, ACCENT, 24));
        for (int which : new int[]{AlertDialog.BUTTON_POSITIVE, AlertDialog.BUTTON_NEGATIVE, AlertDialog.BUTTON_NEUTRAL}) {
            Button button = dialog.getButton(which);
            if (button == null) continue;
            button.setAllCaps(false); button.setTextColor(which == AlertDialog.BUTTON_POSITIVE ? ACCENT : MUTED);
            button.setTextSize(14); button.setMinHeight(dp(context, 48)); button.setMinimumHeight(dp(context, 48));
            button.setBackground(ripple(context, Color.TRANSPARENT, 10));
        }
    }
}
