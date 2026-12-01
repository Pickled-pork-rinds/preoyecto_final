// SPRINT 3 - Escaneo de ticket con OCR (Tesseract.js, se carga solo al usarlo).
// Del texto del ticket se obtiene: total, comercio, fecha y una categoría sugerida.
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
  function importes(linea) {
    const r = [];
    for (const t of compactar(limpiarOCR(linea)).match(/\d+(?:[.,]\d+)*/g) || []) {
      const dec = /[.,]\d{2}$/.test(t);
      if (!dec && t.replace(/\D/g, '').length > 6) continue; // códigos de barras, teléfonos, folios
      const v = aNumero(t);
      if (v !== null && v > 0 && v < 1000000) r.push({ v, dec });
    }
    return r;
  }

  const RE_TOTAL = /\bt[o0]tal\b|\ba pagar\b/;
  const RE_NO_TOTAL = /sub\s*-?\s*total|total\s+(de\s+)?(art|pieza|pza|producto|partida|descuento|ahorro|iva|impuesto)|\b(cambio|efectivo|recibido)\b/;

  // Busca las líneas "TOTAL" (no SUBTOTAL, no "total de artículos"). Si el total se imprime
  // varias veces, gana el valor más repetido. Sin línea de total, usa el mayor importe con
  // centavos que no sea efectivo/cambio.
  function extraerTotal(texto) {
    const lineas = lineasDe(texto);
    const cuentas = new Map(); // valor -> { n, ult }
    lineas.forEach((l, i) => {
      const n = sinAcentos(l);
      if (!RE_TOTAL.test(n) || RE_NO_TOTAL.test(n)) return;
      let c = importes(l);
      if (!c.length && /total/.test(n) && lineas[i + 1] && /^[\s$]*\d[\d.,\s]*$/.test(limpiarOCR(lineas[i + 1])))
        c = importes(lineas[i + 1]); // "TOTAL" en una línea y el monto en la siguiente
      if (!c.length) return;
      const conDec = c.filter(x => x.dec);
      const v = (conDec.length ? conDec : c).slice(-1)[0].v;
      const prev = cuentas.get(v) || { n: 0, ult: -1 };
      cuentas.set(v, { n: prev.n + 1, ult: i });
    });
    if (cuentas.size) {
      return [...cuentas.entries()].sort((a, b) => b[1].n - a[1].n || b[1].ult - a[1].ult)[0][0];
    }
    const todos = [];
    lineas.forEach(l => { if (!RE_NO_TOTAL.test(sinAcentos(l))) importes(l).forEach(x => x.dec && todos.push(x.v)); });
    return todos.length ? Math.max(...todos) : null;
  }

  // ---------- Comercio ----------
  function extraerComercio(texto) {
    for (const l of lineasDe(texto).slice(0, 6)) {
      const letras = (l.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g) || []).length;
      if (letras < 3 || letras / l.replace(/\s/g, '').length < 0.6) continue;
      if (/\b(ticket|factura|folio|rfc|sucursal|tel|tels|telefono|fecha|hora|caja|cajero|mesa|www|http|calle|col|colonia|av|avenida|cp)\b/.test(sinAcentos(l))) continue;
      let nombre = l.replace(/^[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ]+|[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ.]+$/g, '')
                    .replace(/[\s,]+S\.?\s?A\.?(?:\s*de\s*C\.?\s?V\.?)?\s*$/i, '')
                    .replace(/\s+/g, ' ').trim();
      if (nombre.length < 3) continue;
      if (nombre === nombre.toUpperCase())
        nombre = nombre.toLowerCase().replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase());
      return nombre.slice(0, 40);
    }
    return null;
  }

  // ---------- Fecha ----------
  const MESES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, oct: 10, nov: 11, dic: 12 };

  // Devuelve 'AAAA-MM-DD' si la fecha existe, no es futura y no tiene más de un año.
  function fechaValida(y, m, d, ahora) {
    if (y < 100) y += 2000;
    const f = new Date(y, m - 1, d, 12);
    if (f.getFullYear() !== y || f.getMonth() !== m - 1 || f.getDate() !== d) return null;
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 12);
    const dias = Math.round((hoy - f) / 86400000);
    if (dias < 0 || dias > 366) return null;
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  // Formatos: 15/11/2026, 15-11-26, 15.11.2026 (día/mes; si el mes pasa de 12 se invierte),
  // 2026-11-15, 15-NOV-2026, "15 de noviembre de 2026".
  function extraerFecha(texto, ahora) {
    ahora = ahora || new Date();
    const t = sinAcentos(texto);
    const cand = []; // [posición, año, mes, día]
    let m;
    const r1 = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})\b/g;
    while ((m = r1.exec(t))) {
      let d = +m[1], mes = +m[2];
      if (mes > 12 && d <= 12) [d, mes] = [mes, d];
      cand.push([m.index, +m[3], mes, d]);
    }
    const r2 = /\b(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/g;
    while ((m = r2.exec(t))) cand.push([m.index, +m[1], +m[2], +m[3]]);
    const r3 = /\b(\d{1,2})[\s\-\/.]*(?:de\s+)?(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*[\s\-\/.,]*(?:de\s+|del\s+)?(\d{4}|\d{2})\b/g;
    while ((m = r3.exec(t))) cand.push([m.index, +m[3], MESES[m[2]], +m[1]]);
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, y, mes, d] of cand) {
      const f = fechaValida(y, mes, d, ahora);
      if (f) return f;
    }
    return null;
  }

  // ---------- Categoría sugerida ----------
  // Se busca primero en el encabezado (nombre de la tienda) y luego en todo el ticket.
  const CATEGORIAS_TICKET = [
    ['Médicos', /\b(farmacias?|similares|benavides|farmacon|doctor|consultorio|clinica|hospital|laboratorio|dental|dentista|medicamentos?|medicina)\b/],
    ['Transporte', /\b(gasolina|gasolinera|pemex|magna|diesel|uber|didi|taxi|casetas?|mitren|macrobus|estacionamiento)\b/],
    ['Universidad', /\b(papeleria|libreria|copias|fotocopias|impresion|impresiones|cuaderno|office depot|officemax|escolar|universidad|udg|cucei|colegiatura)\b/],
    ['Comidas', /\b(oxxo|7[\s-]?eleven|walmart|bodega aurrera|soriana|chedraui|costco|sam'?s|starbucks|mcdonald'?s?|burger|dominos|pizza|tacos?|taqueria|restaurante|cafeteria|cafe|panaderia|abarrotes|supermercado|tortas?|fonda|comida|refresco)\b/]
  ];
  function adivinarCategoria(texto) {
    const cabecera = sinAcentos(lineasDe(texto).slice(0, 4).join(' '));
    for (const zona of [cabecera, sinAcentos(texto)])
      for (const [cat, re] of CATEGORIAS_TICKET) if (re.test(zona)) return cat;
    return 'Personales';
  }

  function analizarTicket(texto, ahora) {
    return { monto: extraerTotal(texto), comercio: extraerComercio(texto),
             fecha: extraerFecha(texto, ahora), categoria: adivinarCategoria(texto) };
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

  async function leerTicket(archivo) {
    await cargarLibreria();
    const r = await root.Tesseract.recognize(archivo, 'spa');
    return Object.assign({ texto: r.data.text }, analizarTicket(r.data.text));
  }

  const API = { extraerTotal, extraerComercio, extraerFecha, adivinarCategoria, analizarTicket, leerTicket };
  root.Foto = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
