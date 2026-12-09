package com.aliothmoon.maafw.ui.diagnostics

import android.app.Activity
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.TextView
import android.widget.FrameLayout
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.aliothmoon.maafw.R
import kotlin.math.roundToInt

class DiagnosticTargetActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, window.decorView).apply {
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            hide(WindowInsetsCompat.Type.systemBars())
        }

        val viewport = FrameLayout(this).apply {
            setBackgroundColor(ContextCompat.getColor(context, R.color.petit_diagnostic_background))
        }
        val target = ImageButton(this).apply {
            setBackgroundColor(android.graphics.Color.TRANSPARENT)
            setPadding(0, 0, 0, 0)
            scaleType = ImageView.ScaleType.FIT_CENTER
        }
        val status = TextView(this).apply {
            gravity = Gravity.CENTER
            setText(R.string.petit_target_ready)
            textSize = 18f
        }
        val ready = loadMarker(R.drawable.petit_target)
        val confirmed = loadMarker(R.drawable.petit_touched)
        target.setImageBitmap(ready)
        target.contentDescription = getString(R.string.petit_target_ready)
        target.setOnClickListener {
            target.setImageBitmap(confirmed)
            target.contentDescription = getString(R.string.petit_target_touched)
            status.setText(R.string.petit_target_touched)
        }

        viewport.addView(target, FrameLayout.LayoutParams(1, 1, Gravity.CENTER))
        viewport.addView(status, FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM,
        ))
        viewport.addOnLayoutChangeListener { _, left, top, right, bottom, _, _, _, _ ->
            val shortSide = minOf(right - left, bottom - top)
            // Keep the marker at its resource size in the controller's 720p coordinates.
            val markerSize = (shortSide * ready.width / 720f).roundToInt().coerceAtLeast(1)
            if (target.layoutParams.width != markerSize) {
                target.layoutParams = FrameLayout.LayoutParams(markerSize, markerSize, Gravity.CENTER)
            }
            status.translationY = -shortSide * 0.12f
        }
        setContentView(viewport)
    }

    private fun loadMarker(resourceId: Int): Bitmap =
        BitmapFactory.decodeResource(resources, resourceId, BitmapFactory.Options().apply {
            inScaled = false
        })
}
