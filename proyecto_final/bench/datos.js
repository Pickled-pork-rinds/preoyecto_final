// Generador de datos de prueba reproducible (misma semilla = mismos datos).
const CATEGORIAS = ['Personales', 'Universidad', 'Transporte', 'Comidas', 'Médicos'];
const DIA = 86400000;
const INICIO = new Date(2026, 0, 1).getTime();   // 1 de enero de 2026
const DIAS = 365;

// Generador pseudoaleatorio mulberry32
function semilla(s) {
  let a = s >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// n gastos a lo largo de 2026: monto de $10 a $500, 20 % compartidos (tu parte entre 25 % y 75 %)
function generarGastos(n, s = 2026) {
  const r = semilla(s);
  const gastos = new Array(n);
  for (let i = 0; i < n; i++) {
    const comp = r() < 0.2;
    const d = new Date(INICIO);
    d.setDate(d.getDate() + Math.floor(r() * DIAS));
    d.setHours(7 + Math.floor(r() * 15), Math.floor(r() * 60));
    gastos[i] = {
      id: i,
      fecha: d.getTime(),
      monto: Math.round((10 + r() * 490) * 100) / 100,
      categoria: CATEGORIAS[Math.floor(r() * CATEGORIAS.length)],
      compartido: comp,
      porcentaje: comp ? 25 + Math.floor(r() * 51) : 100
    };
  }
  return gastos;
}

// q consultas [ini, fin) de 1 a 60 días, alineadas a medianoche (como semanas y periodos)
function generarConsultas(q, s = 99) {
  const r = semilla(s);
  const consultas = new Array(q);
  for (let i = 0; i < q; i++) {
    const largo = 1 + Math.floor(r() * 60);
    const inicio = Math.floor(r() * (DIAS - largo + 1));
    const a = new Date(INICIO); a.setDate(a.getDate() + inicio);
    const b = new Date(INICIO); b.setDate(b.getDate() + inicio + largo);
    consultas[i] = [a.getTime(), b.getTime()];
  }
  return consultas;
}

module.exports = { generarGastos, generarConsultas, semilla, DIA };
