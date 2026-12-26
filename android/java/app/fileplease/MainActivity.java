package app.fileplease;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Arrays;

/** Shows the bundled page and gives it the two things a WebView lacks: a file picker and saving to Downloads. */
public class MainActivity extends Activity {
    private static final int PICK = 1;
    private WebView web;
    private ValueCallback<Uri[]> picked;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.background));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        web.addJavascriptInterface(new Files(), "AndroidFiles");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true; // Only the bundled page may ever run here, because it can write files.
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                finishPick(null);
                picked = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*")
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                        .putExtra(Intent.EXTRA_MIME_TYPES, Arrays.stream(params.getAcceptTypes())
                                .filter(type -> type.contains("/")).toArray(String[]::new));
                try {
                    startActivityForResult(intent, PICK);
                } catch (ActivityNotFoundException e) {
                    finishPick(null);
                }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/FilePlease.html");
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK) return;
        Uri[] uris = null;
        if (result == RESULT_OK && data != null) {
            ClipData many = data.getClipData();
            if (many != null) {
                uris = new Uri[many.getItemCount()];
                for (int i = 0; i < uris.length; i++) uris[i] = many.getItemAt(i).getUri();
            } else if (data.getData() != null) {
                uris = new Uri[] {data.getData()};
            }
        }
        finishPick(uris);
    }

    /** The page's file button stays dead until every request has been answered, even with null. */
    private void finishPick(Uri[] uris) {
        if (picked != null) picked.onReceiveValue(uris);
        picked = null;
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** Called from app.js, one file at a time. An exception here reaches the page as a JavaScript error. */
    private class Files {
        private Uri file;
        private OutputStream out;

        @JavascriptInterface
        public void open(String name, String type) throws IOException {
            discard();
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            values.put(MediaStore.MediaColumns.MIME_TYPE, type);
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            file = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (file == null) throw new IOException("Downloads is not available");
            out = getContentResolver().openOutputStream(file);
        }

        @JavascriptInterface
        public void write(String base64) throws IOException {
            out.write(Base64.decode(base64, Base64.DEFAULT));
        }

        @JavascriptInterface
        public void close() throws IOException {
            out.close();
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.IS_PENDING, 0);
            getContentResolver().update(file, values, null, null);
            file = null;
        }

        /** Removes a half-written file. */
        @JavascriptInterface
        public void discard() throws IOException {
            if (file == null) return;
            if (out != null) out.close();
            getContentResolver().delete(file, null, null);
            file = null;
            out = null;
        }
    }
}
