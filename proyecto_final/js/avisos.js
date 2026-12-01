// Aviso preventivo al llegar al 80 % del ingreso del periodo (texto y notificación del sistema).
const Avisos = {
  // Texto del aviso, o null si todavía no se llega al 80 %
  texto80(resumen) {
    if (!resumen || resumen.pct < 0.8) return null;
    if (resumen.pct >= 1) return 'Ya gastaste todo tu ingreso del periodo.';
    return 'Llevas el ' + Math.round(resumen.pct * 100) + ' % de tu ingreso del periodo. Te quedan ' +
           Resumen.dinero(resumen.restante) + ' para ' + resumen.dias + (resumen.dias === 1 ? ' día.' : ' días.');
  },

  pedirPermiso() {
    try {
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    } catch (e) { /* sin notificaciones */ }
  },

  // Notificación del sistema, una sola vez por periodo
  notificar80(resumen) {
    const texto = this.texto80(resumen);
    if (!texto) return;
    const marca = 'aviso80-' + resumen.fin;
    try {
      if ('Notification' in window && Notification.permission === 'granted' && !localStorage.getItem(marca)) {
        new Notification('Gastos CUCEI', { body: texto });
        localStorage.setItem(marca, '1');
      }
    } catch (e) { /* sin notificaciones */ }
  }
};
