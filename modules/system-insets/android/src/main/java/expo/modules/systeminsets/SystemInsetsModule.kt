package expo.modules.systeminsets

import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Durum çubuğu ve gezinme çubuğu boşlukları (dp). react-native-safe-area-context yerine:
 * o paketin C++ kodu Windows'ta 260 karakter yol sınırına takılıyor.
 */
class SystemInsetsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SystemInsets")

    Function("getInsets") {
      val activity = appContext.currentActivity
      val view = activity?.window?.decorView
      val insets = view?.let { ViewCompat.getRootWindowInsets(it) }
        ?.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      val density = activity?.resources?.displayMetrics?.density ?: 1f
      mapOf(
        "top" to ((insets?.top ?: 0) / density).toDouble(),
        "bottom" to ((insets?.bottom ?: 0) / density).toDouble(),
      )
    }
  }
}
