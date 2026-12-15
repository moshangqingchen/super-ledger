package com.moneylab.superledger.mobile;

import org.json.JSONArray;
import org.json.JSONObject;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Read-only counterpart of bookingPlan in subscription-overview.mjs, in each wallet's own minor units. */
final class BookingPlan {
    static final class Row {
        final JSONObject subscription;
        final String first;
        final int hour, count, pending;
        final long cost;

        Row(JSONObject sub, String first, int count, int pending) throws Exception {
            subscription = sub;
            this.first = first;
            this.hour = MobileLedger.subscriptionDueHour(sub, first);
            this.count = count;
            this.pending = pending;
            this.cost = Math.multiplyExact(sub.getLong("amount"), (long) count);
        }
    }

    static final class Group {
        final JSONObject account;
        final String currency;
        final long balance;
        final List<Row> rows = new ArrayList<>();
        long required;
        int count;

        Group(JSONObject account, long balance) throws Exception {
            this.account = account;
            this.balance = balance;
            currency = MobileLedger.currency(account);
        }

        long shortfall() {
            return Math.max(0, Math.subtractExact(required, balance));
        }
    }

    final String date, through;
    final List<Group> groups = new ArrayList<>();
    final int count;

    BookingPlan(JSONObject state, int days, long nowMillis) throws Exception {
        if (days != 7 && days != 30 && days != 90) throw new IllegalArgumentException("请选择 7、30 或 90 天");
        ZonedDateTime now = MobileLedger.beijingDateTime(nowMillis);
        date = now.toLocalDate().toString();
        LocalDate end = now.toLocalDate().plusDays(days - 1);
        through = end.getYear() > 2199 ? "2199-12-31" : end.toString();

        JSONObject balances = MobileLedger.balances(state, date);
        Map<String, Group> accounts = new LinkedHashMap<>();
        JSONArray wallets = state.getJSONArray("accounts");
        for (int i = 0; i < wallets.length(); i++) {
            JSONObject wallet = wallets.getJSONObject(i);
            String id = wallet.getString("id");
            accounts.put(id, new Group(wallet, balances.getLong(id)));
        }
        Set<String> recorded = new HashSet<>();
        JSONArray transactions = state.getJSONArray("transactions");
        for (int i = 0; i < transactions.length(); i++) {
            JSONObject tx = transactions.getJSONObject(i);
            if (tx.has("occurrenceKey")) recorded.add(tx.getString("occurrenceKey"));
        }

        int total = 0;
        JSONArray subscriptions = state.getJSONArray("subscriptions");
        for (int i = 0; i < subscriptions.length(); i++) {
            JSONObject sub = subscriptions.getJSONObject(i);
            if (!sub.getBoolean("active")) continue;
            String prefix = sub.getString("id") + ":";
            Set<String> processed = new HashSet<>();
            JSONArray keys = sub.getJSONArray("processedOccurrences");
            for (int j = 0; j < keys.length(); j++) processed.add(keys.getString(j));
            String first = null;
            int periods = 0, pending = 0;
            JSONArray dates = MobileLedger.dueDates(sub, through);
            for (int j = 0; j < dates.length(); j++) {
                String due = dates.getString(j), key = prefix + due.substring(0, 7);
                if (processed.contains(key) || recorded.contains(key)) continue;
                if (first == null) first = due;
                if (due.compareTo(date) < 0 || (due.equals(date) && MobileLedger.subscriptionDueHour(sub, due) <= now.getHour())) pending++;
                periods++;
            }
            if (periods == 0) continue;
            Group group = accounts.get(sub.getString("accountId"));
            if (group == null) throw new Exception("订阅扣款账户不存在");
            Row row = new Row(sub, first, periods, pending);
            group.rows.add(row);
            // The schema allows at most 1000 plans × 3600 periods × 10^12 units, within a signed long.
            group.required = Math.addExact(group.required, row.cost);
            group.count += periods;
            total += periods;
        }
        count = total;
        for (Group group : accounts.values()) {
            if (group.rows.isEmpty()) continue;
            group.rows.sort(Comparator.comparing((Row r) -> r.first).thenComparingInt(r -> r.hour));
            groups.add(group);
        }
        groups.sort(Comparator.comparing((Group g) -> g.shortfall() == 0).thenComparing(g -> g.rows.get(0).first));
    }
}
