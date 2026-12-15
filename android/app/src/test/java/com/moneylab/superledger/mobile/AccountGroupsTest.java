package com.moneylab.superledger.mobile;

import org.json.JSONArray;
import org.json.JSONObject;

public final class AccountGroupsTest {
    private static int checks;
    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
        checks++;
    }

    public static void main(String[] args) throws Exception {
        String[][] banks = {{"abc", "农业银行"}, {"boc", "中国银行"}};
        JSONObject bank = MobileLedgerTest.account("a", "CNY", 12345, null).put("type", "银行卡").put("bankId", "boc");
        JSONObject foreign = MobileLedgerTest.account("b", "USD", -200, "7.12").put("type", "信用卡").put("bankId", "boc");
        JSONObject other = MobileLedgerTest.account("c", "JPY", 115, "0.05").put("providerId", "virtual-card").put("bankId", "abc");
        JSONObject wallet = MobileLedgerTest.account("d", "CNY", 200, null).put("providerId", "wechat").put("type", "银行卡").put("bankId", "boc");
        JSONObject unknown = MobileLedgerTest.account("e", "CNY", 500, null).put("type", "银行卡").put("bankId", "unknown");
        JSONObject second = MobileLedgerTest.account("f", "CNY", 655, null).put("type", "储蓄卡").put("bankId", "boc");
        JSONArray accounts = new JSONArray().put(bank).put(other).put(wallet).put(foreign).put(unknown).put(second);
        JSONObject state = MobileLedger.emptyState().put("accounts", accounts);
        String before = state.toString();
        AccountGroups groups = new AccountGroups(accounts, MobileLedger.balances(state, "2026-12-15"), banks);
        check(groups.banks.size() == 2 && groups.banks.keySet().iterator().next().equals("boc"), "first appearance order");
        AccountGroups.Bank boc = groups.banks.get("boc");
        check(boc.cards.size() == 3 && boc.cards.get(1) == foreign, "card identity and member order");
        check(boc.totals.get("CNY") == 13000 && boc.totals.get("USD") == -200 && boc.cny == 11576, "native and converted balances");
        check(groups.banks.get("abc").cny == 575, "JPY precision");
        check(groups.singles.size() == 2 && groups.singles.get(0) == wallet && groups.singles.get(1) == unknown, "wallet and unknown issuer stay separate");
        check(before.equals(state.toString()), "grouping never changes the ledger");
        System.out.println("AccountGroups: " + checks + " read-only bank grouping checks passed");
    }
}
