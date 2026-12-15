package com.moneylab.superledger.mobile;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.view.MotionEvent;
import android.view.View;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.function.Consumer;

/** An accessible calendar is available beside the plot for precise date selection. */
final class ExpenseChart extends View {
    static final int CURRENT = 0xFF7056EB, PREVIOUS = 0xFFF89258;
    private final TransactionList.Trend trend;
    private final Consumer<TransactionList.Day> open;
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final float density;
    private final String[] labels = new String[5];
    private final long step;
    private final DashPathEffect dashes;
    private int touched = -1;
    private float left, right, top, bottom;

    ExpenseChart(Context context, TransactionList.Trend trend, Consumer<TransactionList.Day> open) {
        super(context);
        this.trend = trend;
        this.open = open;
        density = getResources().getDisplayMetrics().density;
        float scale = getResources().getConfiguration().fontScale;
        pen.setTextSize(10 * density * scale);
        dashes = new DashPathEffect(new float[]{4 * density, 4 * density}, 0);
        long base = (long) Math.max(1, Math.pow(10, Math.floor(Math.log10(trend.peak / 4.0))));
        step = Math.max(1, (trend.peak + 4 * base - 1) / (4 * base)) * base;
        for (int i = 0; i < labels.length; i++) {
            long value = step * i;
            int decimals = value >= 10_000_000_000L ? 10 : value >= 1_000_000L ? 6 : 2;
            labels[i] = BigDecimal.valueOf(value, decimals).setScale(2, RoundingMode.HALF_UP)
                    .stripTrailingZeros().toPlainString() + (decimals == 10 ? "亿" : decimals == 6 ? "万" : "");
            left = Math.max(left, pen.measureText(labels[i]) + 10 * density);
        }
        setContentDescription((trend.cumulative ? "累计" : "每日") + "支出与上月对比，可用收支日历按日查看账单");
        setClickable(true);
    }

    private float x(int i) { return left + i * (right - left) / (trend.days.length - 1); }
    private float y(long value) { return bottom - (bottom - top) * value / (4 * step); }

    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        top = pen.getTextSize();
        bottom = getHeight() - 2.5f * top;
        right = getWidth() - 1.3f * top;
        if (right <= left || bottom <= top) return;
        pen.setStrokeWidth(density);
        pen.setTextAlign(Paint.Align.RIGHT);
        for (int i = 0; i < labels.length; i++) {
            float y = y(step * i);
            pen.setColor(MobileStyle.LINE);
            pen.setPathEffect(dashes);
            canvas.drawLine(left, y, right, y, pen);
            pen.setPathEffect(null);
            pen.setColor(MobileStyle.MUTED);
            canvas.drawText(labels[i], left - 7 * density, y + top * .35f, pen);
        }
        pen.setTextAlign(Paint.Align.CENTER);
        int last = trend.days.length - 1;
        int tick = right - left < top * 20 ? 10 : 5;
        for (int i = 0; i <= last; i++) {
            if (i == 0 || i == last || ((i + 1) % tick == 0 && last - i >= tick * .6f))
                canvas.drawText((i + 1) + "日", x(i), bottom + 1.7f * top, pen);
        }
        drawSeries(canvas, trend.previous, false);
        drawSeries(canvas, trend.current, true);
    }

    private void drawSeries(Canvas canvas, Long[] values, boolean current) {
        if (values[0] == null) return;
        path.reset();
        path.moveTo(left, y(values[0]));
        int end = 0;
        for (int i = 1; i < values.length && values[i] != null; i++) {
            float middle = (x(i - 1) + x(i)) / 2;
            path.cubicTo(middle, y(values[i - 1]), middle, y(values[i]), x(i), y(values[i]));
            end = i;
        }
        pen.setStyle(Paint.Style.STROKE);
        pen.setStrokeWidth((current ? 2.4f : 1.6f) * density);
        pen.setColor(current ? CURRENT : PREVIOUS);
        if (!current) pen.setPathEffect(dashes);
        canvas.drawPath(path, pen);
        pen.setStyle(Paint.Style.FILL);
        pen.setPathEffect(null);
        if (current) {
            path.lineTo(x(end), bottom);
            path.lineTo(left, bottom);
            path.close();
            pen.setShader(new LinearGradient(0, top, 0, bottom, 0x407056EB, 0x047056EB, Shader.TileMode.CLAMP));
            canvas.drawPath(path, pen);
            pen.setShader(null);
            pen.setColor(0x257056EB);
            canvas.drawCircle(x(end), y(values[end]), 8 * density, pen);
            pen.setColor(0xFFFFFFFF);
            canvas.drawCircle(x(end), y(values[end]), 5 * density, pen);
            pen.setColor(CURRENT);
            canvas.drawCircle(x(end), y(values[end]), 3 * density, pen);
        }
    }

    @Override public boolean onTouchEvent(MotionEvent event) {
        if (event.getActionMasked() == MotionEvent.ACTION_DOWN && right > left) {
            if (event.getX() < left - 6 * density || event.getX() > right + 6 * density) return false;
            touched = Math.max(0, Math.min(trend.days.length - 1,
                    Math.round((event.getX() - left) * (trend.days.length - 1) / (right - left))));
        } else if (event.getActionMasked() == MotionEvent.ACTION_CANCEL) touched = -1;
        return super.onTouchEvent(event);
    }

    @Override public boolean performClick() {
        super.performClick();
        int day = touched;
        touched = -1;
        if (day == -1) {
            day = trend.days.length - 1;
            while (day >= 0 && trend.current[day] == null) day--;
        }
        if (day >= 0 && day < trend.days.length && trend.current[day] != null) open.accept(trend.days[day]);
        return true;
    }
}
