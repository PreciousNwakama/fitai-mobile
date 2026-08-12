package com.fitai.stepcounter

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import androidx.core.content.ContextCompat
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class FitAIStepCounterModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext
      ?: throw IllegalStateException("React context is not available.")

  override fun definition() = ModuleDefinition {
    Name("FitAIStepCounter")

    AsyncFunction("isAvailableAsync") { promise: Promise ->
      promise.resolve(getStepCounterSensor() != null)
    }

    AsyncFunction("getPermissionStatusAsync") { promise: Promise ->
      promise.resolve(permissionStatus())
    }

    AsyncFunction("requestPermissionsAsync") { promise: Promise ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        promise.resolve(permissionStatus())
        return@AsyncFunction
      }

      Permissions.askForPermissionsWithPermissionsManager(
        appContext.permissions,
        promise,
        Manifest.permission.ACTIVITY_RECOGNITION
      )
    }

    AsyncFunction("getTodayStepsAsync") { promise: Promise ->
      if (getStepCounterSensor() == null) {
        promise.reject("ERR_STEP_SENSOR_UNAVAILABLE", "This phone does not expose a hardware step counter.", null)
        return@AsyncFunction
      }

      if (!hasActivityPermission()) {
        promise.reject("ERR_STEP_PERMISSION_DENIED", "Activity recognition permission is required.", null)
        return@AsyncFunction
      }

      readCurrentStepCounter { currentCounter ->
        val dateKey = todayKey()
        val preferences = context.getSharedPreferences("fitai_step_counter", Context.MODE_PRIVATE)
        val baselineKey = "baseline_$dateKey"
        val savedBaseline = if (preferences.contains(baselineKey)) {
          preferences.getFloat(baselineKey, currentCounter)
        } else {
          preferences.edit().putFloat(baselineKey, currentCounter).apply()
          currentCounter
        }
        val baseline = if (currentCounter < savedBaseline) {
          preferences.edit().putFloat(baselineKey, currentCounter).apply()
          currentCounter
        } else {
          savedBaseline
        }

        val steps = kotlin.math.max(0, (currentCounter - baseline).toInt())
        promise.resolve(
          mapOf(
            "steps" to steps,
            "source" to "phone_sensor",
            "date" to dateKey,
            "rawCounter" to currentCounter
          )
        )
      }
    }
  }

  private fun getSensorManager(): SensorManager {
    return context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
  }

  private fun getStepCounterSensor(): Sensor? {
    return getSensorManager().getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
  }

  private fun hasActivityPermission(): Boolean {
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
      ContextCompat.checkSelfPermission(context, Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED
  }

  private fun permissionStatus(): Map<String, Any> {
    val granted = hasActivityPermission()
    return mapOf(
      "granted" to granted,
      "status" to if (granted) "granted" else "denied",
      "canAskAgain" to true,
      "expires" to "never"
    )
  }

  private fun readCurrentStepCounter(onResult: (Float) -> Unit) {
    val sensorManager = getSensorManager()
    val sensor = getStepCounterSensor()

    if (sensor == null) {
      onResult(0f)
      return
    }

    val listener = object : SensorEventListener {
      override fun onSensorChanged(event: SensorEvent) {
        sensorManager.unregisterListener(this)
        onResult(event.values.firstOrNull() ?: 0f)
      }

      override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
    }

    sensorManager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL)
  }

  private fun todayKey(): String {
    return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
  }
}
