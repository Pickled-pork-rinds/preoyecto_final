// SPRINT 3 - Escaneo de ticket con OCR (Tesseract.js, se carga solo al usarlo). 
// Del texto del ticket solo se busca el TOTAL (TOTAL, Total, total y sus errores típicos de OCR).
(function (root) {
  const CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  const sinAcentos = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const lineasDe = texto => (texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  // ---------- Importes ----------
  // "104.40", "104,40", "1,234.50", "1.234,50", "1,234" -> número (o null si no es un importe)
  function aNumero(s) {
    const m = String(s).replace(/[\s$]/g, '').match(/^(\d+(?:[.,]\d{3})*)(?:[.,](\d{1,2}))?$/);
    return m ? parseFloat(m[1].replace(/[.,]/g, '') + (m[2] ? '.' + m[2] : '')) : null;
  }
  // Errores típicos del OCR dentro de un número: O->0, I/l/|->1, S->5 ("1O4.4O" -> "104.40")
  function limpiarOCR(linea) {
    return linea.replace(/[\dOoIl|S][\dOoIl|S.,]*[\dOoIl|S]/g, t =>
      /\d/.test(t) && /[.,]/.test(t) ? t.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5') : t);
  }
  // Junta "104 .40" -> "104.40"
  const compactar = l => l.replace(/(\d)\s+([.,])\s*(?=\d{2}\b)/g, '$1$2');

  // Importes de una línea: { v: valor, dec: true si trae centavos }
  function importes(linea, unirMiles) {
    const r = [];
    let l = compactar(limpiarOCR(linea));
    if (unirMiles) l = l.replace(/(\d{1,3})\s(\d{3}[.,]\d{2})(?!\d)/g, '$1$2'); // "1 054.70" -> "1054.70"
    for (const t of l.match(/\d+(?:[.,]\d+)*/g) || []) {
      const dec = /[.,]\d{2}$/.test(t);
      if (!dec && t.replace(/\D/g, '').length > 6) continue; // códigos de barras, teléfonos, folios
      const v = aNumero(t);
      if (v !== null && v > 0 && v < 1000000) r.push({ v, dec });
    }
    return r;
  }

  // "TOTAL", "Total", "total" y errores típicos del OCR: T0TAL, TOTAI, TOTA L, T O T A L
  const RE_PALABRA_TOTAL = /\bt\s?[o0]\s?t\s?a\s?[l1i|]\b/;
  const RE_TOTAL = new RegExp(RE_PALABRA_TOTAL.source + '|\\ba pagar\\b');
  const RE_NO_TOTAL = /sub\s*-?\s*total|total\s+(de\s+)?(art|pieza|pza|producto|partida|descuento|ahorro|iva|impuesto)|\b(cambio|efectivo|recibido)\b/;

  // Busca las líneas "TOTAL" (no SUBTOTAL, no "total de artículos"). Si el total se imprime
  // varias veces, gana el valor más repetido. Si no hay línea de total, devuelve null.
  function extraerTotal(texto) {
    const lineas = lineasDe(texto);
    const cuentas = new Map(); // valor -> { n, ult }
    lineas.forEach((l, i) => {
      const n = sinAcentos(l);
      if (!RE_TOTAL.test(n) || RE_NO_TOTAL.test(n)) return;
      let c = importes(l, true);
      if (!c.length && RE_PALABRA_TOTAL.test(n) && lineas[i + 1] && /^[\s$]*\d[\d.,\s]*$/.test(limpiarOCR(lineas[i + 1])))
        c = importes(lineas[i + 1], true); // "TOTAL" en una línea y el monto en la siguiente
      if (!c.length) return;
      const conDec = c.filter(x => x.dec);
      const v = (conDec.length ? conDec : c).slice(-1)[0].v;
      const prev = cuentas.get(v) || { n: 0, ult: -1 };
      cuentas.set(v, { n: prev.n + 1, ult: i });
    });
    if (!cuentas.size) return null; // sin línea de TOTAL no se adivina otro importe
    return [...cuentas.entries()].sort((a, b) => b[1].n - a[1].n || b[1].ult - a[1].ult)[0][0];
  }

  // ---------- OCR ----------
  function cargarLibreria() {
    return new Promise((ok, mal) => {
      if (root.Tesseract) return ok();
      const s = document.createElement('script');
      s.src = CDN; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar el lector de tickets.'));
      document.head.appendChild(s);
    });
  }

  // Las fotos del celular guardan la orientación en los metadatos (EXIF) y el OCR la ignora:
  // se dibuja en un canvas (el navegador la aplica), se reduce a 1800 px, se pasa a grises y se estira el contraste.
  async function prepararImagen(archivo) {
    const url = URL.createObjectURL(archivo);
    try {
      const img = await new Promise((ok, mal) => {
        const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('No se pudo abrir la imagen.')); i.src = url;
      });
      const esc = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * esc); c.height = Math.round(img.naturalHeight * esc);
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const d = ctx.getImageData(0, 0, c.width, c.height), p = d.data, hist = new Array(256).fill(0);
      for (let i = 0; i < p.length; i += 4) { const g = ((p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000) | 0; p[i] = g; hist[g]++; }
      const total = c.width * c.height; let acc = 0, lo = 0, hi = 255;
      for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * 0.02) { lo = v; break; } }
      acc = 0;
      for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= total * 0.02) { hi = v; break; } }
      const rango = Math.max(hi - lo, 1);
      for (let i = 0; i < p.length; i += 4) { p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, (p[i] - lo) * 255 / rango)); }
      ctx.putImageData(d, 0, 0);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }

  async function leerTicket(archivo) {
    await cargarLibreria();
    const img = await prepararImagen(archivo).catch(() => archivo);
    const r = await root.Tesseract.recognize(img, 'spa');
    return { texto: r.data.text, monto: extraerTotal(r.data.text) };
  }

  const API = { extraerTotal, leerTicket };
  root.Foto = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
