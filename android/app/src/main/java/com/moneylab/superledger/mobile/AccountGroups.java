package com.moneylab.superledger.mobile;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Display groups only. Original records, transfer endpoints and payment sources remain independent. */
final class AccountGroups {
    static final class Bank {
        final String id, name;
        final List<JSONObject> cards = new ArrayList<>();
        final Map<String, Long> totals = new LinkedHashMap<>();
        long cny;

        Bank(String id, String name) {
            this.id = id;
            this.name = name;
        }

        void add(JSONObject card, long balance) throws Exception {
            String code = MobileLedger.currency(card);
            long converted = MobileLedger.toCnyCents(balance, code, MobileLedger.currencyRate(card));
            totals.put(code, Math.addExact(totals.getOrDefault(code, 0L), balance));
            cny = Math.addExact(cny, converted);
            cards.add(card);
        }
    }

    final Map<String, Bank> banks = new LinkedHashMap<>();
    final List<JSONObject> singles = new ArrayList<>();

    AccountGroups(JSONArray accounts, JSONObject balances, String[][] catalog) throws Exception {
        Map<String, String> known = new LinkedHashMap<>();
        for (String[] bank : catalog) known.put(bank[0], bank[1]);
        for (int i = 0; i < accounts.length(); i++) {
            JSONObject account = accounts.getJSONObject(i);
            String bank = account.optString("bankId");
            if (!known.containsKey(bank) || !isCard(account)) {
                singles.add(account);
                continue;
            }
            if (!banks.containsKey(bank)) banks.put(bank, new Bank(bank, known.get(bank)));
            banks.get(bank).add(account, balances.getLong(account.getString("id")));
        }
    }

    private static boolean isCard(JSONObject account) {
        String type = account.optString("type");
        switch (account.optString("providerId")) {
            case "wechat": case "alipay": case "cash": case "apple-balance": return false;
            case "bank-card": case "virtual-card": return true;
            default: return type.contains("银行卡") || type.contains("储蓄卡") || type.contains("信用卡") || type.contains("虚拟卡");
        }
    }
}
