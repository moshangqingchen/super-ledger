package com.moneylab.superledger.mobile;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.List;

public final class TransactionListTest {
    private static int checks;

    private static void check(boolean value, String message) {
        if (!value) throw new AssertionError(message);
        checks++;
    }

    public static void main(String[] args) throws Exception {
        JSONObject state = MobileLedger.emptyState();
        state.getJSONArray("accounts")
                .put(MobileLedgerTest.account("cash", "CNY", 50000, null).put("name", "零钱"))
                .put(MobileLedgerTest.account("bank", "USD", 100000, "7.12").put("name", "境外账户").put("lastFour", "4532"));
        JSONArray txs = state.getJSONArray("transactions");
        JSONObject older = MobileLedgerTest.tx("old", "expense", "bank", 1000, "2025-12-21")
                .put("title", "午餐").put("currency", "USD");
        JSONObject recent = MobileLedgerTest.tx("recent", "expense", "bank", 1234, "2026-01-02")
                .put("title", "午餐").put("note", "Coffee").put("currency", "USD").put("cnyRate", "6.9")
                .put("mobileCapture", new JSONObject().put("source", "notification"));
        JSONObject transfer = MobileLedgerTest.tx("move", "transfer", "cash", 7000, "2026-01-03")
                .put("toAccountId", "bank").put("toAmount", 987).put("toCurrency", "USD").put("category", "账户转账");
        txs.put(older).put(recent).put(transfer)
                .put(MobileLedgerTest.tx("plan", "expense", "cash", 100, "2026-01-04").put("subscriptionId", "service"))
                .put(MobileLedgerTest.tx("linked", "expense", "cash", 100, "2026-01-04").put("occurrenceKey", "service_month"))
                .put(MobileLedgerTest.tx("later", "expense", "cash", 100, "2026-01-06"))
                .put(MobileLedgerTest.tx("orphan", "expense", "missing", 100, "2026-01-01"))
                .put(MobileLedgerTest.tx("income", "income", "cash", 40000, "2026-01-01"));
        String before = state.toString();
        TransactionList index = new TransactionList(state);
        check(index.rows.get(0).getString("id").equals("later"), "recent first");
        check(index.filter("", "", "", "", "").size() == 8, "empty filter");
        check(index.filter("2026-01", "expense", "其他支出", "bank", "  coffEE ").get(0) == recent, "combined search");
        check(index.filter("2025-12", "", "", "", "coffee").isEmpty(), "cached results still honor selected month");
        check(index.filter("", "transfer", "", "cash", "境外账户").get(0) == transfer, "destination name");
        check(index.filter("", "transfer", "", "bank", "零钱").get(0) == transfer, "source name");
        check(index.filter("", "transfer", "", "", "9.87").get(0) == transfer, "destination amount");
        check(index.filter("", "transfer", "", "", "4532").get(0) == transfer, "destination card digits");
        check(index.filter("", "", "", "", "12.34").get(0) == recent, "original amount");
        check(index.filter("", "", "", "", "12.34", true).isEmpty(), "hidden amounts aren't searchable even after caching");
        check(index.filter("", "", "", "", "2026-01-02").get(0) == recent, "search by date");
        check(index.filter("", "", "", "", "400.00").size() == 1, "fixed decimal search");
        check(index.filter("", "", "", "", "1,000.00").isEmpty(), "do not match unrecorded amounts");
        check(index.filter("", "", "", "", "2026-01-04").get(0).optString("id").equals("linked"), "newest first for date ties");
        TransactionList.Day[] week = index.recentWeek("2026-01-05");
        check(week.length == 7 && week[0].date.equals("2025-12-30") && week[6].date.equals("2026-01-05"),
                "seven consecutive days cross a year boundary");
        check(week[0].count == 0 && week[6].count == 0 && week[6].expense == 0 && week[6].income == 0, "empty days offer quick entry, future rows excluded");
        check(week[2].income == 40000 && week[2].expense == 100, "both directions on one day");
        check(week[3].expense == 8515, "historical exchange rate rounded to cents");
        check(week[4].count == 1 && week[4].expense == 0 && week[4].income == 0, "transfers open the daily ledger but are omitted from totals");
        check(week[5].expense == 200 && index.filter(week[5].date, "", "", "", "").size() == 2,
                "tap to open date uses the same rows including subscriptions");
        List<JSONObject> drafts = index.recentDrafts("2026-01-05");
        check(drafts.size() == 2, "skip transfers, linked, future, missing account and repeated title");
        JSONObject seed = drafts.get(0);
        check(seed.getLong("amount") == 1234 && seed.getString("currency").equals("USD"), "latest original-currency amount");
        check(!seed.has("id") && !seed.has("note") && !seed.has("date") && !seed.has("cnyRate")
                && !seed.has("mobileCapture"), "no stale identity, notification, date, note or rate");
        check(drafts.get(1).getString("type").equals("income"), "income supported");
        seed.put("title", "编辑草稿");
        check(before.equals(state.toString()), "filtering and editing a draft leave the snapshot untouched");
        JSONObject history = MobileLedger.emptyState();
        history.getJSONArray("transactions")
                .put(MobileLedgerTest.tx("leap", "expense", "cash", 202, "2024-02-29"))
                .put(MobileLedgerTest.tx("first", "expense", "cash", 110, "2024-03-01"))
                .put(MobileLedgerTest.tx("other", "expense", "bank", 1234, "2024-03-01").put("currency", "USD").put("cnyRate", "6.9"))
                .put(MobileLedgerTest.tx("incoming", "income", "cash", 3210, "2024-03-02"))
                .put(MobileLedgerTest.tx("later", "expense", "cash", 123456, "2024-03-30"))
                .put(MobileLedgerTest.tx("transfer", "transfer", "bank", 123456, "2024-03-02").put("toAccountId", "cash"));
        TransactionList rows = new TransactionList(history);
        java.time.YearMonth march = java.time.YearMonth.of(2024, 3);
        TransactionList.Trend daily = new TransactionList.Trend(rows, march, "2024-03-02", false);
        check(daily.current.length == 31 && daily.current[0] == 8625 && daily.current[1] == 0, "combine historical rates, omit transfers and income");
        check(daily.previous[28] == 202 && daily.previous[29] == null && daily.previous[30] == null, "leap month has no day 30 or 31");
        check(daily.current[2] == null && daily.current[29] == null && daily.peak == 8625, "future dates have no point or peak");
        check(daily.days[1].count == 2 && daily.days[1].income == 3210, "daily ledger includes transfers");
        TransactionList.Trend total = new TransactionList.Trend(rows, march, "2024-03-02", true);
        check(total.current[1] == 8625 && total.current[2] == null, "cumulative through today only");
        check(rows.filter("", "", "", "", "1,234.56").size() == 2, "grouped amount");
        check(rows.month(march.minusMonths(1), "2024-03-02").length == 29, "month slots use the calendar");
        System.out.println("TransactionList: " + checks + " filter and repeat-entry checks passed");
    }
}
