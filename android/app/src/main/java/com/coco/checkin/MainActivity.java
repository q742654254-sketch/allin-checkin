package com.coco.checkin;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.Calendar;
import java.util.HashSet;
import java.util.Set;

/**
 * 全能打卡助手 · Android 壳
 * 负责：WebView 容器、JS 桥（保存文件 / 分享 / 本地提醒 / 震动）、文件选择、返回键
 */
public class MainActivity extends Activity {

    private static final int REQ_FILE = 1001;
    private static final String PREFS = "checkin_prefs";
    private static final String KEY_IDS = "reminder_ids";

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#5B8DEF"));
        w.setNavigationBarColor(Color.parseColor("#FFFFFF"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#F4F6FB"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadsImagesAutomatically(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                        return true;
                    } catch (Exception ignored) { }
                }
                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    startActivityForResult(intent, REQ_FILE);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        webView.addJavascriptInterface(new Bridge(), "AndroidBridge");
        webView.loadUrl("file:///android_asset/www/index.html");

        // 通知权限（Android 13+）
        if (Build.VERSION.SDK_INT >= 33) {
            try {
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 2001);
            } catch (Exception ignored) { }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
                filePathCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        if (webView == null) { super.onBackPressed(); return; }
        webView.evaluateJavascript(
                "(function(){try{if(window.App&&App.back){App.back();return 'ok';}return 'exit';}catch(e){return 'exit';}})()",
                value -> {
                    if (value != null && value.contains("exit")) finish();
                });
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidBridge");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    /* ====================== JS 桥 ====================== */
    private class Bridge {

        @JavascriptInterface
        public void toast(final String msg) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show());
        }

        @JavascriptInterface
        public void vibrate() {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null) return;
                if (Build.VERSION.SDK_INT >= 26) {
                    v.vibrate(VibrationEffect.createOneShot(40, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(40);
                }
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> finish());
        }

        /** 保存文本文件到「下载/全能打卡助手」 */
        @JavascriptInterface
        public String saveText(String name, String content) {
            try {
                return saveToDownloads(name, "text/plain", content.getBytes("UTF-8"));
            } catch (Exception e) {
                return "";
            }
        }

        /** 保存图片（dataUrl）到「下载/全能打卡助手」 */
        @JavascriptInterface
        public String saveImage(String name, String dataUrl) {
            try {
                byte[] bytes = decodeDataUrl(dataUrl);
                if (bytes == null) return "";
                return saveToDownloads(name, "image/png", bytes);
            } catch (Exception e) {
                return "";
            }
        }

        /** 分享图片（写入相册后调起系统分享） */
        @JavascriptInterface
        public void shareImage(final String dataUrl) {
            try {
                final byte[] bytes = decodeDataUrl(dataUrl);
                if (bytes == null) return;
                if (Build.VERSION.SDK_INT < 29) {
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "请先保存图片再分享", Toast.LENGTH_SHORT).show());
                    return;
                }
                ContentValues cv = new ContentValues();
                String name = "checkin-poster-" + System.currentTimeMillis() + ".png";
                cv.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                cv.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                cv.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/全能打卡助手");
                final Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                if (uri == null) return;
                OutputStream os = getContentResolver().openOutputStream(uri);
                if (os != null) { os.write(bytes); os.close(); }
                runOnUiThread(() -> {
                    try {
                        Intent send = new Intent(Intent.ACTION_SEND);
                        send.setType("image/png");
                        send.putExtra(Intent.EXTRA_STREAM, uri);
                        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(send, "分享打卡海报"));
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "分享失败，请先保存图片", Toast.LENGTH_SHORT).show();
                    }
                });
            } catch (Exception ignored) { }
        }

        /** 每日定时提醒（不精确重复，无需额外权限） */
        @JavascriptInterface
        public void scheduleReminder(String id, String title, String text, int hour, int minute) {
            try {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                if (am == null) return;
                Intent intent = new Intent(MainActivity.this, ReminderReceiver.class);
                intent.setAction("com.coco.checkin.REMINDER_" + id);
                intent.putExtra("title", title);
                intent.putExtra("text", text);
                int req = Math.abs(id.hashCode() % 100000);
                PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, req, intent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                Calendar cal = Calendar.getInstance();
                cal.set(Calendar.HOUR_OF_DAY, Math.max(0, Math.min(23, hour)));
                cal.set(Calendar.MINUTE, Math.max(0, Math.min(59, minute)));
                cal.set(Calendar.SECOND, 0);
                cal.set(Calendar.MILLISECOND, 0);
                if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
                    cal.add(Calendar.DAY_OF_YEAR, 1);
                }
                am.setInexactRepeating(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), AlarmManager.INTERVAL_DAY, pi);

                SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
                Set<String> ids = new HashSet<>(sp.getStringSet(KEY_IDS, new HashSet<>()));
                ids.add(id);
                sp.edit().putStringSet(KEY_IDS, ids).apply();
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void cancelReminders() {
            try {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                if (am == null) return;
                SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
                Set<String> ids = new HashSet<>(sp.getStringSet(KEY_IDS, new HashSet<>()));
                for (String id : ids) {
                    Intent intent = new Intent(MainActivity.this, ReminderReceiver.class);
                    intent.setAction("com.coco.checkin.REMINDER_" + id);
                    PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, Math.abs(id.hashCode() % 100000), intent,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                    am.cancel(pi);
                }
                sp.edit().remove(KEY_IDS).apply();
            } catch (Exception ignored) { }
        }
    }

    /* ====================== 工具方法 ====================== */

    private byte[] decodeDataUrl(String dataUrl) {
        try {
            if (dataUrl == null) return null;
            int idx = dataUrl.indexOf(',');
            String b64 = idx >= 0 ? dataUrl.substring(idx + 1) : dataUrl;
            return Base64.decode(b64, Base64.DEFAULT);
        } catch (Exception e) {
            return null;
        }
    }

    private String saveToDownloads(String name, String mime, byte[] data) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/全能打卡助手");
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (uri == null) return "";
                OutputStream os = getContentResolver().openOutputStream(uri);
                if (os == null) return "";
                os.write(data);
                os.close();
                return "下载/全能打卡助手/" + name;
            } else {
                File base = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (base == null) base = getFilesDir();
                File dir = new File(base, "全能打卡助手");
                if (!dir.exists()) dir.mkdirs();
                File f = new File(dir, name);
                FileOutputStream fos = new FileOutputStream(f);
                fos.write(data);
                fos.close();
                return f.getAbsolutePath();
            }
        } catch (Exception e) {
            return "";
        }
    }
}
