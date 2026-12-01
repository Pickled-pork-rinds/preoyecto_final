// Ejecutar: node bench/comparar.js
// Mide las tres estrategias con datos sembrados y guarda los resultados en resultados/.
//
// Experimento A (escala): n gastos y q consultas de rango; se mide preparar, consultar y total.
// Experimento B (uso real en la app): cada vez que se pinta la pantalla los datos pueden haber
//   cambiado, así que se prepara de nuevo y se hacen 6 consultas (periodo, semana actual y 4 previas).
const fs = require('fs');
const os = require('os');
const path = require('path');
const E = require('../js/estrategias.js');
const { generarGastos, generarConsultas } = require('./datos.js');

const ahora = () => Number(process.hrtime.bigint()) / 1e6;   // milisegundos
const mediana = xs => { const s = xs.slice().sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

function correr(estrategia, gastos, consultas) {
  const t0 = ahora();
  const datos = estrategia.preparar(gastos);
  const t1 = ahora();
  let suma = 0;
  for (let i = 0; i < consultas.length; i++) suma += estrategia.consultar(datos, consultas[i][0], consultas[i][1]);
  const t2 = ahora();
  return { preparar: t1 - t0, consultar: t2 - t1, total: t2 - t0, suma };
}

// Calentamiento del compilador JIT para que la primera medición no salga inflada
const calentar = generarGastos(20000, 1), consultasCal = generarConsultas(2000, 2);
for (let k = 0; k < 5; k++) E.ESTRATEGIAS.forEach(s => correr(s, calentar, consultasCal));

// ---------------- Experimento A ----------------
const N = [1000, 10000, 100000, 1000000];
const Q = [1, 10, 100, 1000];
const filasA = [];
console.log('Experimento A: n gastos, q consultas (mediana en ms)\n');
console.log('n'.padStart(9), 'q'.padStart(6), ...E.ESTRATEGIAS.map(s => s.clave.padStart(12)));
for (const n of N) {
  const gastos = generarGastos(n, 2026);
  for (const q of Q) {
    const consultas = generarConsultas(q, 99);
    const fila = { n, q };
    const sumas = [];
    for (const s of E.ESTRATEGIAS) {
      const prueba = correr(s, gastos, consultas);
      const reps = prueba.total > 400 ? 3 : prueba.total > 50 ? 5 : 9;
      const corridas = [prueba];
      for (let r = 1; r < reps; r++) corridas.push(correr(s, gastos, consultas));
      fila[s.clave] = {
        preparar: mediana(corridas.map(c => c.preparar)),
        consultar: mediana(corridas.map(c => c.consultar)),
        total: mediana(corridas.map(c => c.total)),
        repeticiones: reps
      };
      sumas.push(prueba.suma);
    }
    // Las tres estrategias deben responder lo mismo
    const iguales = sumas.every(x => Math.abs(x - sumas[0]) <= 1e-6 * Math.max(1, Math.abs(sumas[0])));
    if (!iguales) throw new Error(`Resultados distintos en n=${n}, q=${q}: ${sumas.join(', ')}`);
    fila.verificado = true;
    filasA.push(fila);
    console.log(String(n).padStart(9), String(q).padStart(6), ...E.ESTRATEGIAS.map(s => fila[s.clave].total.toFixed(3).padStart(12)));
  }
}

// Tiempo por consulta (con muchas consultas para que la medición sea estable)
const porConsulta = [];
for (const n of N) {
  const gastos = generarGastos(n, 2026);
  const fila = { n };
  for (const s of E.ESTRATEGIAS) {
    const q = s.clave === 'lineal' ? Math.max(50, Math.min(5000, Math.round(5e7 / n))) : 100000;
    const consultas = generarConsultas(q, 5);
    const datos = s.preparar(gastos);
    const tiempos = [];
    for (let r = 0; r < 5; r++) {
      const t0 = ahora();
      let suma = 0;
      for (let i = 0; i < q; i++) suma += s.consultar(datos, consultas[i][0], consultas[i][1]);
      tiempos.push((ahora() - t0) / q);
      if (suma < 0) console.log(suma);
    }
    fila[s.clave] = mediana(tiempos) * 1000;   // microsegundos por consulta
  }
  porConsulta.push(fila);
}

// ---------------- Experimento B ----------------
const NB = [100, 365, 1000];
const filasB = [];
for (const n of NB) {
  const gastos = generarGastos(n, 77);
  const consultas = generarConsultas(6, 13);
  const fila = { n, consultas: 6 };
  for (const s of E.ESTRATEGIAS) {
    const pintadas = 20000;
    const tiempos = [];
    for (let r = 0; r < 5; r++) {
      const t0 = ahora();
      let suma = 0;
      for (let k = 0; k < pintadas; k++) suma += correr(s, gastos, consultas).suma;
      tiempos.push((ahora() - t0) / pintadas);
      if (suma < 0) console.log(suma);
    }
    fila[s.clave] = mediana(tiempos) * 1000;   // microsegundos por pintada
  }
  filasB.push(fila);
}

// Punto de cruce: desde cuántas consultas conviene preparar (E2 o E3) en lugar de recorrer (E1)
const cruce = N.map(n => {
  const fila = filasA.find(f => f.n === n && f.q === 1000);
  const pc = porConsulta.find(f => f.n === n);
  const out = { n };
  for (const clave of ['binaria', 'tabla']) {
    const ahorro = (pc.lineal - pc[clave]) / 1000;           // ms que ahorra cada consulta
    out[clave] = ahorro > 0 ? Math.max(1, Math.ceil(fila[clave].preparar / ahorro)) : null;
  }
  return out;
});

const entorno = {
  fecha: new Date().toISOString(),
  node: process.version,
  sistema: `${os.type()} ${os.release()} (${os.arch()})`,
  procesador: (os.cpus()[0] || {}).model || 'desconocido',
  nucleos: os.cpus().length,
  memoriaGB: Math.round(os.totalmem() / 1e9),
  zonaHoraria: Intl.DateTimeFormat().resolvedOptions().timeZone
};

const salida = { entorno, estrategias: E.ESTRATEGIAS.map(s => ({ clave: s.clave, nombre: s.nombre, tecnica: s.tecnica })), escala: filasA, porConsulta, usoApp: filasB, cruce };
const dir = path.join(__dirname, '..', 'resultados');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'mediciones.json'), JSON.stringify(salida, null, 2));

