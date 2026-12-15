package com.moneylab.superledger.mobile;

import org.json.JSONArray;
import org.json.JSONObject;
import java.time.Instant;

public final class BookingPlanTest {
    private static final long NOW = Instant.parse("2024-02-29T01:25:00Z").toEpochMilli(); // Beijing 09:25
    private static int checks;
    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
        checks++;
    }

    private static JSONObject plan(String id, String account, long fee, String start, boolean recurring) throws Exception {
        return MobileLedgerTest.subscription(id, account, fee, start, recurring)
                .put("startHour", 9).put("billingHour", 10);
    }

    public static void main(String[] args) throws Exception {
        JSONObject state = MobileLedger.emptyState().put("schemaVersion", 4);
        state.getJSONArray("accounts")
                .put(MobileLedgerTest.account("bank", "CNY", 5000, null))
                .put(MobileLedgerTest.account("cash", "CNY", 100, null))
                .put(MobileLedgerTest.account("usd", "USD", -50, "7.2"));
        JSONArray subscriptions = state.getJSONArray("subscriptions");
        subscriptions.put(plan("late", "cash", 80, "2023-12-31", true))
                .put(plan("billed", "cash", 20, "2024-02-29", false))
                .put(plan("next", "bank", 10, "2024-03-06", false))
                .put(plan("outside", "bank", 10, "2024-03-07", false))
                .put(plan("paused", "bank", 80, "2024-01-01", true).put("active", false))
                .put(plan("today", "cash", 60, "2024-02-29", false))
                .put(plan("quarter", "usd", 120, "2023-11-30", true).put("currency", "USD").put("intervalMonths", 3)
                        .put("processedOccurrences", new JSONArray().put("quarter:2023-11")));
        state.getJSONArray("transactions")
                .put(MobileLedgerTest.tx("paid", "expense", "cash", 20, "2024-02-29")
                        .put("subscriptionId", "billed").put("occurrenceKey", "billed:2024-02"))
                .put(MobileLedgerTest.tx("future", "income", "cash", 99999, "2024-03-01"));
        MobileLedger.validateState(state);
        String before = state.toString();
        BookingPlan week = new BookingPlan(state, 7, NOW);
        check(week.date.equals("2024-02-29") && week.through.equals("2024-03-06"), "inclusive leap-day horizon");
        check(week.count == 6 && week.groups.size() == 3, "one-off, recurring, processed, recorded and paused");
        BookingPlan.Group cash = week.groups.get(0);
        check(cash.account.getString("id").equals("cash") && cash.balance == 80, "shortfall first, excludes future income");
        check(cash.required == 300 && cash.shortfall() == 220 && cash.count == 4, "no pooling across CNY accounts");
        check(cash.rows.size() == 2 && cash.rows.get(0).count == 3 && cash.rows.get(0).pending == 2,
                "arrears grouped, later billing hour today still upcoming");
        check(cash.rows.get(1).hour == 9 && cash.rows.get(1).pending == 1, "first billing hour inclusive");
        BookingPlan.Group usd = week.groups.get(1);
        check(usd.currency.equals("USD") && usd.required == 120 && usd.shortfall() == 170, "negative foreign balance");
        check(usd.rows.get(0).first.equals("2024-02-29") && usd.rows.get(0).hour == 10, "quarter, short month and later hour");
        check(week.groups.get(2).shortfall() == 0 && week.groups.get(2).required == 10, "last day included only once");
        check(new BookingPlan(state, 30, NOW).count == 7, "day eight enters longer window");
        BookingPlan season = new BookingPlan(state, 90, NOW);
        check(season.count == 9 && season.groups.get(0).rows.get(0).cost == 400, "all monthly charges through May 28");
        check(before.equals(state.toString()), "no writes to the ledger, subscriptions, or processed markers");
        check(new BookingPlan(MobileLedger.emptyState(), 90, NOW).groups.isEmpty(), "empty ledger");
        try {
            new BookingPlan(state, 31, NOW);
            throw new AssertionError("unsupported range");
        } catch (IllegalArgumentException expected) { checks++; }
        JSONObject cap = MobileLedger.emptyState();
        cap.getJSONArray("accounts").put(MobileLedgerTest.account("a", "CNY", 0, null));
        cap.getJSONArray("subscriptions").put(MobileLedgerTest.subscription("max", "a", 10_000_000_000L, "1900-01-31", true));
        BookingPlan longPlan = new BookingPlan(cap, 90, Instant.parse("2199-12-30T20:00:00Z").toEpochMilli());
        check(longPlan.through.equals("2199-12-31") && longPlan.count == 3600, "calendar upper bound");
        check(MobileLedger.formatTotal(longPlan.groups.get(0).required, "CNY").equals("¥ 360,000,000,000.00"),
                "aggregated previews may exceed the per-entry amount limit");
        check(MobileLedger.formatTotal(1234500L, "USDT").equals("USDT 1.2345"), "token precision");
        System.out.println("BookingPlan: " + checks + " read-only funding checks passed");
    }
}
