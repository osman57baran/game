package com.apexada.game;
import android.app.Activity;import android.graphics.Color;import android.os.Bundle;import android.view.View;import android.view.WindowManager;
import android.webkit.*;import java.io.*;import java.util.*;
/** Oyunu uygulama içindeki dosyalardan açan tam ekran kabuk; internet izni yok. */
public class MainActivity extends Activity{
  private static final String HOST="apexada.localhost";private WebView w;
  @Override protected void onCreate(Bundle b){super.onCreate(b);getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    w=new WebView(this);w.setBackgroundColor(Color.BLACK);WebSettings s=w.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setMediaPlaybackRequiresUserGesture(false);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setTextZoom(100);
    w.setOverScrollMode(View.OVER_SCROLL_NEVER);w.setHapticFeedbackEnabled(false);w.setOnLongClickListener(v->true);
    w.setWebViewClient(new Client());
    setContentView(w);w.loadUrl("https://"+HOST+"/index.html?app");hide();}
  private static String mime(String p){if(p.endsWith(".html"))return"text/html";if(p.endsWith(".js"))return"text/javascript";if(p.endsWith(".css"))return"text/css";if(p.endsWith(".json"))return"application/json";if(p.endsWith(".jpg"))return"image/jpeg";if(p.endsWith(".webp"))return"image/webp";if(p.endsWith(".woff2"))return"font/woff2";return"application/octet-stream";}
  private void hide(){w.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);}
  @Override public void onWindowFocusChanged(boolean f){super.onWindowFocusChanged(f);if(f)hide();}
  @Override protected void onPause(){super.onPause();w.onPause();}@Override protected void onResume(){super.onResume();w.onResume();hide();}
  @Override protected void onDestroy(){w.destroy();super.onDestroy();}
  // geri tuşu: sürüşte duraklatır, menüde çıkar
  @Override public void onBackPressed(){w.evaluateJavascript("(()=>{if(!window.G||G.state==='menu')return 1;dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));return 0})()",r->{if("1".equals(r))finish();});}
  private class Client extends WebViewClient{
      @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){if(!HOST.equals(r.getUrl().getHost()))return null;String p=r.getUrl().getPath();if(p==null||p.equals("/"))p="/index.html";
        try{return new WebResourceResponse(mime(p),p.endsWith(".js")||p.endsWith(".html")||p.endsWith(".css")||p.endsWith(".json")?"utf-8":null,getAssets().open("www"+p));}catch(IOException e){return new WebResourceResponse("text/plain","utf-8",404,"Not Found",new HashMap<>(),new ByteArrayInputStream(new byte[0]));}}
      @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !HOST.equals(r.getUrl().getHost());}
      @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){recreate();return true;}}
}
