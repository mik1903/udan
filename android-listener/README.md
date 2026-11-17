# Udan POS - Android Notification & SMS Payment Sync Bridge

This companion Android service runs in the background on whichever Android smartphone/device in your retail shop receives bank notifications or UPI alerts (e.g., Google Pay for Business, PhonePe Business, Paytm for Business, or Bank SMS).

---

## How It Works

1. **Automatic Interception**:
   * As soon as a customer pays ₹100, the UPI app or bank drops a notification:
     * *“Received ₹100 on Google Pay from Priya (UPI Ref: 432109876543)”*
     * *“A/C 1234 credited with Rs 100.00 by UPI ref 432109876543”*
   * `UdanNotificationListener` or `UdanSmsReceiver` intercepts this message instantly.

2. **Zero-Latency Push**:
   * Posts payload to `POST /api/payments/listener-sync`.
   * Backend matches the amount against active `HOLD` / `PENDING` orders.
   * Order status changes to **PAID**.
   * Inventory is deducted.
   * A WebSocket signal is broadcast to all phones/tablets in the store!

---

## Setup Instructions on Shop Phone

1. Install the APK on the Android device.
2. Go to **Android Settings $\rightarrow$ Apps & Notifications $\rightarrow$ Special App Access $\rightarrow$ Notification Access**.
3. Toggle ON **"Udan Payment Bridge"**.
4. Grant SMS permissions when prompted.
5. In battery settings, set battery optimization to **"Don't optimize" / "Unrestricted"** so Android does not kill the listener when the screen is off.
