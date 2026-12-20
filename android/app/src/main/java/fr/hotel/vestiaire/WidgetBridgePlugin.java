package fr.hotel.vestiaire;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Reçoit le résumé calculé par l'application et rafraîchit le widget d'écran d'accueil
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        Context ctx = getContext();
        ctx.getSharedPreferences(VestiaireWidget.PREFS, Context.MODE_PRIVATE).edit()
            .putString("hotel", call.getString("hotel", "Vestiaire"))
            .putInt("enCours", call.getInt("enCours", 0))
            .putInt("sansCode", call.getInt("sansCode", 0))
            .putInt("alertes", call.getInt("alertes", 0))
            .putInt("actifs", call.getInt("actifs", 0))
            .putLong("updatedAt", System.currentTimeMillis())
            .apply();
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, VestiaireWidget.class));
        for (int id : ids) VestiaireWidget.render(ctx, mgr, id);
        call.resolve(new JSObject());
    }
}
