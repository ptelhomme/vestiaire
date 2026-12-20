package fr.hotel.vestiaire;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridgePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        openRoute(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openRoute(intent);
    }

    // Un raccourci du widget ouvre directement un module (#/dotations/nouvelle, #/stock…)
    private void openRoute(Intent intent) {
        if (intent == null) return;
        String route = intent.getStringExtra(VestiaireWidget.EXTRA_ROUTE);
        if (route == null || !route.matches("[a-z/]+")) return;
        intent.removeExtra(VestiaireWidget.EXTRA_ROUTE);
        if (getBridge() == null) return;
        getBridge().getWebView().postDelayed(() ->
            getBridge().getWebView().evaluateJavascript("location.hash='#/" + route + "'", null), 400);
    }
}
