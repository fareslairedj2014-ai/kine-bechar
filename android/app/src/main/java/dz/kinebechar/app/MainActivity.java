package dz.kinebechar.app;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Window;
import android.webkit.JavascriptInterface;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // The web app tells us its own colours so the system bars (status bar on top, back/home/recents
        // at the bottom) blend with the app instead of showing the phone's default grey.
        getBridge().getWebView().addJavascriptInterface(new Bars(), "KineNative");
    }

    /** Paints the area behind the system bars: app background on top, tab-bar colour at the bottom. */
    private static class TwoTone extends Drawable {

        private final Paint top = new Paint();
        private final Paint bottom = new Paint();

        TwoTone(int t, int b) {
            top.setColor(t);
            bottom.setColor(b);
        }

        @Override
        public void draw(Canvas c) {
            Rect r = getBounds();
            int mid = r.top + r.height() / 2;
            c.drawRect(r.left, r.top, r.right, mid, top);
            c.drawRect(r.left, mid, r.right, r.bottom, bottom);
        }

        @Override
        public void setAlpha(int a) {}

        @Override
        public void setColorFilter(ColorFilter f) {}

        @Override
        public int getOpacity() {
            return PixelFormat.OPAQUE;
        }
    }

    /** Number of this native build. Raise it (and APK_BUILD in web/app.js) whenever the native part changes,
     *  so the app can tell people on an older APK to install the new one. */
    private static final int BUILD = 2;

    private class Bars {

        @JavascriptInterface
        public int getBuild() {
            return BUILD;
        }

        @JavascriptInterface
        public void setBars(String topHex, String bottomHex) {
            final int t, b;
            try {
                t = Color.parseColor(topHex);
                b = Color.parseColor(bottomHex);
            } catch (Exception e) {
                return;
            }
            runOnUiThread(() -> {
                try {
                    Window w = getWindow();
                    w.setStatusBarColor(t);
                    w.setNavigationBarColor(b);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        w.setNavigationBarContrastEnforced(false);
                        w.setStatusBarContrastEnforced(false);
                    }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) w.setNavigationBarDividerColor(b);
                    w.getDecorView().setBackground(new TwoTone(t, b));
                    WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
                    c.setAppearanceLightStatusBars(isLight(t));
                    c.setAppearanceLightNavigationBars(isLight(b));
                } catch (Exception ignored) {}
            });
        }
    }

    private static boolean isLight(int c) {
        return (0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c)) > 150;
    }
}
