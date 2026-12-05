package expo.modules.yamaknative

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.AudioManager
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** بيانات نافذة الطلب فوق التطبيقات (النصوص جاهزة من JS بلغة الكابتن) */
class OfferOverlay : Record {
  @Field val rideId: String = ""
  @Field val title: String = ""
  @Field val fare: String = ""
  @Field val line2: String = ""
  @Field val line3: String = ""
  @Field val accept: String = ""
  @Field val decline: String = ""
  @Field val seconds: Int = 20
}

/** إشعار متابعة الرحلة للزبون: شريط تقدّم حقيقي + عداد تنازلي لوقت الوصول (مثل طلبات) */
class TripProgress : Record {
  @Field val title: String = ""
  @Field val text: String = ""
  /** 0..100، أو -1 = شريط متحرك (ندوّر كابتن) */
  @Field val progress: Int = 0
  /** وقت الوصول (ms) للعداد التنازلي، 0 = بدون عداد */
  @Field val endsAt: Double = 0.0
  /** رابط يفتح صفحة الرحلة */
  @Field val url: String = ""
  @Field val channelId: String = "trip"
}

/**
 * أدوات يمك كابتن الأصلية (أندرويد):
 *  - صلاحيات: الظهور فوق التطبيقات، إشعار ملء الشاشة، إيقاف توفير البطارية
 *  - فقاعة يمك العائمة (تبين إنه متصل، والضغط عليها يفتح التطبيق)
 *  - نافذة الطلب فوق كل التطبيقات (قبول/رفض) — والشاشة مقفولة: إشعار ملء الشاشة
 *  - ويدجت الشاشة الرئيسية: متصل لو لا + أرباح اليوم
 */
private const val TRIP_NOTIF_ID = 7101

class YamakNativeModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var bubble: View? = null
  private var offerView: View? = null
  private var offerRideId: String? = null
  private var tick: Runnable? = null

  private val ctx: Context
    get() = requireNotNull(appContext.reactContext?.applicationContext) { "React context is not ready" }

  private val wm: WindowManager
    get() = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager

  override fun definition() = ModuleDefinition {
    Name("YamakNative")
    Events("onOfferAction", "onBubbleTap")

    // ───── الصلاحيات ─────
    Function("canDrawOverlays") { canOverlay() }
    Function("openOverlaySettings") {
      openSettings(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + ctx.packageName)))
    }
    Function("canUseFullScreenIntent") { canFullScreen() }
    Function("openFullScreenIntentSettings") {
      if (Build.VERSION.SDK_INT >= 34) {
        openSettings(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + ctx.packageName)))
      } else {
        openAppDetails()
      }
    }
    Function("isIgnoringBatteryOptimizations") {
      val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
      pm.isIgnoringBatteryOptimizations(ctx.packageName)
    }
    Function("openBatterySettings") {
      openSettings(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
    }
    // البطارية بنافذة «سماح / رفض» من النظام (تطبيق الكابتن عنده REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).
    // إذا التلفون ما يدعم النافذة: تنفتح قائمة توفير البطارية مثل قبل. يرجع true إذا النافذة انفتحت
    Function("requestBatteryExemption") {
      val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
      if (pm.isIgnoringBatteryOptimizations(ctx.packageName)) {
        true
      } else {
        val i = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + ctx.packageName))
        try {
          val act = appContext.currentActivity
          if (act != null) {
            act.startActivity(i)
          } else {
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            ctx.startActivity(i)
          }
          true
        } catch (e: Exception) {
          openSettings(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
          false
        }
      }
    }
    Function("openAppSettings") { openAppDetails() }

    // ───── الفقاعة ─────
    Function("showBubble") { label: String ->
      main.post { showBubbleView(label) }
    }
    Function("hideBubble") {
      main.post { removeBubble() }
    }

    // ───── نافذة الطلب ─────
    Function("showOffer") { o: OfferOverlay ->
      main.post { showOfferView(o) }
    }
    Function("hideOffer") { rideId: String ->
      main.post { if (rideId.isEmpty() || rideId == offerRideId) removeOffer() }
    }
    Function("bringToFront") {
      launchApp()
    }

    // ───── الويدجت ─────
    Function("setWidgetEnabled") { enabled: Boolean ->
      val state = if (enabled) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
      ctx.packageManager.setComponentEnabledSetting(ComponentName(ctx, YamakWidget::class.java), state, PackageManager.DONT_KILL_APP)
    }
    Function("updateWidget") { online: Boolean, title: String, line: String ->
      YamakWidget.save(ctx, online, title, line)
    }

    // ───── متابعة الرحلة (الزبون) ─────
    Function("showTripProgress") { p: TripProgress -> showTripProgress(p) }
    Function("clearTripProgress") {
      try {
        (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(TRIP_NOTIF_ID)
      } catch (_: Exception) {
      }
    }

    // ───── الوضع الصامت: 0 صامت، 1 هزاز، 2 عادي (أصوات التحفيز تحترمه) ─────
    Function("ringerMode") {
      try {
        (ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager).ringerMode
      } catch (_: Exception) {
        AudioManager.RINGER_MODE_NORMAL
      }
    }

    OnDestroy {
      main.post {
        removeBubble()
        removeOffer()
      }
    }
  }

  // ───────── مساعدات ─────────

  private fun showTripProgress(p: TripProgress) {
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(p.channelId) == null) {
      nm.createNotificationChannel(NotificationChannel(p.channelId, "Trip", NotificationManager.IMPORTANCE_LOW))
    }
    val b =
      if (Build.VERSION.SDK_INT >= 26) {
        Notification.Builder(ctx, p.channelId)
      } else {
        @Suppress("DEPRECATION")
        Notification.Builder(ctx)
      }
    val iconRes = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName)
    val icon = if (iconRes != 0) iconRes else ctx.applicationInfo.icon
    val open =
      if (p.url.isNotEmpty()) {
        Intent(Intent.ACTION_VIEW, Uri.parse(p.url)).setPackage(ctx.packageName)
      } else {
        launchIntent()
      }
    open?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    if (open != null) {
      val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0)
      b.setContentIntent(PendingIntent.getActivity(ctx, TRIP_NOTIF_ID, open, flags))
    }
    b.setSmallIcon(icon)
      .setContentTitle(p.title)
      .setContentText(p.text)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(false)
      .setColor(Color.parseColor("#6323AF"))
      .setCategory(Notification.CATEGORY_PROGRESS)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
    if (p.progress < 0) {
      b.setProgress(0, 0, true)
    } else {
      b.setProgress(100, p.progress.coerceIn(0, 100), false)
    }
    val ends = p.endsAt.toLong()
    if (ends > System.currentTimeMillis() && Build.VERSION.SDK_INT >= 24) {
      b.setWhen(ends).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
    }
    // أندرويد 16: يطلع كـ «تحديث مباشر» بشريط الحالة إذا النظام سمح
    if (Build.VERSION.SDK_INT >= 36) {
      try {
        Notification.Builder::class.java.getMethod("setRequestPromotedOngoing", Boolean::class.javaPrimitiveType).invoke(b, true)
      } catch (_: Exception) {
      }
    }
    try {
      nm.notify(TRIP_NOTIF_ID, b.build())
    } catch (_: Exception) {
    }
  }

  private fun canOverlay(): Boolean = Settings.canDrawOverlays(ctx)

  private fun canFullScreen(): Boolean {
    if (Build.VERSION.SDK_INT < 34) return true
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    return nm.canUseFullScreenIntent()
  }

  private fun openSettings(i: Intent) {
    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      ctx.startActivity(i)
    } catch (e: Exception) {
      openAppDetails()
    }
  }

  private fun openAppDetails() {
    val i = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName))
    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      ctx.startActivity(i)
    } catch (_: Exception) {
    }
  }

  private fun launchIntent(): Intent? {
    val i = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return null
    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return i
  }

  private fun launchApp() {
    val i = launchIntent() ?: return
    try {
      ctx.startActivity(i)
    } catch (_: Exception) {
    }
  }

  private fun dp(v: Int): Int = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), ctx.resources.displayMetrics).toInt()

  private fun overlayType(): Int =
    if (Build.VERSION.SDK_INT >= 26) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }

  private fun rounded(color: Int, radiusDp: Int): GradientDrawable {
    val d = GradientDrawable()
    d.setColor(color)
    d.cornerRadius = dp(radiusDp).toFloat()
    return d
  }

  // ───── الفقاعة العائمة ─────

  private fun showBubbleView(label: String) {
    if (!canOverlay()) return
    val existing = bubble
    if (existing is TextView) {
      existing.text = label
      return
    }
    val size = dp(58)
    val v = TextView(ctx)
    v.text = label
    v.setTextColor(Color.WHITE)
    v.setTypeface(Typeface.DEFAULT_BOLD)
    v.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
    v.gravity = Gravity.CENTER
    val bg = GradientDrawable()
    bg.shape = GradientDrawable.OVAL
    bg.setColor(BRAND)
    bg.setStroke(dp(3), Color.WHITE)
    v.background = bg
    v.elevation = dp(6).toFloat()

    val lp = WindowManager.LayoutParams(
      size,
      size,
      overlayType(),
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
      PixelFormat.TRANSLUCENT,
    )
    lp.gravity = Gravity.TOP or Gravity.START
    lp.x = dp(8)
    lp.y = dp(160)

    var downX = 0f
    var downY = 0f
    var startX = 0
    var startY = 0
    var moved = false
    v.setOnTouchListener { view, e ->
      when (e.action) {
        MotionEvent.ACTION_DOWN -> {
          downX = e.rawX
          downY = e.rawY
          startX = lp.x
          startY = lp.y
          moved = false
          true
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = (e.rawX - downX).toInt()
          val dy = (e.rawY - downY).toInt()
          if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) moved = true
          if (moved) {
            lp.x = startX + dx
            lp.y = startY + dy
            try {
              wm.updateViewLayout(view, lp)
            } catch (_: Exception) {
            }
          }
          true
        }
        MotionEvent.ACTION_UP -> {
          if (!moved) {
            view.performClick()
            sendEvent("onBubbleTap", mapOf("at" to System.currentTimeMillis()))
            launchApp()
          }
          true
        }
        else -> false
      }
    }
    try {
      wm.addView(v, lp)
      bubble = v
    } catch (_: Exception) {
      bubble = null
    }
  }

  private fun removeBubble() {
    val v = bubble ?: return
    bubble = null
    try {
      wm.removeView(v)
    } catch (_: Exception) {
    }
  }

  // ───── نافذة الطلب فوق التطبيقات ─────

  private fun showOfferView(o: OfferOverlay) {
    removeOffer()
    offerRideId = o.rideId
    val km = ctx.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    // الشاشة مقفولة: نافذة فوق التطبيقات ما تطلع فوق القفل → إشعار ملء الشاشة يفتح التطبيق
    if (km.isKeyguardLocked || !canOverlay()) {
      postFullScreen(o)
      if (!canOverlay()) return
    }

    val card = LinearLayout(ctx)
    card.orientation = LinearLayout.VERTICAL
    card.setPadding(dp(18), dp(16), dp(18), dp(14))
    card.background = rounded(Color.WHITE, 22)
    card.elevation = dp(12).toFloat()

    val head = LinearLayout(ctx)
    head.orientation = LinearLayout.HORIZONTAL
    head.gravity = Gravity.CENTER_VERTICAL
    val title = TextView(ctx)
    title.text = o.title
    title.setTextColor(BRAND_DARK)
    title.setTypeface(Typeface.DEFAULT_BOLD)
    title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
    head.addView(title, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    val timer = TextView(ctx)
    timer.setTextColor(Color.WHITE)
    timer.setTypeface(Typeface.DEFAULT_BOLD)
    timer.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
    timer.setPadding(dp(10), dp(4), dp(10), dp(4))
    timer.background = rounded(BRAND, 14)
    head.addView(timer)
    card.addView(head)

    val fare = TextView(ctx)
    fare.text = o.fare
    fare.setTextColor(BRAND_DARK)
    fare.setTypeface(Typeface.DEFAULT_BOLD)
    fare.setTextSize(TypedValue.COMPLEX_UNIT_SP, 30f)
    fare.setPadding(0, dp(6), 0, dp(2))
    card.addView(fare)

    for (line in listOf(o.line2, o.line3)) {
      if (line.isEmpty()) continue
      val tv = TextView(ctx)
      tv.text = line
      tv.setTextColor(TEXT_SOFT)
      tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      tv.setPadding(0, dp(2), 0, dp(2))
      card.addView(tv)
    }

    val row = LinearLayout(ctx)
    row.orientation = LinearLayout.HORIZONTAL
    row.setPadding(0, dp(12), 0, 0)
    val decline = button(o.decline, Color.rgb(240, 240, 244), TEXT_SOFT)
    val accept = button(o.accept, ACCEPT, Color.WHITE)
    val dl = LinearLayout.LayoutParams(0, dp(52), 1f)
    dl.marginEnd = dp(10)
    row.addView(decline, dl)
    row.addView(accept, LinearLayout.LayoutParams(0, dp(52), 2f))
    card.addView(row)

    val rideId = o.rideId
    decline.setOnClickListener {
      sendEvent("onOfferAction", mapOf("action" to "decline", "rideId" to rideId))
      removeOffer()
    }
    accept.setOnClickListener {
      sendEvent("onOfferAction", mapOf("action" to "accept", "rideId" to rideId))
      removeOffer()
      launchApp()
    }

    val lp = WindowManager.LayoutParams(
      ViewGroup.LayoutParams.MATCH_PARENT,
      ViewGroup.LayoutParams.WRAP_CONTENT,
      overlayType(),
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT,
    )
    lp.gravity = Gravity.TOP
    lp.y = dp(36)
    lp.horizontalMargin = 0.03f

    try {
      wm.addView(card, lp)
      offerView = card
    } catch (_: Exception) {
      offerView = null
      return
    }

    var left = if (o.seconds > 0) o.seconds else 20
    val r = object : Runnable {
      override fun run() {
        if (offerView !== card) return
        timer.text = left.toString()
        if (left <= 0) {
          removeOffer()
          return
        }
        left -= 1
        main.postDelayed(this, 1000)
      }
    }
    tick = r
    main.post(r)
  }

  private fun button(label: String, bg: Int, fg: Int): TextView {
    val b = TextView(ctx)
    b.text = label
    b.gravity = Gravity.CENTER
    b.setTextColor(fg)
    b.setTypeface(Typeface.DEFAULT_BOLD)
    b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
    b.background = rounded(bg, 16)
    b.isClickable = true
    return b
  }

  private fun removeOffer() {
    tick?.let { main.removeCallbacks(it) }
    tick = null
    offerRideId = null
    val v = offerView
    offerView = null
    if (v != null) {
      try {
        wm.removeView(v)
      } catch (_: Exception) {
      }
    }
    try {
      (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(FULLSCREEN_ID)
    } catch (_: Exception) {
    }
  }

  /** إشعار ملء الشاشة: الشاشة مقفولة أو ما عنده صلاحية الظهور فوق التطبيقات */
  private fun postFullScreen(o: OfferOverlay) {
    if (!canFullScreen()) return
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(FULLSCREEN_CHANNEL) == null) {
      val ch = NotificationChannel(FULLSCREEN_CHANNEL, o.title, NotificationManager.IMPORTANCE_HIGH)
      // الصوت يجي من إشعار الطلب نفسه (قناة offers)، فهنا بدون صوت حتى ما يتكرر
      ch.setSound(null, null)
      ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      nm.createNotificationChannel(ch)
    }
    val launch = launchIntent() ?: return
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0)
    val pi = PendingIntent.getActivity(ctx, 7801, launch, flags)
    val builder =
      if (Build.VERSION.SDK_INT >= 26) {
        Notification.Builder(ctx, FULLSCREEN_CHANNEL)
      } else {
        @Suppress("DEPRECATION")
        Notification.Builder(ctx).setPriority(Notification.PRIORITY_MAX)
      }
    val icon = ctx.applicationInfo.icon
    val n = builder
      .setSmallIcon(icon)
      .setContentTitle(o.title)
      .setContentText(o.fare + "  " + o.line2)
      .setCategory(Notification.CATEGORY_CALL)
      .setAutoCancel(true)
      .setContentIntent(pi)
      .setFullScreenIntent(pi, true)
      .setTimeoutAfterCompat((if (o.seconds > 0) o.seconds else 20) * 1000L)
      .build()
    try {
      nm.notify(FULLSCREEN_ID, n)
    } catch (_: Exception) {
    }
  }

  private fun Notification.Builder.setTimeoutAfterCompat(ms: Long): Notification.Builder =
    if (Build.VERSION.SDK_INT >= 26) setTimeoutAfter(ms) else this

  companion object {
    val BRAND: Int = Color.rgb(99, 35, 175)
    val BRAND_DARK: Int = Color.rgb(75, 10, 140)
    val TEXT_SOFT: Int = Color.rgb(74, 65, 96)
    val ACCEPT: Int = Color.rgb(18, 161, 80)
    const val FULLSCREEN_CHANNEL = "offer_fullscreen"
    const val FULLSCREEN_ID = 7801
  }
}
