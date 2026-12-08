/**
 * Client-side logo background removal using HTML5 Canvas flood-fill from image edges.
 * Works on Web directly via DOM Canvas, and on iOS/Android via a hidden react-native-webview.
 */

export function buildRemoveBgScript(imageUri: string, tolerance = 48): string {
  const safeUri = JSON.stringify(imageUri);
  return `
    (function() {
      function post(payload) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        }
      }
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function() {
        try {
          var maxDim = 512;
          var scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          var w = Math.max(1, Math.round(img.width * scale));
          var h = Math.max(1, Math.round(img.height * scale));
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          var imgData = ctx.getImageData(0, 0, w, h);
          var data = imgData.data;

          // Sample corners to determine background color
          var corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
          var bgR = 0, bgG = 0, bgB = 0, count = 0;
          for (var c = 0; c < corners.length; c++) {
            var idx = corners[c];
            if (data[idx + 3] > 20) {
              bgR += data[idx];
              bgG += data[idx + 1];
              bgB += data[idx + 2];
              count++;
            }
          }
          if (count === 0) {
            post({ ok: true, dataUrl: canvas.toDataURL('image/png') });
            return;
          }
          bgR = Math.round(bgR / count);
          bgG = Math.round(bgG / count);
          bgB = Math.round(bgB / count);

          var tol = ${tolerance};
          var tolSq = tol * tol * 3;
          var visited = new Uint8Array(w * h);
          var queue = new Int32Array(w * h);
          var head = 0, tail = 0;

          function colorDistSq(pIdx) {
            var dr = data[pIdx] - bgR;
            var dg = data[pIdx + 1] - bgG;
            var db = data[pIdx + 2] - bgB;
            return dr * dr + dg * dg + db * db;
          }

          function enqueue(x, y) {
            if (x < 0 || x >= w || y < 0 || y >= h) return;
            var pos = y * w + x;
            if (visited[pos]) return;
            var pIdx = pos * 4;
            if (data[pIdx + 3] === 0) {
              visited[pos] = 1;
              queue[tail++] = pos;
              return;
            }
            if (colorDistSq(pIdx) <= tolSq) {
              visited[pos] = 1;
              queue[tail++] = pos;
            }
          }

          for (var x = 0; x < w; x++) {
            enqueue(x, 0);
            enqueue(x, h - 1);
          }
          for (var y = 1; y < h - 1; y++) {
            enqueue(0, y);
            enqueue(w - 1, y);
          }

          while (head < tail) {
            var pos = queue[head++];
            var pIdx = pos * 4;
            data[pIdx + 3] = 0;
            var px = pos % w;
            var py = (pos - px) / w;
            enqueue(px + 1, py);
            enqueue(px - 1, py);
            enqueue(px, py + 1);
            enqueue(px, py - 1);
          }

          ctx.putImageData(imgData, 0, 0);
          post({ ok: true, dataUrl: canvas.toDataURL('image/png') });
        } catch (err) {
          post({ ok: false, error: String(err && err.message ? err.message : err) });
        }
      };
      img.onerror = function() {
        post({ ok: false, error: 'Failed to load logo image for background removal.' });
      };
      img.src = ${safeUri};
    })();
  `;
}

export function buildRemoveBgHtml(imageUri: string, tolerance = 48): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script>${buildRemoveBgScript(imageUri, tolerance)}</script></body></html>`;
}

export function removeLogoBackgroundWeb(imageUri: string, tolerance = 48): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxDim = 512;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;

        const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
        let bgR = 0, bgG = 0, bgB = 0, count = 0;
        for (const idx of corners) {
          if (data[idx + 3] > 20) {
            bgR += data[idx];
            bgG += data[idx + 1];
            bgB += data[idx + 2];
            count++;
          }
        }
        if (count === 0) {
          resolve(canvas.toDataURL('image/png'));
          return;
        }
        bgR = Math.round(bgR / count);
        bgG = Math.round(bgG / count);
        bgB = Math.round(bgB / count);

        const tolSq = tolerance * tolerance * 3;
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0, tail = 0;

        const colorDistSq = (pIdx: number) => {
          const dr = data[pIdx] - bgR;
          const dg = data[pIdx + 1] - bgG;
          const db = data[pIdx + 2] - bgB;
          return dr * dr + dg * dg + db * db;
        };

        const enqueue = (x: number, y: number) => {
          if (x < 0 || x >= w || y < 0 || y >= h) return;
          const pos = y * w + x;
          if (visited[pos]) return;
          const pIdx = pos * 4;
          if (data[pIdx + 3] === 0 || colorDistSq(pIdx) <= tolSq) {
            visited[pos] = 1;
            queue[tail++] = pos;
          }
        };

        for (let x = 0; x < w; x++) {
          enqueue(x, 0);
          enqueue(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
          enqueue(0, y);
          enqueue(w - 1, y);
        }

        while (head < tail) {
          const pos = queue[head++];
          data[pos * 4 + 3] = 0;
          const px = pos % w;
          const py = (pos - px) / w;
          enqueue(px + 1, py);
          enqueue(px - 1, py);
          enqueue(px, py + 1);
          enqueue(px, py - 1);
        }

        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to load logo image for background removal.'));
    img.src = imageUri;
  });
}
