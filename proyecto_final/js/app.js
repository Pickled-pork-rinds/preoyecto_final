// Conecta la app: registro, lista de gastos, resumen, ajustes, voz y foto del ticket.
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const dinero = n => Resumen.dinero(n);
  const parte = g => Resumen.parte(g);
  const escapar = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Color e ícono de cada categoría
  const CAT = {
    'Personales':  { color: 'var(--c-personales)',  ico: '<path d="M6 8h12l-1 12H7z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>' },
    'Universidad': { color: 'var(--c-universidad)', ico: '<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v4c0 1.5 2.5 3 5 3s5-1.5 5-3v-4"/>' },
    'Transporte':  { color: 'var(--c-transporte)',  ico: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8 17v3M16 17v3"/>' },
    'Comidas':     { color: 'var(--c-comidas)',     ico: '<path d="M7 3v7a2 2 0 0 0 2 2v9M11 3v7M9 3v4"/><path d="M16 21V3c2 1 3 3.5 3 7h-3"/>' },
    'Médicos':     { color: 'var(--c-medicos)',     ico: '<path d="M12 6v12M6 12h12"/><rect x="3" y="3" width="18" height="18" rx="5"/>' }
  };
  const icono = cat => `<svg viewBox="0 0 24 24" aria-hidden="true">${(CAT[cat] || CAT.Personales).ico}</svg>`;
  const ICO_EDITAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
  const ICO_BORRAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

  let editId = null;       // id del gasto que se está editando (null = gasto nuevo)
  let fechaOriginal = null;
  let inicioForm = null;   // cronómetro del registro
  let ultimoId = null;     // para resaltar el gasto recién guardado

  /* ---------- Fechas ---------- */
  const iso = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const hoyISO = () => iso(Date.now());
  const inicioDia = ms => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const inicioMes = (ms, desplazar = 0) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth() + desplazar, 1).getTime(); };
  function fechaATimestamp(v) {
    if (editId !== null && fechaOriginal !== null && v === iso(fechaOriginal)) return fechaOriginal;
    if (!v || v === hoyISO()) return Date.now();
    const [y, m, d] = v.split('-').map(Number);
    return new Date(y, m - 1, d, 12).getTime();
  }
  function etiquetaDia(ms) {
    const n = new Date();
    const hoy = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    const ayer = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1).getTime();
    const dia = inicioDia(ms);
    if (dia === hoy) return 'Hoy';
    if (dia === ayer) return 'Ayer';
    const d = new Date(ms);
    const opciones = { weekday: 'long', day: 'numeric', month: 'short' };
    if (d.getFullYear() !== new Date().getFullYear()) opciones.year = 'numeric';
    const t = d.toLocaleDateString('es-MX', opciones);
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  const fechaCorta = ms => new Date(ms).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });

  /* ---------- Aviso flotante ---------- */
  let toastTimer;
  function toast(mensaje, accion) {
    const t = $('toast');
    t.innerHTML = '';
    const span = document.createElement('span');
    span.textContent = mensaje;
    t.appendChild(span);
    if (accion) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = accion.texto;
      b.onclick = () => { t.classList.remove('show'); accion.alHacer(); };
      t.appendChild(b);
    }
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), accion ? 6000 : 3000);
  }

  function estado(texto, tipo) {
    const e = $('estadoCaptura');
    e.textContent = texto || '';
    e.className = 'estado' + (tipo ? ' ' + tipo : '');
  }

  /* ---------- Navegación ---------- */
  function mostrarVista(nombre) {
    if (!['gastos', 'resumen', 'ajustes'].includes(nombre)) nombre = 'gastos';
    document.querySelectorAll('.vista').forEach(v => v.classList.toggle('activa', v.id === nombre));
    document.querySelectorAll('[data-vista]').forEach(b => {
      const activo = b.dataset.vista === nombre;
      b.classList.toggle('activo', activo);
      if (activo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    if (location.hash !== '#' + nombre) history.replaceState(null, '', nombre === 'gastos' ? location.pathname : '#' + nombre);
    window.scrollTo(0, 0);
    pintarTodo();
  }

  /* ---------- Categorías del formulario ---------- */
  function crearCategorias() {
    const cont = $('categorias');
    CATEGORIAS.forEach((c, i) => {
      const id = 'cat-' + i;
      cont.insertAdjacentHTML('beforeend',
        `<input type="radio" name="categoria" id="${id}" value="${c}"${i === 0 ? ' checked' : ''}>` +
        `<label for="${id}" style="--c:${CAT[c].color}"><span class="dot"></span>${c}</label>`);
      $('fCategoria').insertAdjacentHTML('beforeend', `<option value="${c}">${c}</option>`);
    });
  }
  const categoriaElegida = () => (document.querySelector('input[name="categoria"]:checked') || {}).value || CATEGORIAS[0];
  function elegirCategoria(c) {
    const r = document.querySelector(`input[name="categoria"][value="${c}"]`);
    if (r) r.checked = true;
  }

  /* ---------- Gasto compartido ---------- */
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

  /* ---------- Formulario: nuevo y edición ---------- */
  function limpiarFormulario() {
    editId = null;
    fechaOriginal = null;
    $('form').reset();
    elegirCategoria(CATEGORIAS[0]);
    $('fecha').max = hoyISO();
    $('fecha').value = hoyISO();
    $('porcentaje').value = 50;
    actualizarCompartido();
    $('tituloForm').textContent = 'Nuevo gasto';
    $('subForm').textContent = 'Captúralo a mano, por voz o con la foto del ticket.';
    $('btnGuardar').textContent = 'Guardar gasto';
    $('btnCancelar').hidden = true;
    $('form').classList.remove('editando');
    quitarPreview();
  }

  function editarGasto(id) {
    const g = DB.gastos().find(x => x.id === id);
    if (!g) return;
    limpiarFormulario();
    editId = id;
    fechaOriginal = g.fecha;
    $('monto').value = g.monto;
    elegirCategoria(g.categoria);
    $('fecha').value = iso(g.fecha);
    $('nota').value = g.nota || '';
    $('compartido').checked = !!g.compartido;
    $('persona').value = g.persona || '';
    $('porcentaje').value = g.compartido ? g.porcentaje : 50;
    actualizarCompartido();
    $('tituloForm').textContent = 'Editar gasto';
    $('subForm').textContent = 'Cambia lo que necesites y guarda.';
    $('btnGuardar').textContent = 'Guardar cambios';
    $('btnCancelar').hidden = false;
    $('form').classList.add('editando');
    estado('');
    $('form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('monto').focus({ preventScroll: true });
  }

  function guardar(e) {
    e.preventDefault();
    const monto = parseFloat($('monto').value);
    const compartido = $('compartido').checked;
    const persona = $('persona').value.trim();
    const porcentaje = parseFloat($('porcentaje').value);
    if (!(monto > 0)) { estado('Escribe un monto mayor a $0.', 'error'); $('monto').focus(); return; }
    if ($('fecha').value && $('fecha').value > hoyISO()) { estado('La fecha no puede ser futura.', 'error'); return; }
    if (compartido && !persona) { estado('Escribe con quién compartes el gasto.', 'error'); $('persona').focus(); return; }
    if (compartido && !(porcentaje >= 1 && porcentaje <= 99)) { estado('Tu porcentaje debe estar entre 1 y 99.', 'error'); return; }

    const datos = { monto, categoria: categoriaElegida(), nota: $('nota').value, compartido, persona, porcentaje, fecha: fechaATimestamp($('fecha').value) };
    if (editId !== null) {
      DB.actualizar(editId, datos);
      ultimoId = editId;
      toast('Cambios guardados.');
    } else {
      ultimoId = DB.agregar(datos).id;
      if (inicioForm) DB.guardarTiempo((Date.now() - inicioForm) / 1000);
      toast('Gasto de ' + dinero(compartido ? monto * porcentaje / 100 : monto) + ' guardado.');
      Avisos.pedirPermiso();
    }
    inicioForm = null;
    limpiarFormulario();
    estado('');
    pintarTodo();
  }

  function borrarGasto(id) {
    const borrado = DB.borrar(id);
    if (editId === id) limpiarFormulario();
    pintarTodo();
    if (borrado) toast('Gasto borrado.', { texto: 'Deshacer', alHacer: () => { DB.restaurar(borrado); ultimoId = borrado.id; pintarTodo(); } });
  }

  /* ---------- Lista de gastos ---------- */
  function filtrar(gastos) {
    const per = $('fPeriodo').value, cat = $('fCategoria').value;
    const texto = $('fBuscar').value.trim().toLowerCase();
    const ahora = Date.now();
    let ini = -Infinity, fin = Infinity;
    if (per === 'semana') ini = Resumen.inicioSemana(ahora);
    if (per === 'mes') ini = inicioMes(ahora);
    if (per === 'mesPasado') { ini = inicioMes(ahora, -1); fin = inicioMes(ahora); }
    return gastos.filter(g =>
      g.fecha >= ini && g.fecha < fin &&
      (!cat || g.categoria === cat) &&
      (!texto || [g.nota, g.persona, g.categoria].join(' ').toLowerCase().includes(texto)));
  }

  function filaHTML(g) {
    const titulo = g.nota || g.categoria;
    const meta = [g.nota ? g.categoria : fechaCorta(g.fecha)];
    if (g.compartido) meta.push('compartido con ' + (g.persona || 'otra persona') + ' (tu ' + g.porcentaje + ' %)');
    return `<div class="fila${g.id === ultimoId ? ' nueva' : ''}" data-id="${g.id}">
      <span class="cat-ico" style="--c:${(CAT[g.categoria] || CAT.Personales).color}">${icono(g.categoria)}</span>
      <div style="min-width:0">
        <p class="fila-titulo">${escapar(titulo)}</p>
        <p class="fila-meta">${escapar(meta.join(' · '))}</p>
      </div>
      <p class="monto">${dinero(parte(g))}${g.compartido ? `<small>de ${dinero(g.monto)}</small>` : ''}</p>
      <div class="acciones">
        <button type="button" class="editar" aria-label="Editar gasto" title="Editar">${ICO_EDITAR}</button>
        <button type="button" class="borrar" aria-label="Borrar gasto" title="Borrar">${ICO_BORRAR}</button>
      </div>
    </div>`;
  }

  function pintarLista(gastos) {
    const visibles = filtrar(gastos).sort((a, b) => b.fecha - a.fecha);
    const total = visibles.reduce((a, g) => a + parte(g), 0);
    $('conteo').textContent = gastos.length === 1 ? '1 gasto registrado' : gastos.length + ' gastos registrados';
    $('totalFiltro').innerHTML = visibles.length
      ? `${visibles.length} ${visibles.length === 1 ? 'gasto' : 'gastos'} · Total <b>${dinero(total)}</b>`
      : '';

    if (!visibles.length) {
      const sinNada = !gastos.length;
      $('lista').innerHTML = `<div class="vacio">
        <span class="vacio-ico"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg></span>
        <p>${sinNada ? 'Aún no hay gastos' : 'Sin resultados'}</p>
        <p>${sinNada ? 'Registra tu primer gasto con el formulario. Tarda unos segundos.' : 'Prueba con otro periodo, categoría o búsqueda.'}</p>
      </div>`;
      return;
    }

    // Agrupar por día (los gastos ya vienen ordenados del más reciente al más antiguo)
    const MAX = 300;
    let html = '', diaActual = null, filas = '', totalDia = 0, etiqueta = '';
    const cerrar = () => { if (diaActual !== null) html += `<div class="dia"><div class="dia-head"><span>${etiqueta}</span><b>${dinero(totalDia)}</b></div>${filas}</div>`; };
    visibles.slice(0, MAX).forEach(g => {
      const d = inicioDia(g.fecha);
      if (d !== diaActual) { cerrar(); diaActual = d; filas = ''; totalDia = 0; etiqueta = etiquetaDia(g.fecha); }
      filas += filaHTML(g);
      totalDia += parte(g);
    });
    cerrar();
    if (visibles.length > MAX) html += `<p class="hint hint-center" style="padding:12px">Mostrando ${MAX} de ${visibles.length}. Usa los filtros para ver el resto.</p>`;
    $('lista').innerHTML = html;
    ultimoId = null;
  }

  function pintarKPIs(gastos) {
    const ahora = Date.now();
    const suma = desde => gastos.reduce((a, g) => (g.fecha >= desde ? a + parte(g) : a), 0);
    $('kpiHoy').textContent = dinero(suma(inicioDia(ahora)));
    $('kpiSemana').textContent = dinero(suma(Resumen.inicioSemana(ahora)));
    $('kpiMes').textContent = dinero(suma(inicioMes(ahora)));
  }

  /* ---------- Resumen ---------- */
  function pintarResumen(gastos, cfg) {
    const r = Resumen.resumenPeriodo(gastos, cfg);
    const p = Resumen.periodo(cfg);
    const aviso = Avisos.texto80(r);
    $('banner80').hidden = !aviso;
    $('banner80').textContent = aviso || '';
    Avisos.notificar80(r);

    $('resumenSinAjustes').hidden = !!r;
    $('resumenConAjustes').hidden = !r;
    if (r) {
      const freq = { semanal: 'semanal', quincenal: 'quincenal', mensual: 'mensual' }[cfg.frecuencia] || '';
      $('resumenPeriodoTxt').textContent = 'Periodo ' + freq + ': ' + fechaCorta(p.ini) + ' – ' + fechaCorta(p.fin - 1);
      $('rGastado').textContent = dinero(r.gastado);
      $('rRestante').textContent = dinero(r.restante);
      $('rRestante').classList.toggle('negativo', r.restante < 0);
      $('rDias').textContent = String(r.dias);
      $('rDiario').textContent = dinero(r.diarioSugerido);
      $('rPct').textContent = Math.round(r.pct * 100) + ' %';
      $('rBarra').style.width = Math.min(100, r.pct * 100) + '%';
      $('rBarra').classList.toggle('alerta', r.pct >= 0.8);
      $('rIngresoTxt').textContent = 'Ingreso de ' + dinero(cfg.ingreso || 0) + '. Tu siguiente ingreso llega el ' +
        new Date(p.fin).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }) + '.';
    } else {
      $('resumenPeriodoTxt').textContent = 'Lo que llevas gastado y lo que te queda.';
    }

    // Por categoría (del periodo si hay ajustes; si no, de todo el historial)
    const base = p ? gastos.filter(g => g.fecha >= p.ini && g.fecha < p.fin) : gastos;
    $('catAlcance').textContent = p ? 'Este periodo' : 'Todo el historial';
    const porCat = Resumen.totalPorCategoria(base);
    const total = Object.values(porCat).reduce((a, b) => a + b, 0);
    $('porCategoria').innerHTML = CATEGORIAS.slice().sort((a, b) => (porCat[b] || 0) - (porCat[a] || 0)).map(c => {
      const v = porCat[c] || 0;
      const pct = total > 0 ? v / total * 100 : 0;
      return `<div class="barra-fila" style="--c:${CAT[c].color}">
        <div class="barra-top"><span><span class="dot"></span>${c}</span><span>${dinero(v)} · ${Math.round(pct)} %</span></div>
        <div class="barra-fondo"><div class="barra-relleno" style="width:${pct.toFixed(1)}%"></div></div>
      </div>`;
    }).join('');

    // Promedio semanal y recomendación
    const a = Resumen.avisoSemanal(gastos);
    $('promSemanal').textContent = gastos.length ? dinero(a.promedioGeneral) : '—';
    $('persSemana').textContent = gastos.length ? 'En Personales llevas ' + dinero(a.personalesSemana) + ' esta semana.' : 'Registra gastos para calcular tu promedio.';
    $('recomendacion').textContent = gastos.length ? a.mensaje : 'La recomendación compara tu semana con tus semanas anteriores.';
  }

  function pintarTiempos() {
    const t = DB.tiempos();
    $('tiempoRegistro').textContent = t.length >= 3
      ? 'Registras un gasto en ' + (t.reduce((a, b) => a + b, 0) / t.length).toFixed(1) + ' s en promedio'
      : '';
  }

  function pintarTodo() {
    const gastos = DB.gastos(), cfg = DB.config();
    pintarLista(gastos);
    pintarKPIs(gastos);
    pintarResumen(gastos, cfg);
    pintarTiempos();
  }

  /* ---------- Exportar ---------- */
  function exportar() {
    const gastos = DB.gastos();
    if (!gastos.length) { toast('No hay gastos para exportar.'); return; }
    const blob = new Blob(['﻿' + DB.csv(gastos)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gastos-cucei-' + hoyISO() + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }

  /* ---------- Foto del ticket ---------- */
  let urlPreview = null;
  function quitarPreview() {
    if (urlPreview) { URL.revokeObjectURL(urlPreview); urlPreview = null; }
    $('previewFoto').removeAttribute('src');
    $('bloquePreview').hidden = true;
  }
  async function leerFoto(e) {
    const f = e.target.files[0];
    if (!f) return;
    quitarPreview();
    urlPreview = URL.createObjectURL(f);
    $('previewFoto').src = urlPreview;
    $('bloquePreview').hidden = false;
    estado('Buscando el TOTAL del ticket… puede tardar unos segundos.');
    try {
      const r = await Foto.leerTicket(f);
      if (r.monto == null) estado('No encontré la línea TOTAL. Revisa la foto y escribe el monto.', 'error');
      else { $('monto').value = r.monto; actualizarCompartido(); estado('TOTAL detectado: ' + dinero(r.monto) + '. Revisa y guarda.', 'ok'); }
    } catch (err) { estado(err.message, 'error'); }
    e.target.value = '';
  }

  /* ---------- Inicio ---------- */
  function iniciar() {
    crearCategorias();
    limpiarFormulario();

    // Navegación
    document.querySelectorAll('[data-vista]').forEach(b => b.addEventListener('click', () => mostrarVista(b.dataset.vista)));
    document.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => mostrarVista(b.dataset.ir)));

    // Tema
    $('btnTema').addEventListener('click', () => {
      const nuevo = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = nuevo;
      try { localStorage.setItem('tema', nuevo); } catch (e) { /* sin almacenamiento */ }
    });

    // Formulario
    ['compartido', 'persona', 'porcentaje', 'monto'].forEach(id =>
      $(id).addEventListener(id === 'compartido' ? 'change' : 'input', actualizarCompartido));
    $('form').addEventListener('focusin', () => { if (!inicioForm && editId === null) inicioForm = Date.now(); });
    $('form').addEventListener('submit', guardar);
    $('btnCancelar').addEventListener('click', () => { limpiarFormulario(); estado(''); });

    // Lista: editar y borrar
    $('lista').addEventListener('click', e => {
      const btn = e.target.closest('button');
      const fila = e.target.closest('.fila');
      if (!btn || !fila) return;
      const id = Number(fila.dataset.id);
      if (btn.classList.contains('editar')) editarGasto(id);
      if (btn.classList.contains('borrar')) borrarGasto(id);
    });
    ['fBuscar', 'fCategoria', 'fPeriodo'].forEach(id => $(id).addEventListener('input', () => pintarLista(DB.gastos())));
    $('btnExportar').addEventListener('click', exportar);
    $('btnExportar2').addEventListener('click', exportar);

    // Ajustes
    const cfg = DB.config();
    $('ingreso').value = cfg.ingreso || '';
    $('frecuencia').value = cfg.frecuencia || 'quincenal';
    $('siguiente').value = cfg.siguiente || '';
    $('formAjustes').addEventListener('submit', e => {
      e.preventDefault();
      if (!$('siguiente').value) { $('estadoAjustes').textContent = 'Elige la fecha de tu siguiente ingreso.'; return; }
      DB.guardarConfig({ ingreso: parseFloat($('ingreso').value) || 0, frecuencia: $('frecuencia').value, siguiente: $('siguiente').value });
      $('estadoAjustes').textContent = 'Ajustes guardados.';
      toast('Ajustes guardados.');
      pintarTodo();
    });

    // Borrar todo: dos toques para confirmar y opción de deshacer
    let confirmarHasta = 0;
    $('btnBorrarTodo').addEventListener('click', () => {
      const b = $('btnBorrarTodo');
      if (Date.now() > confirmarHasta) {
        confirmarHasta = Date.now() + 4000;
        b.classList.add('confirmar');
        b.textContent = 'Toca otra vez para confirmar';
        setTimeout(() => { b.classList.remove('confirmar'); b.textContent = 'Borrar todos los gastos'; }, 4000);
        return;
      }
      confirmarHasta = 0;
      const respaldo = DB.gastos();
      DB.borrarTodo();
      limpiarFormulario();
      b.classList.remove('confirmar');
      b.textContent = 'Borrar todos los gastos';
      pintarTodo();
      toast('Se borraron ' + respaldo.length + ' gastos.', { texto: 'Deshacer', alHacer: () => { DB._escribir('gastos', respaldo); pintarTodo(); } });
    });

    // Voz
    $('btnVoz').addEventListener('click', () => Voz.iniciar(
      texto => {
        const r = Voz.parsear(texto);
        if (r.monto != null) $('monto').value = r.monto;
        elegirCategoria(r.categoria);
        if (!$('nota').value) $('nota').value = texto.slice(0, 80);
        actualizarCompartido();
        estado('Entendí: “' + texto + '”. Revisa y guarda.', 'ok');
      },
      (msg, activo) => { if (msg) estado(msg); $('btnVoz').classList.toggle('escuchando', !!activo); }
    ));

    // Foto
    $('inputFoto').addEventListener('change', leerFoto);
    $('btnQuitarFoto').addEventListener('click', () => { quitarPreview(); estado(''); });

    // Atajo: Esc cancela la edición
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && editId !== null) { limpiarFormulario(); estado(''); } });

    mostrarVista(location.hash.slice(1) || 'gastos');
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
