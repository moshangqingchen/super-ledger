package com.moneylab.superledger.mobile;

import org.json.JSONArray;
import org.json.JSONObject;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Derived from one ledger snapshot. Sorting and account lookups are shared by all its filters. */
final class TransactionList {
    final List<JSONObject> rows;
    private final Map<String, JSONObject> accounts = new HashMap<>();
    private final Map<String, String> searchText = new HashMap<>();
    private final Map<String, String> searchAmounts = new HashMap<>();

    TransactionList(JSONObject state) throws Exception {
        JSONArray wallets = state.getJSONArray("accounts");
        for (int i = 0; i < wallets.length(); i++) {
            JSONObject wallet = wallets.getJSONObject(i);
            accounts.put(wallet.getString("id"), wallet);
        }
        JSONArray transactions = state.getJSONArray("transactions");
        List<JSONObject> sorted = new ArrayList<>(transactions.length());
        // As on desktop, the latest entry wins date ties without reordering the stored array.
        for (int i = transactions.length() - 1; i >= 0; i--) sorted.add(transactions.getJSONObject(i));
        sorted.sort((a, b) -> b.optString("date").compareTo(a.optString("date")));
        rows = Collections.unmodifiableList(sorted);
    }

    static String accountName(JSONObject account) {
        if (account == null) return "未选账户";
        if (AppleBalance.isAppleBalance(account)) return AppleBalance.accountLabel(account);
        String code = account.optString("currency", "CNY");
        String tail = account.optString("lastFour");
        return account.optString("name", "账户") + (tail.isEmpty() ? "" : " · " + tail)
                + (code.equals("CNY") ? "" : " · " + code);
    }

    JSONObject account(String id) {
        return accounts.get(id);
    }

    private String searchable(JSONObject tx) throws Exception {
        String id = tx.getString("id");
        String cached = searchText.get(id);
        if (cached != null) return cached;
        String text = tx.optString("title") + " " + tx.optString("note") + " " + tx.optString("category")
                + " " + tx.optString("date") + " " + accountName(account(tx.optString("accountId")));
        if (tx.has("toAccountId")) text += " " + accountName(account(tx.optString("toAccountId")));
        text = text.toLowerCase(Locale.ROOT);
        searchText.put(id, text);
        return text;
    }

    private String amounts(JSONObject tx) throws Exception {
        String id = tx.getString("id"), cached = searchAmounts.get(id);
        if (cached != null) return cached;
        String value = amount(tx.getLong("amount"), MobileLedger.currency(tx));
        if (tx.has("toAmount")) value += " " + amount(tx.getLong("toAmount"), tx.optString("toCurrency", "CNY"));
        searchAmounts.put(id, value);
        return value;
    }

    private static String amount(long value, String currency) throws Exception {
        if (currency.equals("USDT")) return MobileLedger.amountInput(value, currency);
        return java.math.BigDecimal.valueOf(value, MobileLedger.decimals(currency)).toPlainString();
    }

    List<JSONObject> filter(String datePrefix, String type, String category, String accountId, String query) throws Exception {
        return filter(datePrefix, type, category, accountId, query, false);
    }

    List<JSONObject> filter(String datePrefix, String type, String category, String accountId, String query,
                            boolean hideAmounts) throws Exception {
        String needle = query.trim().toLowerCase(Locale.ROOT);
        String number = !hideAmounts && needle.matches("[0-9,.]+") ? needle.replace(",", "") : "";
        List<JSONObject> result = new ArrayList<>();
        for (JSONObject tx : rows) {
            if (!datePrefix.isEmpty() && !tx.optString("date").startsWith(datePrefix)) continue;
            if (!type.isEmpty() && !type.equals(tx.optString("type"))) continue;
            if (!category.isEmpty() && !category.equals(tx.optString("category"))) continue;
            if (!accountId.isEmpty() && !accountId.equals(tx.optString("accountId"))
                    && !accountId.equals(tx.optString("toAccountId"))) continue;
            if (!needle.isEmpty() && !searchable(tx).contains(needle)
                    && (number.isEmpty() || !amounts(tx).contains(number))) continue;
            result.add(tx);
        }
        return result;
    }

    static final class Day {
        final String date;
        int count;
        long income, expense;

        Day(LocalDate date) { this.date = date.toString(); }
    }

    /** Transfers count as records in the calendar, but do not change income or expenses. */
    Day[] recentWeek(String today) throws Exception {
        return days(LocalDate.parse(today).minusDays(6), 7, today);
    }

    Day[] month(YearMonth month, String today) throws Exception {
        return days(month.atDay(1), month.lengthOfMonth(), today);
    }

    private Day[] days(LocalDate start, int length, String today) throws Exception {
        Day[] days = new Day[length];
        for (int i = 0; i < days.length; i++) days[i] = new Day(start.plusDays(i));
        int cursor = days.length - 1;
        for (JSONObject tx : rows) {
            String date = tx.getString("date");
            if (date.compareTo(today) > 0 || date.compareTo(days[days.length - 1].date) > 0) continue;
            while (cursor >= 0 && days[cursor].date.compareTo(date) > 0) cursor--;
            if (cursor < 0) break;
            Day day = days[cursor];
            day.count++;
            String kind = tx.getString("type");
            if ("income".equals(kind)) day.income = Math.addExact(day.income, MobileLedger.transactionCnyAmount(tx));
            if ("expense".equals(kind)) day.expense = Math.addExact(day.expense, MobileLedger.transactionCnyAmount(tx));
        }
        return days;
    }

    /** A shorter previous month and dates after today produce gaps rather than zeroes. */
    static final class Trend {
        final Day[] days;
        final Long[] current, previous;
        final boolean cumulative;
        long peak;

        Trend(TransactionList index, YearMonth month, String today, boolean cumulative) throws Exception {
            this.cumulative = cumulative;
            days = index.month(month, today);
            current = values(days, today);
            previous = values(index.month(month.minusMonths(1), today), today);
        }

        private Long[] values(Day[] source, String today) {
            Long[] result = new Long[days.length];
            long sum = 0;
            for (int i = 0; i < Math.min(source.length, result.length); i++) {
                if (source[i].date.compareTo(today) > 0) break;
                sum = Math.addExact(sum, source[i].expense);
                result[i] = cumulative ? sum : source[i].expense;
                peak = Math.max(peak, result[i]);
            }
            return result;
        }
    }

    /** Only copy form defaults. Save assigns today's date, a fresh ID and the account's current rate. */
    List<JSONObject> recentDrafts(String today) throws Exception {
        List<JSONObject> drafts = new ArrayList<>();
        Set<List<String>> seen = new HashSet<>();
        for (JSONObject tx : rows) {
            String type = tx.optString("type"), accountId = tx.optString("accountId");
            if (!("expense".equals(type) || "income".equals(type)) || tx.has("subscriptionId")
                    || tx.has("occurrenceKey") || tx.optString("date").compareTo(today) > 0) continue;
            JSONObject wallet = account(accountId);
            if (wallet == null || !MobileLedger.currency(wallet).equals(MobileLedger.currency(tx))) continue;
            String title = tx.optString("title"), category = tx.optString("category");
            if (!seen.add(java.util.Arrays.asList(type, accountId, title, category))) continue;
            drafts.add(new JSONObject().put("type", type).put("accountId", accountId).put("title", title)
                    .put("category", category).put("amount", tx.getLong("amount")).put("currency", MobileLedger.currency(tx)));
            if (drafts.size() == 4) break;
        }
        return drafts;
    }
}
