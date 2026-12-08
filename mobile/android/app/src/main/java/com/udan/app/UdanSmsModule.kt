package com.udan.app

import android.Manifest
import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.telephony.SmsManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.atomic.AtomicInteger

class UdanSmsModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "UdanSms"

  private val requestCounter = AtomicInteger(1000)

  private fun resolveSmsManager(): SmsManager {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      reactContext.getSystemService(SmsManager::class.java) ?: SmsManager.getDefault()
    } else {
      @Suppress("DEPRECATION")
      SmsManager.getDefault()
    }
  }

  @ReactMethod
  fun isSupported(promise: Promise) {
    val hasTelephony = reactContext.packageManager.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)
    promise.resolve(hasTelephony)
  }

  @ReactMethod
  fun sendSms(phoneNumber: String, message: String, promise: Promise) {
    val granted = ContextCompat.checkSelfPermission(
      reactContext,
      Manifest.permission.SEND_SMS
    ) == PackageManager.PERMISSION_GRANTED

    if (!granted) {
      promise.reject("SMS_PERMISSION_DENIED", "SEND_SMS permission is not granted.")
      return
    }

    val cleanPhone = phoneNumber.trim()
    if (cleanPhone.length < 10 || message.trim().isEmpty()) {
      promise.reject("SMS_INVALID_ARGS", "Valid phone number and message are required.")
      return
    }

    try {
      val smsManager = resolveSmsManager()
      val parts = smsManager.divideMessage(message)
      if (parts.isNullOrEmpty()) {
        promise.reject("SMS_EMPTY_MESSAGE", "Message could not be segmented for SMS.")
        return
      }

      val reqId = requestCounter.incrementAndGet()
      val action = "com.udan.app.SMS_SENT_$reqId"
      val handler = Handler(Looper.getMainLooper())
      var settled = false

      lateinit var receiver: BroadcastReceiver
      val timeoutRunnable = Runnable {
        if (!settled) {
          settled = true
          try {
            reactContext.unregisterReceiver(receiver)
          } catch (_: Exception) {}
          promise.reject("SMS_TIMEOUT", "Timed out waiting for carrier confirmation.")
        }
      }

      receiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
          if (settled) return
          settled = true
          handler.removeCallbacks(timeoutRunnable)
          try {
            reactContext.unregisterReceiver(this)
          } catch (_: Exception) {}

          when (resultCode) {
            Activity.RESULT_OK -> {
              val res = Arguments.createMap().apply {
                putString("status", "SENT")
                putInt("parts", parts.size)
              }
              promise.resolve(res)
            }
            SmsManager.RESULT_ERROR_GENERIC_FAILURE ->
              promise.reject("SMS_GENERIC_FAILURE", "Carrier rejected SMS (check SIM balance or daily 100-SMS limit).")
            SmsManager.RESULT_ERROR_NO_SERVICE ->
              promise.reject("SMS_NO_SERVICE", "No cellular signal / SIM service available.")
            SmsManager.RESULT_ERROR_NULL_PDU ->
              promise.reject("SMS_NULL_PDU", "Invalid SMS payload (null PDU).")
            SmsManager.RESULT_ERROR_RADIO_OFF ->
              promise.reject("SMS_RADIO_OFF", "Cellular radio is off (Airplane mode?).")
            else ->
              promise.reject("SMS_FAILED_$resultCode", "SMS failed with carrier code $resultCode.")
          }
        }
      }

      val filter = IntentFilter(action)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        reactContext.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        @Suppress("UnspecifiedRegisterReceiverFlag")
        reactContext.registerReceiver(receiver, filter)
      }

      handler.postDelayed(timeoutRunnable, 15000L)

      val sentIntent = PendingIntent.getBroadcast(
        reactContext,
        reqId,
        Intent(action).setPackage(reactContext.packageName),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )

      val sentIntents = ArrayList<PendingIntent?>(parts.size)
      for (i in 0 until parts.size) {
        // Attach confirmation callback on the final part so we resolve once all parts dispatch
        sentIntents.add(if (i == parts.size - 1) sentIntent else null)
      }

      smsManager.sendMultipartTextMessage(cleanPhone, null, parts, sentIntents, null)
    } catch (e: SecurityException) {
      promise.reject("SMS_SECURITY_ERROR", e.message ?: "Missing SEND_SMS permission.")
    } catch (e: Exception) {
      promise.reject("SMS_SEND_ERROR", e.message ?: "Could not send SMS.")
    }
  }
}
