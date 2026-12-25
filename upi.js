// UPI helpers shared by kiosk.html and invoice.html. Plain script, globals only.
// Load order: jsqr.js, qrcode.js, upi.js, then the page's own script.

const UPI_ID_RE = /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,63}$/;

// Reads the UPI ID and payee name out of a saved QR picture. Resolves to
// {pa, pn}, or null if the picture can't be loaded or isn't a usable UPI QR.
async function upiFromQr(imageUrl) {
  try {
    if (!imageUrl) return null;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = imageUrl; });
    // Large screenshots sometimes only decode once scaled down.
    for (const max of [1200, 600]) {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const hit = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (!hit) continue;
      const m = /^upi:\/\/pay\?(.*)$/i.exec(hit.data.trim());
      if (!m) return null;
      const q = new URLSearchParams(m[1]);
      const pa = (q.get('pa') || '').trim();
      return UPI_ID_RE.test(pa) ? { pa, pn: (q.get('pn') || '').trim() } : null;
    }
  } catch { /* fall through */ }
  return null;
}

// upi://pay link for an exact amount; tn is the invoice number. null if the
// UPI ID or amount is unusable.
function upiLink({ pa, pn, am, tn }) {
  const amt = Number(am);
  if (!UPI_ID_RE.test(pa || '') || !(amt > 0)) return null;
  return 'upi://pay?pa=' + encodeURIComponent(pa).replace('%40', '@')
    + (pn ? '&pn=' + encodeURIComponent(pn) : '')
    + '&am=' + amt.toFixed(2) + '&cu=INR'
    + (tn ? '&tn=' + encodeURIComponent(tn) : '');
}

// The link as a QR picture (GIF data URL, with the 4-module quiet zone).
function upiQrDataUrl(link) {
  const q = qrcode(0, 'M');
  q.addData(link);
  q.make();
  return q.createDataURL(8, 32);
}
