// Conecta todo: navegación, formularios y pintado de pantallas. 
(function () {
  const $ = id => document.getElementById(id);
  const dinero = n => Resumen.dinero(n);
  let inicioForm = null; // para cronometrar el registro

  function mostrarVista(nombre) {
    document.querySelectorAll('.vista').forEach(v => v.classList.toggle('activa', v.id === nombre));
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('activo', b.dataset.vista === nombre));
    if (nombre === 'agregar') $('monto').focus();
    pintarTodo();
  }

  function pintarLista(gastos) {
    const ul = $('lista');
    ul.innerHTML = '';
    if (!gastos.length) { ul.innerHTML = '<li><span class="nota">Todavía no hay gastos.</span></li>'; return; }
    gastos.slice().sort((a, b) => b.fecha - a.fecha).slice(0, 30).forEach(g => {
      const li = document.createElement('li');
      const info = document.createElement('div'); info.className = 'info';
      info.textContent = g.categoria;
      const small = document.createElement('small');
      small.textContent = new Date(g.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) +
                          (g.nota ? ' · ' + g.nota : '') +
                          (g.compartido ? ' · Compartido con ' + g.persona + ': tu parte ' + g.porcentaje + ' % (' +
                                          dinero(Resumen.parte(g)) + ')' : '');
      info.appendChild(small);
      const monto = document.createElement('span'); monto.className = 'monto'; monto.textContent = Resumen.dinero(g.monto);
      const x = document.createElement('button'); x.textContent = '×'; x.setAttribute('aria-label', 'Borrar gasto');
      x.onclick = () => { DB.borrar(g.id); pintarTodo(); };
      li.append(info, monto, x);
      ul.appendChild(li);
    });
  }

  function pintarResumen(gastos, cfg) {
    const r = Resumen.resumenPeriodo(gastos, cfg);
    const caja = $('resumenDatos');
    if (!r) { caja.innerHTML = '<p class="nota">Configura tu ingreso en Ajustes para ver cuánto te queda.</p>'; }
    else {
      const datos = [['Gastado', Resumen.dinero(r.gastado)], ['Te queda', Resumen.dinero(r.restante)],
                     ['Días al siguiente ingreso', String(r.dias)], ['Sugerido por día', Resumen.dinero(r.diarioSugerido)]];
      caja.innerHTML = '';
      datos.forEach(([et, val]) => {
        const d = document.createElement('div'); d.className = 'dato';
        const s = document.createElement('span'); s.textContent = et;
        const b = document.createElement('b'); b.textContent = val;
        d.append(s, b); caja.appendChild(d);
      });
    }
    const cat = Resumen.totalPorCategoria(gastos);
    const max = Math.max(1, ...Object.values(cat));
    const pc = $('porCategoria'); pc.innerHTML = '';
    CATEGORIAS.forEach(c => {
      const v = cat[c] || 0;
      const div = document.createElement('div'); div.className = 'barra';
      const fila = document.createElement('div'); fila.className = 'fila';
      const a = document.createElement('span'); a.textContent = c;
      const b = document.createElement('span'); b.textContent = Resumen.dinero(v);
      fila.append(a, b);
      const fondo = document.createElement('div'); fondo.className = 'fondo';
      const rel = document.createElement('div'); rel.className = 'relleno'; rel.style.width = (v / max * 100) + '%';
      fondo.appendChild(rel); div.append(fila, fondo); pc.appendChild(div);
    });
    Avisos.preventivo(r);
  }

  function pintarTodo() {
    const gastos = DB.gastos(), cfg = DB.config();
    pintarLista(gastos);
    Avisos.pintarSemanal(gastos);
    pintarResumen(gastos, cfg);
    const t = DB.tiempos();
    $('tiempoRegistro').textContent = t.length
      ? 'Tiempo promedio por registro: ' + (t.reduce((a, b) => a + b, 0) / t.length).toFixed(1) + ' s (' + t.length + ' registros)'
      : '';
  }

  function prellenar({ monto, categoria, nota, fecha }) {
    if (monto != null) $('monto').value = monto;
    if (categoria) $('categoria').value = categoria;
    if (nota) $('nota').value = nota;
    if (fecha) $('fecha').value = fecha;
  }

  // Fecha del gasto (AAAA-MM-DD en hora local; toISOString daría el día siguiente por la noche)
  function hoyISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function ponerFechaHoy() { $('fecha').max = hoyISO(); $('fecha').value = hoyISO(); }
  function fechaATimestamp(v) {
    if (!v || v === hoyISO()) return Date.now();
    const [y, m, d] = v.split('-').map(Number);
    return new Date(y, m - 1, d, 12).getTime();
  }
  // Gasto compartido: muestra persona y porcentaje solo si se marca, y calcula tu parte al escribir
  function actualizarCompartido() {
    const on = $('compartido').checked;
    $('bloqueCompartido').hidden = !on;
    $('persona').disabled = !on;
    $('porcentaje').disabled = !on;
    const m = parseFloat($('monto').value), p = parseFloat($('porcentaje').value);
    $('partePreview').textContent = on && m > 0 && p >= 1 && p <= 99
      ? 'Tu parte: ' + dinero(m * p / 100) + ' · ' + ($('persona').value.trim() || 'la otra persona') + ': ' + dinero(m - m * p / 100)
      : '';
  }

  function iniciar() {
    CATEGORIAS.forEach(c => { const o = document.createElement('option'); o.textContent = c; $('categoria').appendChild(o); });
    document.querySelectorAll('#nav button').forEach(b => b.onclick = () => mostrarVista(b.dataset.vista));

    ['compartido', 'persona', 'porcentaje', 'monto'].forEach(id => {
      $(id).addEventListener(id === 'compartido' ? 'change' : 'input', actualizarCompartido);
    });

    ponerFechaHoy();

    // Cronómetro: arranca al primer toque dentro del formulario
    $('form').addEventListener('focusin', () => { if (!inicioForm) inicioForm = Date.now(); });

    $('form').onsubmit = e => {
      e.preventDefault();
      const monto = parseFloat($('monto').value);
      if (!(monto > 0)) { $('estadoCaptura').textContent = 'El monto debe ser mayor a 0.'; return; }
      const compartido = $('compartido').checked;
      const persona = $('persona').value.trim();
      const porcentaje = parseFloat($('porcentaje').value);
      if ($('fecha').value > hoyISO()) { $('estadoCaptura').textContent = 'La fecha no puede ser futura.'; return; }
      if (compartido && !persona) { $('estadoCaptura').textContent = 'Escribe con quién compartes el gasto.'; return; }
      if (compartido && !(porcentaje >= 1 && porcentaje <= 99)) { $('estadoCaptura').textContent = 'Tu porcentaje debe estar entre 1 y 99.'; return; }
      DB.agregar({ monto, categoria: $('categoria').value, nota: $('nota').value.trim(), compartido, persona, porcentaje, fecha: fechaATimestamp($('fecha').value) });
      if (inicioForm) DB.guardarTiempo((Date.now() - inicioForm) / 1000);
      inicioForm = null;
      $('form').reset(); ponerFechaHoy(); actualizarCompartido();
      $('btnQuitarFoto').click();
      $('estadoCaptura').textContent = 'Gasto guardado.';
      Avisos.pedirPermiso();
      pintarTodo();
    };

    $('formAjustes').onsubmit = e => {
      e.preventDefault();
      DB.guardarConfig({ ingreso: parseFloat($('ingreso').value) || 0, frecuencia: $('frecuencia').value, siguiente: $('siguiente').value });
      $('estadoAjustes').textContent = 'Ajustes guardados.';
      pintarTodo();
    };
    const cfg = DB.config();
    $('ingreso').value = cfg.ingreso || ''; $('frecuencia').value = cfg.frecuencia; $('siguiente').value = cfg.siguiente;

    $('btnBorrarTodo').onclick = () => { if (confirm('¿Borrar todos los gastos?')) { DB.borrarTodo(); pintarTodo(); } };

    // Voz
    $('btnVoz').onclick = () => Voz.iniciar(
      texto => { prellenar(Voz.parsear(texto)); $('estadoCaptura').textContent = 'Entendí: "' + texto + '". Revisa y guarda.'; },
      (msg, activo) => { if (msg) $('estadoCaptura').textContent = msg; $('btnVoz').classList.toggle('escuchando', !!activo); }
    );

    // Foto: vista previa y lectura del TOTAL (lo demás se captura a mano)
    let urlPreview = null;
    function quitarPreview() {
      if (urlPreview) { URL.revokeObjectURL(urlPreview); urlPreview = null; }
      $('previewFoto').removeAttribute('src'); $('bloquePreview').hidden = true;
    }
    $('btnQuitarFoto').onclick = () => { quitarPreview(); $('estadoCaptura').textContent = ''; };
    $('inputFoto').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      quitarPreview();
      urlPreview = URL.createObjectURL(f);
      $('previewFoto').src = urlPreview; $('bloquePreview').hidden = false;
      $('estadoCaptura').textContent = 'Buscando el TOTAL… puede tardar unos segundos.';
      try {
        const r = await Foto.leerTicket(f);
        if (r.monto == null) $('estadoCaptura').textContent = 'No encontré la línea TOTAL. Revisa la foto y captura el monto a mano.';
        else { prellenar({ monto: r.monto }); $('estadoCaptura').textContent = 'Total: ' + Resumen.dinero(r.monto) + '. Revisa y guarda.'; }
      } catch (err) { $('estadoCaptura').textContent = err.message; }
      e.target.value = '';
    };

    pintarTodo();
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
