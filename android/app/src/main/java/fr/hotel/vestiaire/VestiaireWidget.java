package fr.hotel.vestiaire;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class VestiaireWidget extends AppWidgetProvider {
    static final String PREFS = "vestiaire_widget";
    static final String EXTRA_ROUTE = "vestiaire_route";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) render(ctx, mgr, id);
    }

    static void render(Context ctx, AppWidgetManager mgr, int id) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_vestiaire);
        long at = p.getLong("updatedAt", 0);
        v.setTextViewText(R.id.w_hotel, p.getString("hotel", "Vestiaire"));
        v.setTextViewText(R.id.w_encours, String.valueOf(p.getInt("enCours", 0)));
        v.setTextViewText(R.id.w_sanscode, String.valueOf(p.getInt("sansCode", 0)));
        v.setTextViewText(R.id.w_alertes, String.valueOf(p.getInt("alertes", 0)));
        v.setTextViewText(R.id.w_maj, at == 0 ? "Ouvrez l'application pour charger les chiffres"
            : "Mis à jour " + new SimpleDateFormat("dd/MM HH:mm", Locale.FRANCE).format(new Date(at)));
        v.setOnClickPendingIntent(R.id.w_root, open(ctx, "accueil", 0));
        v.setOnClickPendingIntent(R.id.w_box_encours, open(ctx, "dotations", 1));
        v.setOnClickPendingIntent(R.id.w_box_sanscode, open(ctx, "collaborateurs/sans-code", 2));
        v.setOnClickPendingIntent(R.id.w_box_alertes, open(ctx, "stock/alertes", 3));
        v.setOnClickPendingIntent(R.id.w_btn_dotation, open(ctx, "dotations/nouvelle", 4));
        v.setOnClickPendingIntent(R.id.w_btn_restitution, open(ctx, "restitutions/nouvelle", 5));
        mgr.updateAppWidget(id, v);
    }

    private static PendingIntent open(Context ctx, String route, int code) {
        Intent i = new Intent(ctx, MainActivity.class)
            .putExtra(EXTRA_ROUTE, route)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
