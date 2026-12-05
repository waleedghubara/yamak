package expo.modules.yamaknative

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.widget.RemoteViews

/**
 * ويدجت يمك كابتن: متصل لو لا + أرباح اليوم. التطبيق يحدّثه (updateWidget) والضغط عليه يفتح التطبيق.
 * مطفّي بالمانيفست ويتشغل من تطبيق الكابتن بس (setWidgetEnabled) حتى ما يطلع بتطبيق الزبون.
 */
class YamakWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) manager.updateAppWidget(id, views(context))
  }

  companion object {
    private const val PREFS = "yamak_widget"

    fun save(context: Context, online: Boolean, title: String, line: String) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .edit()
        .putBoolean("online", online)
        .putString("title", title)
        .putString("line", line)
        .apply()
      refresh(context)
    }

    fun refresh(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, YamakWidget::class.java))
      if (ids.isEmpty()) return
      val v = views(context)
      for (id in ids) manager.updateAppWidget(id, v)
    }

    private fun views(context: Context): RemoteViews {
      val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val online = p.getBoolean("online", false)
      val v = RemoteViews(context.packageName, R.layout.yamak_widget)
      v.setTextViewText(R.id.yamak_widget_title, p.getString("title", "") ?: "")
      v.setTextViewText(R.id.yamak_widget_line, p.getString("line", "") ?: "")
      v.setInt(R.id.yamak_widget_dot, "setBackgroundColor", if (online) Color.rgb(31, 168, 85) else Color.rgb(160, 160, 170))
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      if (launch != null) {
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0)
        v.setOnClickPendingIntent(R.id.yamak_widget_root, PendingIntent.getActivity(context, 7802, launch, flags))
      }
      return v
    }
  }
}
