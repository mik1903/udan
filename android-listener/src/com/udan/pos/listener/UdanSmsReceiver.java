package com.udan.pos.listener;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.telephony.SmsMessage;
import android.util.Log;
import org.json.JSONObject;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Udan POS - Bank SMS Receiver
 * Listens for SMS from HDFC, ICICI, SBI, Axis, etc. indicating account credit.
 */
public class UdanSmsReceiver extends BroadcastReceiver {

    private static final String TAG = "UdanSmsReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        if ("android.provider.Telephony.SMS_RECEIVED".equals(intent.getAction())) {
            Bundle bundle = intent.getExtras();
            if (bundle != null) {
                Object[] pdus = (Object[]) bundle.get("pdus");
                if (pdus != null) {
                    for (Object pdu : pdus) {
                        SmsMessage sms = SmsMessage.createFromPdu((byte[]) pdu);
                        String sender = sms.getDisplayOriginatingAddress();
                        String messageBody = sms.getMessageBody();

                        Log.d(TAG, "Incoming SMS from " + sender + ": " + messageBody);

                        if (isBankCreditSms(messageBody)) {
                            syncSmsPayment(context, messageBody, sender);
                        }
                    }
                }
            }
        }
    }

    private boolean isBankCreditSms(String text) {
        String lower = text.toLowerCase();
        return (lower.contains("credited") || lower.contains("received") || lower.contains("deposited"))
                && (lower.contains("rs") || lower.contains("inr") || lower.contains("₹"));
    }

    private void syncSmsPayment(Context context, String messageBody, String sender) {
        new Thread(() -> {
            try {
                String backendUrl = Config.getBackendUrl(context) + "/api/payments/listener-sync";
                String orgId = Config.getOrgId(context);

                URL url = new URL(backendUrl);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/json; utf-8");
                conn.setDoOutput(true);
                conn.setConnectTimeout(8000);

                JSONObject payload = new JSONObject();
                payload.put("orgId", orgId);
                payload.put("rawText", messageBody);
                payload.put("source", "BANK_SMS");
                payload.put("sender", sender);

                byte[] postData = payload.toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(postData);
                }

                int responseCode = conn.getResponseCode();
                Log.i(TAG, "Synced SMS to server. Response: " + responseCode);
                conn.disconnect();
            } catch (Exception e) {
                Log.e(TAG, "Error syncing SMS payment: " + e.getMessage());
            }
        }).start();
    }
}
