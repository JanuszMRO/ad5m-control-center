// SPDX-License-Identifier: GPL-3.0-only
package es.ad5m.control.community;
import android.util.Base64;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.util.Arrays;

final class CameraClient {
    private static final String TAG = "AD5M-Camera";
    private static volatile String lastWorkingMode = null; // "snapshot" or "stream"
    private static volatile String lastIp = null;

    private static final Object STREAM_LOCK = new Object();
    private static final Object CONN_LOCK = new Object();
    private static HttpURLConnection streamConn = null;
    private static InputStream streamIn = null;

    static void closeStream() {
        HttpURLConnection conn;
        InputStream in;
        synchronized (CONN_LOCK) {
            in = streamIn;
            conn = streamConn;
            streamIn = null;
            streamConn = null;
        }
        if (in != null) {
            try { in.close(); } catch (Exception ignored) {}
        }
        if (conn != null) {
            try { conn.disconnect(); } catch (Exception ignored) {}
        }
    }

    static String snapshot(String ip) throws Exception {
        if (!PrinterClient.localIp(ip)) {
            closeStream();
            throw new IllegalArgumentException("Invalid IP address");
        }

        if (!ip.equals(lastIp)) {
            lastIp = ip;
            lastWorkingMode = null;
            closeStream();
        }

        if ("stream".equals(lastWorkingMode)) {
            return readNextFrameFromStream(ip);
        }

        if ("snapshot".equals(lastWorkingMode)) {
            try {
                return fetchSnapshotUrl("http://" + ip + ":8080/?action=snapshot");
            } catch (Exception e) {
                Log.i(TAG, "Cached snapshot failed, switching to persistent stream mode: " + e.getMessage());
                lastWorkingMode = "stream";
                return readNextFrameFromStream(ip);
            }
        }

        try {
            String res = fetchSnapshotUrl("http://" + ip + ":8080/?action=snapshot");
            lastWorkingMode = "snapshot";
            return res;
        } catch (Exception e) {
            Log.i(TAG, "Snapshot endpoint failed (" + e.getMessage() + "), falling back to persistent stream mode");
            lastWorkingMode = "stream";
            return readNextFrameFromStream(ip);
        }
    }

    private static String readNextFrameFromStream(String ip) throws Exception {
        try {
            return parseNextJpegFrame(ip);
        } catch (Exception e) {
            Log.w(TAG, "Stream read error (" + e.getMessage() + "), reconnecting stream...");
            closeStream();
            return parseNextJpegFrame(ip);
        }
    }

    private static String parseNextJpegFrame(String ip) throws Exception {
        synchronized (STREAM_LOCK) {
            InputStream in;
            synchronized (CONN_LOCK) {
                in = streamIn;
            }
            if (in == null) {
                HttpURLConnection c = (HttpURLConnection) new URL("http://" + ip + ":8080/?action=stream").openConnection(Proxy.NO_PROXY);
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(4000);
                c.setReadTimeout(4000);
                c.setUseCaches(false);
                int code = c.getResponseCode();
                if (code != 200) {
                    c.disconnect();
                    throw new IllegalStateException("Stream HTTP response code: " + code);
                }
                in = c.getInputStream();
                synchronized (CONN_LOCK) {
                    streamConn = c;
                    streamIn = in;
                }
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            long deadline = System.nanoTime() + 4000000000L;
            byte[] buf = new byte[8192];
            int n;
            boolean inJpeg = false;
            int lastByte = -1;

            while ((n = in.read(buf)) != -1) {
                if (System.nanoTime() > deadline) throw new IllegalStateException("Frame read deadline exceeded");
                for (int i = 0; i < n; i++) {
                    int b = buf[i] & 0xFF;
                    if (!inJpeg) {
                        if (lastByte == 0xFF && b == 0xD8) {
                            inJpeg = true;
                            out.write(0xFF);
                            out.write(0xD8);
                        }
                    } else {
                        out.write(b);
                        if (out.size() > 5000000) throw new IllegalStateException("Frame exceeds 5MB");
                        if (lastByte == 0xFF && b == 0xD9) {
                            byte[] jpegBytes = out.toByteArray();
                            return "data:image/jpeg;base64," + Base64.encodeToString(jpegBytes, Base64.NO_WRAP);
                        }
                    }
                    lastByte = b;
                }
            }
            throw new IllegalStateException("Stream closed by server");
        }
    }

    private static String fetchSnapshotUrl(String urlStr) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(urlStr).openConnection(Proxy.NO_PROXY);
        try {
            c.setInstanceFollowRedirects(true);
            c.setConnectTimeout(2500);
            c.setReadTimeout(2500);
            c.setUseCaches(false);
            int code = c.getResponseCode();
            if (code != 200) throw new IllegalStateException("HTTP response code: " + code);
            try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                long deadline = System.nanoTime() + 4000000000L;
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) != -1) {
                    if (out.size() + n > 5000000 || System.nanoTime() > deadline) {
                        throw new IllegalStateException("Camera snapshot exceeded size or timeout limits");
                    }
                    out.write(buf, 0, n);
                }
                byte[] b = out.toByteArray();
                if (b.length < 4 || (b[0] & 255) != 255 || (b[1] & 255) != 216) {
                    throw new IllegalStateException("Invalid JPEG start marker");
                }
                int eoi = -1;
                for (int i = b.length - 2; i >= 0; i--) {
                    if ((b[i] & 255) == 255 && (b[i + 1] & 255) == 217) {
                        eoi = i + 2;
                        break;
                    }
                }
                if (eoi == -1) throw new IllegalStateException("Invalid JPEG end marker");
                if (eoi < b.length) {
                    b = Arrays.copyOf(b, eoi);
                }
                return "data:image/jpeg;base64," + Base64.encodeToString(b, Base64.NO_WRAP);
            }
        } finally {
            c.disconnect();
        }
    }
}
