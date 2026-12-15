package com.moneylab.superledger.mobile;

import java.io.IOException;
import java.net.ConnectException;
import java.net.NoRouteToHostException;
import java.net.SocketTimeoutException;
import org.json.JSONArray;
import org.json.JSONObject;

public final class SyncClientTest {
    private static int checks;

    private static void check(boolean condition, String label) {
        if (!condition) throw new AssertionError(label);
        checks++;
    }

    public static void main(String[] args) throws Exception {
        JSONObject qr = new JSONObject().put("app", "superledger").put("v", 1).put("protocolVersion", 2)
                .put("key", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")
                .put("sessionId", "0123456789abcdef0123456789abcdef")
                .put("addresses", new JSONArray().put("http://192.168.42.1:4096/"))
                .put("expiresAt", System.currentTimeMillis() + 60_000);
        SyncClient.Pairing pairing = SyncClient.parsePairing("  \uFEFF" + qr + "  ");
        check(pairing.addresses.get(0).equals("http://192.168.42.1:4096"), "pasted file marker and trailing slash");
        qr.put("addresses", new JSONArray().put("http://192.168.42.1:4096/ PRIVATE_VALUE"));
        try {
            SyncClient.parsePairing(qr.toString());
            throw new AssertionError("invalid URL accepted");
        } catch (Exception expected) {
            check(!expected.getMessage().contains("PRIVATE_VALUE"), "malformed pasted endpoint is never echoed");
        }
        for (Exception cause : new Exception[]{new ConnectException("PRIVATE_VALUE"), new NoRouteToHostException("PRIVATE_VALUE"),
                new SocketTimeoutException("PRIVATE_VALUE"), new IOException("PRIVATE_VALUE"), new Exception("PRIVATE_VALUE")}) {
            check(!SyncClient.connectionHint(cause).contains("PRIVATE_VALUE"), "raw transport details kept out of UI");
        }
        check(SyncClient.connectionHint(new SocketTimeoutException()).contains("超时"), "timeouts suggest retry");
        check(SyncClient.connectionHint(new ConnectException()).contains("Wi-Fi"), "local network troubleshooting");
        check(SyncClient.connectionHint(new Exception()).contains("扫码"), "invalid response suggests re-pairing");
        System.out.println("SyncClient: " + checks + " offline pairing and connection checks passed");
    }
}
