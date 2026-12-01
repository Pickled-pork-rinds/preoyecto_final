// Datos de la app. Todo se guarda en el localStorage del navegador (por dispositivo).
const CATEGORIAS = ['Personales', 'Universidad', 'Transporte', 'Comidas', 'Médicos'];

const DB = {
  _leer(clave, defecto) {
    try { const v = JSON.parse(localStorage.getItem(clave)); return v == null ? defecto : v; }
    catch (e) { return defecto; }
  },
  _escribir(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) { /* sin almacenamiento */ }
  },

  // Normaliza un gasto: monto numérico, compartido con persona y porcentaje (1–99) o 100 % propio
  _armar({ monto, categoria, nota, compartido, persona, porcentaje, fecha }, id) {
    const comp = !!compartido;
    return {
      id, monto: Number(monto), categoria, nota: (nota || '').trim(), fecha: fecha || Date.now(),
      compartido: comp, persona: comp ? (persona || '').trim() : '', porcentaje: comp ? Number(porcentaje) : 100
    };
  },

  gastos() { return this._leer('gastos', []); },

  agregar(datos) {
    const gasto = this._armar(datos, Date.now() + Math.random());
    this._escribir('gastos', this.gastos().concat(gasto));
    return gasto;
  },

  actualizar(id, datos) {
    const lista = this.gastos().map(g => (g.id === id ? this._armar(datos, id) : g));
    this._escribir('gastos', lista);
  },

  borrar(id) {
    const lista = this.gastos();
    const borrado = lista.find(g => g.id === id) || null;
    this._escribir('gastos', lista.filter(g => g.id !== id));
    return borrado;
  },

  // Para "Deshacer" después de borrar
  restaurar(gasto) { if (gasto) this._escribir('gastos', this.gastos().concat(gasto)); },

  borrarTodo() { this._escribir('gastos', []); },

  config() { return this._leer('config', { ingreso: 0, frecuencia: 'quincenal', siguiente: '' }); },
  guardarConfig(c) { this._escribir('config', c); },

  // Evidencia: cuánto tarda registrar un gasto (segundos)
  tiempos() { return this._leer('tiempos', []); },
  guardarTiempo(seg) { this._escribir('tiempos', this.tiempos().concat(seg).slice(-50)); },

  // CSV con separador coma; los textos van entre comillas
  csv(gastos) {
    const q = s => '"' + String(s).replace(/"/g, '""') + '"';
    const fecha = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const filas = [['fecha', 'categoria', 'monto', 'tu_parte', 'compartido_con', 'porcentaje', 'nota']];
    gastos.slice().sort((a, b) => a.fecha - b.fecha).forEach(g => {
      const parte = g.compartido ? g.monto * g.porcentaje / 100 : g.monto;
      filas.push([fecha(g.fecha), q(g.categoria), g.monto.toFixed(2), parte.toFixed(2), q(g.persona || ''), g.porcentaje, q(g.nota || '')]);
    });
    return filas.map(f => f.join(',')).join('\n');
  }
};

if (typeof module !== 'undefined') module.exports = { DB, CATEGORIAS };
