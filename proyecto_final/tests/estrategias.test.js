// Ejecutar: node tests/estrategias.test.js
// Comprueba que las tres estrategias dan el mismo resultado que el recorrido lineal.
const assert = require('assert');
const E = require('../js/estrategias.js');
const { generarGastos, generarConsultas } = require('../bench/datos.js');

const [lineal, binaria, tabla] = E.ESTRATEGIAS;
const dia = (y, m, d, h = 0) => new Date(y, m - 1, d, h).getTime();
const cerca = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a));
let casos = 0;

function igualesEn(gastos, consultas, etiqueta) {
  const datos = E.ESTRATEGIAS.map(s => s.preparar(gastos));
  for (const [ini, fin] of consultas) {
    const esperado = lineal.consultar(datos[0], ini, fin);
    E.ESTRATEGIAS.forEach((s, k) => {
      const obtenido = s.consultar(datos[k], ini, fin);
      assert.ok(cerca(obtenido, esperado), `${etiqueta}: ${s.nombre} dio ${obtenido}, se esperaba ${esperado}`);
    });
    casos++;
  }
}

// 1. Ejemplo pequeño calculado a mano (incluye un gasto compartido al 50 %)
const ejemplo = [
  { fecha: dia(2026, 11, 9, 13), monto: 100, compartido: false, porcentaje: 100 },
  { fecha: dia(2026, 11, 10, 9), monto: 40, compartido: false, porcentaje: 100 },
  { fecha: dia(2026, 11, 11, 20), monto: 60, compartido: true, porcentaje: 50 },
  { fecha: dia(2026, 11, 13, 12), monto: 25, compartido: false, porcentaje: 100 },
  { fecha: dia(2026, 11, 16, 8), monto: 80, compartido: false, porcentaje: 100 },
  { fecha: dia(2026, 11, 18, 18), monto: 120, compartido: false, porcentaje: 100 }
];
E.ESTRATEGIAS.forEach(s => {
  const d = s.preparar(ejemplo);
  assert.strictEqual(s.consultar(d, dia(2026, 11, 9), dia(2026, 11, 16)), 195, s.nombre + ' semana del 9');   // 100+40+30+25
  assert.strictEqual(s.consultar(d, dia(2026, 11, 16), dia(2026, 11, 23)), 200, s.nombre + ' semana del 16'); // 80+120
  assert.strictEqual(s.consultar(d, dia(2026, 11, 1), dia(2026, 12, 1)), 395, s.nombre + ' noviembre');
  assert.strictEqual(s.consultar(d, dia(2026, 11, 12), dia(2026, 11, 13)), 0, s.nombre + ' día sin gastos');
  assert.strictEqual(s.consultar(d, dia(2026, 11, 13), dia(2026, 11, 14)), 25, s.nombre + ' un solo día');
  assert.strictEqual(s.consultar(d, dia(2026, 10, 1), dia(2026, 10, 31)), 0, s.nombre + ' antes del primer gasto');
  assert.strictEqual(s.consultar(d, dia(2027, 1, 1), dia(2027, 2, 1)), 0, s.nombre + ' después del último gasto');
  assert.strictEqual(s.consultar(d, dia(2026, 11, 16), dia(2026, 11, 9)), 0, s.nombre + ' rango invertido');
  assert.strictEqual(s.consultar(d, dia(2026, 11, 16), dia(2026, 11, 16)), 0, s.nombre + ' rango vacío');
  casos += 9;
});

// 2. Lista vacía y un solo gasto
E.ESTRATEGIAS.forEach(s => {
  assert.strictEqual(s.consultar(s.preparar([]), dia(2026, 1, 1), dia(2027, 1, 1)), 0, s.nombre + ' lista vacía');
  const uno = s.preparar([ejemplo[0]]);
  assert.strictEqual(s.consultar(uno, dia(2026, 11, 9), dia(2026, 11, 10)), 100, s.nombre + ' un gasto');
  casos += 2;
});

// 3. Varios gastos el mismo día y en los bordes del intervalo (medianoche exacta)
const bordes = [
  { fecha: dia(2026, 3, 1, 0), monto: 10, compartido: false, porcentaje: 100 },
  { fecha: dia(2026, 3, 1, 23) + 59 * 60000, monto: 20, compartido: false, porcentaje: 100 },
  { fecha: dia(2026, 3, 2, 0), monto: 40, compartido: true, porcentaje: 25 }
];
E.ESTRATEGIAS.forEach(s => {
  const d = s.preparar(bordes);
  assert.strictEqual(s.consultar(d, dia(2026, 3, 1), dia(2026, 3, 2)), 30, s.nombre + ' bordes del día');
  assert.strictEqual(s.consultar(d, dia(2026, 3, 2), dia(2026, 3, 3)), 10, s.nombre + ' medianoche exacta');
  casos += 2;
});

// 4. Cambio de horario: la tabla por día no debe perder ni duplicar días
const largo = [];
for (let k = 0; k < 400; k++) largo.push({ fecha: dia(2026, 1, 1, 12) + k * E.DIA, monto: 1, compartido: false, porcentaje: 100 });
igualesEn(largo, [[dia(2026, 1, 1), dia(2027, 1, 1)], [dia(2026, 3, 1), dia(2026, 5, 1)], [dia(2026, 10, 20), dia(2026, 11, 10)]], 'horario');

// 5. Datos aleatorios: mismo resultado en las tres estrategias
for (const n of [0, 1, 10, 500, 5000]) {
  igualesEn(generarGastos(n, 7 + n), generarConsultas(300, 11 + n), 'aleatorio n=' + n);
}

// 6. Búsqueda binaria auxiliar
assert.strictEqual(E.cotaInferior(new Float64Array([1, 3, 3, 5]), 3), 1);
assert.strictEqual(E.cotaInferior(new Float64Array([1, 3, 3, 5]), 6), 4);
assert.strictEqual(E.cotaInferior(new Float64Array([]), 1), 0);
casos += 3;

console.log('Pruebas de estrategias: ' + casos + ' casos correctos');
