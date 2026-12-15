package com.moneylab.superledger.mobile;

import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * A single in-memory session survives rotation without retaining an Activity.
 * Neither the temporary QR key nor a server response is written to view state.
 */
final class MobileSyncSession {
    private final Context application;
    private final LedgerStore store;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private boolean disposed;
    private SyncClient.Pairing retry;
    private String message = "";
    private final Runnable expire = () -> {
        retry = null;
        notifyChange();
    };

    MobileSyncSession(Context context, LedgerStore store) {
        application = context.getApplicationContext();
        this.store = store;
    }

    void reset(String notice) {
        ui.removeCallbacks(expire);
        retry = null;
        message = notice;
    }

    void dispose() {
        disposed = true;
        reset("");
    }

    String message() { return message; }

    SyncClient.Pairing retry() {
        if (retry != null && retry.expiresAt <= System.currentTimeMillis()) reset(message);
        return retry;
    }

    void start(SyncClient.Pairing selected) throws Exception {
        selected.requireActive();
        store.startSync();
        reset("");
        try {
            new Thread(() -> run(selected), "ledger-local-sync").start();
        } catch (RuntimeException error) {
            store.endSync();
            throw error;
        }
    }

    static int fundingWaitCount(JSONObject data) throws Exception {
        JSONArray conflicts = data.getJSONArray("conflicts");
        int count = 0;
        for (int i = 0; i < conflicts.length(); i++) {
            if (conflicts.getJSONObject(i).optBoolean("retryWhenFunded")) count++;
        }
        return count;
    }

    private void run(SyncClient.Pairing selected) {
        String result;
        boolean canRetry;
        try {
            SyncClient.BatchResult summary = SyncClient.synchronizeBatches(selected, store);
            JSONObject latest = store.screenSnapshot();
            int funding = fundingWaitCount(latest);
            canRetry = summary.hasMore;
            result = (canRetry ? "本轮已完成，还有修改待上传" : "同步完成")
                    + "\n新增 " + summary.added + " 笔 · 更新 " + summary.updated + " 笔 · 删除 " + summary.deleted + " 笔"
                    + "\n已去重 " + summary.duplicates + " 笔 · 待确认冲突 " + (latest.getJSONArray("conflicts").length() - funding) + " 项"
                    + "\n等待补款的账期 " + funding + " 项 · 剩余待上传 " + latest.getJSONArray("operations").length() + " 项";
        } catch (Exception error) {
            canRetry = error instanceof SyncClient.ConnectionFailure;
            result = "同步尚未完成\n" + (error.getMessage() == null ? "请检查连接后重试" : error.getMessage());
        }
        String notice = result;
        SyncClient.Pairing next = canRetry ? selected : null;
        ui.post(() -> {
            // Publish the result before a new request can replace it.
            store.endSync();
            if (!disposed) {
                message = notice;
                long remaining = selected.expiresAt - System.currentTimeMillis();
                if (next != null && remaining > 0) {
                    retry = next;
                    ui.postDelayed(expire, remaining);
                }
            }
            notifyChange();
        });
    }

    private void notifyChange() {
        application.sendBroadcast(new Intent(MainActivity.ACTION_CHANGED).setPackage(application.getPackageName()));
    }
}
