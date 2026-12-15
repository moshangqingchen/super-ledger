package com.moneylab.superledger.mobile;

import org.json.JSONArray;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.time.YearMonth;

/** Projects only the comparable fields of the actual Android models. Uses synthetic test ledgers. */
public final class DashboardParity {
    public static void main(String[] args) throws Exception {
        JSONObject input = new JSONObject(new String(Files.readAllBytes(Paths.get(args[0])), StandardCharsets.UTF_8));
        JSONObject state = input.getJSONObject("state");
        MobileLedger.validateState(state);
        String before = state.toString();
        long clock = input.getLong("clock");
        String today = MobileLedger.beijingDateTime(clock).toLocalDate().toString();
        TransactionList index = new TransactionList(state);
        JSONObject actual = new JSONObject();
        JSONArray week = new JSONArray();
        for (TransactionList.Day day : index.recentWeek(today)) week.put(new JSONArray().put(day.date).put(day.count));
        actual.put("week", week);

        for (boolean cumulative : new boolean[]{false, true}) {
            TransactionList.Trend series = new TransactionList.Trend(index, YearMonth.parse(today.substring(0, 7)), today, cumulative);
            JSONArray values = new JSONArray();
            for (int i = 0; i < series.days.length; i++) {
                values.put(new JSONArray().put(series.days[i].date).put((Object) series.current[i]).put((Object) series.previous[i]));
            }
            actual.put(cumulative ? "cumulative" : "daily", values);
        }
        for (int days : new int[]{7, 30, 90}) {
            BookingPlan plan = new BookingPlan(state, days, clock);
            JSONArray groups = new JSONArray();
            for (BookingPlan.Group group : plan.groups) {
                JSONArray fees = new JSONArray();
                for (BookingPlan.Row row : group.rows) {
                    fees.put(new JSONArray().put(row.subscription.getString("id")).put(row.first).put(row.count)
                            .put(row.pending).put(Long.toString(row.cost)));
                }
                groups.put(new JSONArray().put(group.account.getString("id")).put(group.currency).put(group.balance)
                        .put(Long.toString(group.required)).put(Long.toString(group.shortfall())).put(fees));
            }
            actual.put(Integer.toString(days), new JSONArray().put(plan.through).put(plan.count).put(groups));
        }
        if (!state.toString().equals(before)) throw new AssertionError("Reading the dashboard changed the Android ledger");
        System.out.print(actual);
    }
}