const csv = ['n,q,estrategia,preparar_ms,consultar_ms,total_ms,repeticiones'];
filasA.forEach(f => E.ESTRATEGIAS.forEach(s => {
  const m = f[s.clave];
  csv.push([f.n, f.q, s.clave, m.preparar.toFixed(4), m.consultar.toFixed(4), m.total.toFixed(4), m.repeticiones].join(','));
}));
fs.writeFileSync(path.join(dir, 'mediciones.csv'), csv.join('\n') + '\n');
fs.writeFileSync(path.join(dir, 'uso_app.csv'), ['n,consultas,' + E.ESTRATEGIAS.map(s => s.clave + '_us').join(',')]
  .concat(filasB.map(f => [f.n, f.consultas, ...E.ESTRATEGIAS.map(s => f[s.clave].toFixed(3))].join(','))).join('\n') + '\n');

console.log('\nMicrosegundos por consulta:');
porConsulta.forEach(f => console.log(String(f.n).padStart(9), ...E.ESTRATEGIAS.map(s => f[s.clave].toFixed(3).padStart(12))));
console.log('\nUso en la app (microsegundos por pintada, 6 consultas):');
filasB.forEach(f => console.log(String(f.n).padStart(9), ...E.ESTRATEGIAS.map(s => f[s.clave].toFixed(3).padStart(12))));
console.log('\nCruce (consultas desde las que conviene preparar):', JSON.stringify(cruce));
console.log('\nEntorno:', JSON.stringify(entorno));
console.log('Resultados guardados en resultados/');
