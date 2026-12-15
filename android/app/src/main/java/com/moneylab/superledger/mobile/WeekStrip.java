package com.moneylab.superledger.mobile;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.view.Gravity;
import android.view.View;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.time.LocalDate;
import java.util.function.Consumer;

/** The seven Beijing calendar dates also work before the first transaction has been entered. */
final class WeekStrip extends HorizontalScrollView {
    WeekStrip(Context context, TransactionList.Day[] days, boolean hidden, Consumer<TransactionList.Day> openDate) throws Exception {
        super(context);
        setHorizontalScrollBarEnabled(false);
        setFillViewport(true);
        LinearLayout strip = new LinearLayout(context);
        float scale = Math.max(1, getResources().getConfiguration().fontScale);
        for (int i = 0; i < days.length; i++) {
            TransactionList.Day day = days[i];
            LocalDate date = LocalDate.parse(day.date);
            boolean today = i == days.length - 1;
            LinearLayout cell = new LinearLayout(context);
            cell.setGravity(Gravity.CENTER);
            cell.setOrientation(LinearLayout.VERTICAL);
            cell.setMinimumHeight(dp(54));
            cell.setPadding(0, dp(4), 0, dp(4));
            cell.setBackground(MobileStyle.onDark(context, today));
            cell.addView(label("一二三四五六日".substring(date.getDayOfWeek().getValue() - 1, date.getDayOfWeek().getValue()), 11, 0xFFEAE6FF));
            cell.addView(label(String.valueOf(date.getDayOfMonth()), 14, Color.WHITE));
            View dot = new View(context);
            dot.setBackground(MobileStyle.surface(context, day.count > 0 ? 0xFFFFD899 : Color.TRANSPARENT, 3));
            LinearLayout.LayoutParams mark = new LinearLayout.LayoutParams(dp(4), dp(4));
            mark.topMargin = dp(2);
            cell.addView(dot, mark);
            String totals = hidden ? "" : "，收入 " + MobileLedger.formatMoney(day.income, "CNY")
                    + "，支出 " + MobileLedger.formatMoney(day.expense, "CNY");
            cell.setContentDescription((today ? "今天 " : "") + day.date + (day.count == 0
                    ? "，补记一笔" : totals + "，查看 " + day.count + " 笔账单"));
            cell.setFocusable(true);
            cell.setOnClickListener(v -> openDate.accept(day));
            strip.addView(cell, new LinearLayout.LayoutParams(dp(34 * scale), -2, 1));
        }
        addView(strip);
        post(() -> scrollTo(Math.max(0, strip.getWidth() - getWidth()), 0));
    }

    private TextView label(String value, int size, int color) {
        TextView text = new TextView(getContext());
        text.setText(value);
        text.setTextColor(color);
        text.setTextSize(size);
        text.setGravity(Gravity.CENTER);
        text.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return text;
    }
    private int dp(float value) { return MobileStyle.dp(getContext(), value); }
}
