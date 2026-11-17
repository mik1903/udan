package com.udan.pos.listener;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import org.json.JSONObject;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Udan POS - Background Android Notification Listener
 * Intercepts incoming payment notifications from:
 * - Google Pay / Google Pay for Business
 * - PhonePe / PhonePe for Business
 * - Paytm / Paytm for Business
 * - BHIM / NPCI Apps
 * - Bank Apps & Bank SMS
 */
public class UdanNotificationListener extends NotificationListenerService {

    private static final String TAG = "UdanPaymentListener";

    // Supported Payment & Banking App Package Names
    private static final String[] PAYMENT_PACKAGES = {
        "com.google.android.apps.nbu.paisa.user",
        "com.google.android.apps.nbu.paisa.merchant",
        "com.phonepe.app",
        "com.phonepe.merchant",
        "net.one97.paytm",
        "com.paytm.business",
        "in.org.npci.upiapp",
        "com.whatsapp", // WhatsApp Pay
        "com.sbi.upi",
        "com.icicibank.imobile",
        "com.snapwork.hdfc",
        "com.axis.mobile"
    };

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        String packageName = sbn.getPackageName();
        if (!isPaymentApp(packageName)) {
            return;
        }

        Notification notification = sbn.getNotification();
        if (notification == null) return;

        Bundle extras = notification.extras;
        if (extras == null) return;

        String title = extras.getString(Notification.EXTRA_TITLE, "");
        CharSequence textChar = extras.getCharSequence(Notification.EXTRA_TEXT);
        String text = textChar != null ? textChar.toString() : "";

        String combined = (title + " " + text).trim();
        Log.d(TAG, "Intercepted notification from [" + packageName + "]: " + combined);

        // Check if message indicates incoming money credit
        if (isCreditNotification(combined)) {
            syncPaymentToBackend(combined, "ANDROID_NOTIFICATION", packageName);
        }
    }

    private boolean isPaymentApp(String packageName) {
        for (String pkg : PAYMENT_PACKAGES) {
            if (pkg.equalsIgnoreCase(packageName)) {
                return true;
            }
        }
        // Also capture default SMS apps that receive bank SMS
        return packageName.contains("messaging") || packageName.contains("sms") || packageName.contains("mms");
    }

    private boolean isCreditNotification(String text) {
        String lower = text.toLowerCase();
        return (lower.contains("received") || lower.contains("credited") || lower.contains("deposit"))
                && (lower.contains("₹") || lower.contains("rs") || lower.contains("inr"));
    }

    private void syncPaymentToBackend(final String rawText, final String source, final String senderPackage) {
        new Thread(() -> {
            try {
                String backendUrl = Config.getBackendUrl(getApplicationContext()) + "/api/payments/listener-sync";
                String orgId = Config.getOrgId(getApplicationContext());

                URL url = new URL(backendUrl);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/json; utf-8");
                conn.setDoOutput(true);
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);

                JSONObject payload = new JSONObject();
                payload.put("orgId", orgId);
                payload.put("rawText", rawText);
                payload.put("source", source);
                payload.put("packageName", senderPackage);

                byte[] postData = payload.toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(postData);
                }

                int responseCode = conn.getResponseCode();
                Log.i(TAG, "Synced payment to server. HTTP Status: " + responseCode);
                conn.disconnect();
            } catch (Exception e) {
                Log.e(TAG, "Failed to send payment sync to backend: " + e.getMessage());
            }
        }).start();
    }
}
