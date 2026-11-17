package com.udan.pos.listener;

import android.content.Context;
import android.content.SharedPreferences;

public class Config {
    private static final String PREF_NAME = "udan_listener_prefs";
    private static final String KEY_BACKEND_URL = "backend_url";
    private static final String KEY_ORG_ID = "org_id";

    // Default configuration (can be updated dynamically from UI or QR scan)
    private static final String DEFAULT_BACKEND_URL = "http://10.0.2.2:5001"; // or your server URL/domain
    private static final String DEFAULT_ORG_ID = "f89e38df-9372-4f39-8ffe-fbc9ef735863";

    public static String getBackendUrl(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_BACKEND_URL, DEFAULT_BACKEND_URL);
    }

    public static void setBackendUrl(Context context, String url) {
        SharedPreferences prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_BACKEND_URL, url).apply();
    }

    public static String getOrgId(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_ORG_ID, DEFAULT_ORG_ID);
    }

    public static void setOrgId(Context context, String orgId) {
        SharedPreferences prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_ORG_ID, orgId).apply();
    }
}
