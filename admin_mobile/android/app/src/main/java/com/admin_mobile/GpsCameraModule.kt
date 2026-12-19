package com.admin_mobile

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.*
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.media.ExifInterface
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Base64
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.facebook.react.bridge.*
import java.io.ByteArrayOutputStream
import java.io.File
import kotlin.math.max
import kotlin.math.roundToInt

class GpsCameraModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), ActivityEventListener {

    private var pendingPromise: Promise? = null
    private var photoFile: File? = null
    private var overlayHeadline: String = ""
    private var overlayAddress: String = ""
    private var overlayLatLng: String = ""
    private var overlayDateTime: String = ""

    companion object {
        private const val REQUEST_CAPTURE_IMAGE = 4091
        private const val REQUEST_CAPTURE_PLAIN = 4092
        private const val REQUEST_PICK_IMAGE = 4093
    }

    init {
        reactContext.addActivityEventListener(this)
    }

    override fun getName(): String = "GpsCamera"

    @ReactMethod
    fun getCurrentLocation(promise: Promise) {
        val hasFine = ContextCompat.checkSelfPermission(
            reactContext, Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val hasCoarse = ContextCompat.checkSelfPermission(
            reactContext, Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED

        if (!hasFine && !hasCoarse) {
            promise.reject("PERMISSION_DENIED", "Location permission is required.")
            return
        }

        val lm = reactContext.getSystemService(Context.LOCATION_SERVICE) as LocationManager
        val providers = listOf(
            LocationManager.GPS_PROVIDER,
            LocationManager.NETWORK_PROVIDER,
            LocationManager.PASSIVE_PROVIDER
        )

        var bestLast: Location? = null
        for (p in providers) {
            try {
                if (lm.isProviderEnabled(p)) {
                    val loc = lm.getLastKnownLocation(p)
                    if (loc != null && (bestLast == null || loc.time > bestLast.time)) {
                        bestLast = loc
                    }
                }
            } catch (_: SecurityException) {
            } catch (_: Exception) {
            }
        }

        val twoMinsAgo = System.currentTimeMillis() - 120_000L
        if (bestLast != null && bestLast.time >= twoMinsAgo) {
            val map = Arguments.createMap().apply {
                putDouble("latitude", bestLast.latitude)
                putDouble("longitude", bestLast.longitude)
            }
            promise.resolve(map)
            return
        }

        val handler = Handler(Looper.getMainLooper())
        var resolved = false

        val listener = object : LocationListener {
            override fun onLocationChanged(location: Location) {
                if (resolved) return
                resolved = true
                try { lm.removeUpdates(this) } catch (_: Exception) {}
                handler.removeCallbacksAndMessages(null)
                val map = Arguments.createMap().apply {
                    putDouble("latitude", location.latitude)
                    putDouble("longitude", location.longitude)
                }
                promise.resolve(map)
            }

            override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
            override fun onProviderEnabled(provider: String) {}
            override fun onProviderDisabled(provider: String) {}
        }

        handler.post {
            var requested = false
            for (p in listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)) {
                try {
                    if (lm.isProviderEnabled(p)) {
                        lm.requestLocationUpdates(p, 0L, 0f, listener, Looper.getMainLooper())
                        requested = true
                    }
                } catch (_: Exception) {}
            }

            if (!requested) {
                if (bestLast != null) {
                    val map = Arguments.createMap().apply {
                        putDouble("latitude", bestLast.latitude)
                        putDouble("longitude", bestLast.longitude)
                    }
                    promise.resolve(map)
                } else {
                    promise.reject("GPS_DISABLED", "Please turn ON Device GPS / Location.")
                }
                return@post
            }

            handler.postDelayed({
                if (resolved) return@postDelayed
                resolved = true
                try { lm.removeUpdates(listener) } catch (_: Exception) {}
                if (bestLast != null) {
                    val map = Arguments.createMap().apply {
                        putDouble("latitude", bestLast.latitude)
                        putDouble("longitude", bestLast.longitude)
                    }
                    promise.resolve(map)
                } else {
                    promise.reject("GPS_TIMEOUT", "Could not get GPS fix. Move near a window or enable High Accuracy GPS.")
                }
            }, 6000)
        }
    }

    @ReactMethod
    fun captureSelfieWithGpsOverlay(
        headline: String,
        fullAddress: String,
        latLngText: String,
        dateTimeText: String,
        promise: Promise
    ) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "App activity not available")
            return
        }
        val hasCam = ContextCompat.checkSelfPermission(
            reactContext, Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasCam) {
            promise.reject("PERMISSION_DENIED", "Camera permission is required.")
            return
        }

        pendingPromise = promise
        overlayHeadline = headline
        overlayAddress = fullAddress
        overlayLatLng = latLngText
        overlayDateTime = dateTimeText

        try {
            val outFile = File(reactContext.cacheDir, "att_${System.currentTimeMillis()}.jpg")
            photoFile = outFile
            val photoUri: Uri = FileProvider.getUriForFile(
                reactContext,
                "${reactContext.packageName}.fileprovider",
                outFile
            )
            val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, photoUri)
                putExtra("android.intent.extras.CAMERA_FACING", 1)
                putExtra("android.intent.extras.LENS_FACING_FRONT", 1)
                putExtra("android.intent.extra.USE_FRONT_CAMERA", true)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            }
            activity.startActivityForResult(intent, REQUEST_CAPTURE_IMAGE)
        } catch (e: Exception) {
            pendingPromise = null
            promise.reject("CAMERA_ERROR", e.message ?: "Failed to open camera")
        }
    }

    @ReactMethod
    fun capturePlainPhoto(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "App activity not available")
            return
        }
        val hasCam = ContextCompat.checkSelfPermission(
            reactContext, Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasCam) {
            promise.reject("PERMISSION_DENIED", "Camera permission is required.")
            return
        }
        pendingPromise = promise
        try {
            val outFile = File(reactContext.cacheDir, "doc_${System.currentTimeMillis()}.jpg")
            photoFile = outFile
            val photoUri: Uri = FileProvider.getUriForFile(
                reactContext,
                "${reactContext.packageName}.fileprovider",
                outFile
            )
            val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, photoUri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            }
            activity.startActivityForResult(intent, REQUEST_CAPTURE_PLAIN)
        } catch (e: Exception) {
            pendingPromise = null
            promise.reject("CAMERA_ERROR", e.message ?: "Failed to open camera")
        }
    }

    @ReactMethod
    fun pickImageFromGallery(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "App activity not available")
            return
        }
        pendingPromise = promise
        try {
            val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                type = "image/*"
                addCategory(Intent.CATEGORY_OPENABLE)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            activity.startActivityForResult(Intent.createChooser(intent, "Select Image"), REQUEST_PICK_IMAGE)
        } catch (e: Exception) {
            pendingPromise = null
            promise.reject("PICKER_ERROR", e.message ?: "Failed to open image picker")
        }
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != REQUEST_CAPTURE_IMAGE && requestCode != REQUEST_CAPTURE_PLAIN && requestCode != REQUEST_PICK_IMAGE) return
        val promise = pendingPromise ?: return
        pendingPromise = null

        if (resultCode != Activity.RESULT_OK) {
            promise.reject("CANCELLED", "Image selection cancelled")
            return
        }

        if (requestCode == REQUEST_PICK_IMAGE) {
            val uri = data?.data
            if (uri == null) {
                promise.reject("FILE_MISSING", "No image selected")
                return
            }
            Thread {
                try {
                    val tempFile = File(reactContext.cacheDir, "pick_${System.currentTimeMillis()}.jpg")
                    reactContext.contentResolver.openInputStream(uri)?.use { input ->
                        tempFile.outputStream().use { output -> input.copyTo(output) }
                    } ?: throw IllegalStateException("Unable to read selected image")
                    val bmp = decodeOrientedScaledBitmap(tempFile.absolutePath, 1000)
                    val baos = ByteArrayOutputStream()
                    bmp.compress(Bitmap.CompressFormat.JPEG, 85, baos)
                    val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
                    bmp.recycle()
                    tempFile.delete()
                    promise.resolve("data:image/jpeg;base64,$b64")
                } catch (e: Exception) {
                    promise.reject("PICK_ERROR", e.message ?: "Failed to load selected image")
                }
            }.start()
            return
        }

        val file = photoFile
        if (file == null || !file.exists()) {
            promise.reject("FILE_MISSING", "Captured photo file not found")
            return
        }

        if (requestCode == REQUEST_CAPTURE_PLAIN) {
            Thread {
                try {
                    val bmp = decodeOrientedScaledBitmap(file.absolutePath, 1000)
                    val baos = ByteArrayOutputStream()
                    bmp.compress(Bitmap.CompressFormat.JPEG, 85, baos)
                    val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
                    bmp.recycle()
                    file.delete()
                    promise.resolve("data:image/jpeg;base64,$b64")
                } catch (e: Exception) {
                    promise.reject("PROCESS_ERROR", e.message ?: "Failed to process captured photo")
                }
            }.start()
            return
        }

        Thread {
            try {
                val rawBitmap = decodeOrientedScaledBitmap(file.absolutePath, 760)
                val stamped = drawGpsOverlay(
                    rawBitmap,
                    overlayHeadline,
                    overlayAddress,
                    overlayLatLng,
                    overlayDateTime
                )
                val baos = ByteArrayOutputStream()
                stamped.compress(Bitmap.CompressFormat.JPEG, 86, baos)
                val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
                if (rawBitmap !== stamped) rawBitmap.recycle()
                stamped.recycle()
                file.delete()
                promise.resolve("data:image/jpeg;base64,$b64")
            } catch (e: Exception) {
                promise.reject("PROCESS_ERROR", e.message ?: "Failed to stamp GPS proof")
            }
        }.start()
    }

    override fun onNewIntent(intent: Intent) {}

    private fun decodeOrientedScaledBitmap(path: String, maxWidth: Int): Bitmap {
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, opts)
        var sampleSize = 1
        while (opts.outWidth / sampleSize > maxWidth * 2) {
            sampleSize *= 2
        }
        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        var bmp = BitmapFactory.decodeFile(path, decodeOpts)
            ?: throw IllegalStateException("Could not decode captured photo")

        val exif = ExifInterface(path)
        val orientation = exif.getAttributeInt(
            ExifInterface.TAG_ORIENTATION,
            ExifInterface.ORIENTATION_NORMAL
        )
        val matrix = Matrix()
        when (orientation) {
            ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
            ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
            ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
        }
        if (!matrix.isIdentity) {
            val rotated = Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, matrix, true)
            bmp.recycle()
            bmp = rotated
        }

        if (bmp.width > maxWidth) {
            val ratio = maxWidth.toFloat() / bmp.width.toFloat()
            val targetH = max(1, (bmp.height * ratio).roundToInt())
            val scaled = Bitmap.createScaledBitmap(bmp, maxWidth, targetH, true)
            bmp.recycle()
            bmp = scaled
        }
        return bmp
    }

    private fun wrapText(text: String, paint: Paint, maxWidth: Float): List<String> {
        val words = text.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        val lines = mutableListOf<String>()
        var current = ""
        for (w in words) {
            val test = if (current.isEmpty()) w else "$current $w"
            if (paint.measureText(test) > maxWidth && current.isNotEmpty()) {
                lines.add(current)
                current = w
            } else {
                current = test
            }
        }
        if (current.isNotEmpty()) lines.add(current)
        return lines
    }

    private fun drawGpsOverlay(
        src: Bitmap,
        headline: String,
        address: String,
        latLng: String,
        dateTime: String
    ): Bitmap {
        val out = src.copy(Bitmap.Config.ARGB_8888, true)
        val canvas = Canvas(out)
        val w = out.width.toFloat()
        val h = out.height.toFloat()
        val pad = w * 0.025f
        val cardH = max(150f, w * 0.22f)
        val cardRect = RectF(pad, h - cardH - pad, w - pad, h - pad)

        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(205, 15, 23, 42)
        }
        canvas.drawRoundRect(cardRect, 14f, 14f, bgPaint)

        // Badge pill on top-right
        val pillW = 165f
        val pillH = 24f
        val pillRect = RectF(cardRect.right - pillW, cardRect.top - pillH - 4f, cardRect.right, cardRect.top - 4f)
        canvas.drawRoundRect(pillRect, 8f, 8f, bgPaint)
        val pillTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 12f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        canvas.drawText("📍 FIC GPS Camera", pillRect.left + 12f, pillRect.bottom - 7f, pillTextPaint)

        // Mini map thumbnail on left
        val mapSize = cardH - 24f
        val mapRect = RectF(cardRect.left + 10f, cardRect.top + 12f, cardRect.left + 10f + mapSize, cardRect.top + 12f + mapSize)
        val mapBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(209, 250, 229) }
        canvas.drawRoundRect(mapRect, 10f, 10f, mapBgPaint)

        val roadPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(254, 243, 199)
            strokeWidth = 5f
        }
        canvas.drawLine(mapRect.left, mapRect.top + mapSize * 0.35f, mapRect.right, mapRect.top + mapSize * 0.68f, roadPaint)
        canvas.drawLine(mapRect.left + mapSize * 0.42f, mapRect.top, mapRect.left + mapSize * 0.56f, mapRect.bottom, roadPaint)

        val pinPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(220, 38, 38) }
        canvas.drawCircle(mapRect.centerX(), mapRect.centerY() - 6f, 11f, pinPaint)
        val pinDot = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
        canvas.drawCircle(mapRect.centerX(), mapRect.centerY() - 6f, 4f, pinDot)

        val mapLblBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(190, 15, 23, 42) }
        canvas.drawRect(mapRect.left + 4f, mapRect.bottom - 22f, mapRect.right - 4f, mapRect.bottom - 4f, mapLblBg)
        val mapLblText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 11f
            typeface = Typeface.DEFAULT_BOLD
        }
        canvas.drawText("GPS Map", mapRect.left + 18f, mapRect.bottom - 9f, mapLblText)

        // Text on right
        val textX = mapRect.right + 14f
        val maxTextW = cardRect.right - textX - 12f
        var y = cardRect.top + 28f

        val headPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = max(17f, w * 0.028f)
            typeface = Typeface.DEFAULT_BOLD
        }
        canvas.drawText(headline.ifEmpty { "GPS Location Verified" }, textX, y, headPaint)
        y += max(20f, w * 0.03f)

        val addrPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(226, 232, 240)
            textSize = max(12f, w * 0.02f)
        }
        val lines = wrapText(address, addrPaint, maxTextW).take(2)
        for (line in lines) {
            canvas.drawText(line, textX, y, addrPaint)
            y += max(16f, w * 0.025f)
        }

        val coordPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = max(12f, w * 0.021f)
            typeface = Typeface.DEFAULT_BOLD
        }
        canvas.drawText(latLng, textX, y + 3f, coordPaint)
        y += max(18f, w * 0.027f)

        val dtPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(203, 213, 225)
            textSize = max(11f, w * 0.019f)
        }
        canvas.drawText(dateTime, textX, y + 3f, dtPaint)
        y += max(16f, w * 0.024f)

        val notePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(148, 163, 184)
            textSize = max(11f, w * 0.018f)
        }
        canvas.drawText("Note : Captured by FIC Attendance GPS Camera", textX, y + 3f, notePaint)

        return out
    }
}
