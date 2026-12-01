// Ejecutar: node tests/algoritmos.test.js
const assert = require('assert');
const R = require('../js/resumen.js');
const V = require('../js/voz.js');
const F = require('../js/foto.js');

const dia = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();

// Semanas: lunes 2026-10-26 y lunes 2026-11-02
const g = [
  { monto: 100, categoria: 'Comidas', fecha: dia(2026, 10, 27) },
  { monto: 50, categoria: 'Personales', fecha: dia(2026, 10, 29) },
  { monto: 150, categoria: 'Personales', fecha: dia(2026, 11, 3) },
];
assert.deepStrictEqual(R.totalPorCategoria(g), { Comidas: 100, Personales: 200 });
assert.strictEqual(R.promedioSemanal(g), 150);                 // 300 / 2 semanas
assert.strictEqual(R.promedioSemanal([]), 0);
assert.strictEqual(R.inicioSemana(dia(2026, 11, 1)), R.inicioSemana(dia(2026, 10, 26))); // domingo cae en la semana del lunes 26

const hoy = new Date(2026, 10, 3, 12);
const cfg = { ingreso: 1000, frecuencia: 'semanal', siguiente: '2026-11-06' };
const r = R.resumenPeriodo(g, cfg, hoy);
assert.strictEqual(r.dias, 3);
assert.strictEqual(r.gastado, 150);                            // periodo 30-oct a 6-nov
assert.strictEqual(r.restante, 850);

const a = R.avisoSemanal(g, hoy);
assert.strictEqual(a.personalesSemana, 150);
assert.ok(a.mensaje.includes('más que tu promedio'));          // 150 > 50 * 1.2
assert.ok(R.recomendar(40, 50).includes('dentro de tu promedio'));
assert.ok(R.recomendar(10, 0).includes('Aún no'));

// Voz
assert.deepStrictEqual(V.parsear('gasté 80 pesos en tacos'), { monto: 80, categoria: 'Comidas', nota: 'gasté 80 pesos en tacos' });
assert.strictEqual(V.parsear('pagué 12.50 de camión').monto, 12.5);
assert.strictEqual(V.parsear('pagué 12.50 de camión').categoria, 'Transporte');
assert.strictEqual(V.parsear('compré medicina por 1,200').monto, 1200);
assert.strictEqual(V.parsear('algo raro').monto, null);
assert.strictEqual(V.parsear('algo raro').categoria, 'Personales');

// Foto
assert.strictEqual(F.extraerTotal('Tacos 45.00\nSUBTOTAL 90.00\nTOTAL $ 104.40'), 104.4);
assert.strictEqual(F.extraerTotal('Café 30,00\nPan 12,50'), 30);
assert.strictEqual(F.extraerTotal('nada'), null);

// Foto: total
assert.strictEqual(F.extraerTotal('ARTICULO 1,200.00\nTOTAL $1,234.50'), 1234.5);
assert.strictEqual(F.extraerTotal('TOTAL 1.234,50'), 1234.5);
assert.strictEqual(F.extraerTotal('TOTAL $104'), 104);
assert.strictEqual(F.extraerTotal('TOTAL\n$ 87.50'), 87.5);
assert.strictEqual(F.extraerTotal('T0TAL $ 1O4.4O'), 104.4);
assert.strictEqual(F.extraerTotal('TOTAL 104 .40'), 104.4);
assert.strictEqual(F.extraerTotal('Pan 20.00\nTOTAL 20.00\nEFECTIVO 500.00\nCAMBIO 480.00'), 20);
assert.strictEqual(F.extraerTotal('Pan 20.00\nLeche 25.50\nEFECTIVO 100.00\nCAMBIO 54.50'), 25.5);
assert.strictEqual(F.extraerTotal('TOTAL DE ARTICULOS: 3\nTOTAL $ 120.00'), 120);
assert.strictEqual(F.extraerTotal('TOTAL 104.40\nPAGO TOTAL 104.40\nTOTAL IVA 14.40'), 104.4);
assert.strictEqual(F.extraerTotal('COCA 7501055300075 18.00\nTOTAL 18.00'), 18);
assert.strictEqual(F.extraerTotal(''), null);

// Foto: fecha (hoy simulado: 17-nov-2026)
const hoyT = new Date(2026, 10, 17, 12);
assert.strictEqual(F.extraerFecha('Fecha: 15/11/2026 14:32', hoyT), '2026-11-15');
assert.strictEqual(F.extraerFecha('15-nov-2026', hoyT), '2026-11-15');
assert.strictEqual(F.extraerFecha('15 de noviembre de 2026', hoyT), '2026-11-15');
assert.strictEqual(F.extraerFecha('11/15/2026', hoyT), '2026-11-15');   // formato mes/día
assert.strictEqual(F.extraerFecha('25/12/2026', hoyT), null);           // futura
assert.strictEqual(F.extraerFecha('01/01/2020', hoyT), null);           // demasiado vieja
assert.strictEqual(F.extraerFecha('31/02/2026', hoyT), null);           // no existe
assert.strictEqual(F.extraerFecha('Hora 12.30.45', hoyT), null);

// Foto: comercio y categoría
assert.strictEqual(F.extraerComercio('OXXO SA DE CV\nAV. HIDALGO 123\nTOTAL 20.00'), 'Oxxo');
assert.strictEqual(F.extraerComercio('*** TICKET ***\nFARMACIAS GUADALAJARA, S.A. DE C.V.\nRFC XAXX010101000'), 'Farmacias Guadalajara');
assert.strictEqual(F.extraerComercio('12345\n6789'), null);
assert.strictEqual(F.adivinarCategoria('FARMACIAS GUADALAJARA\nCAFE 30.00'), 'Médicos');   // manda el encabezado
assert.strictEqual(F.adivinarCategoria('OXXO\nTOTAL 20.00'), 'Comidas');
assert.strictEqual(F.adivinarCategoria('PEMEX\nMAGNA 20 L'), 'Transporte');
assert.strictEqual(F.adivinarCategoria('PAPELERIA EL ESTUDIANTE'), 'Universidad');
assert.strictEqual(F.adivinarCategoria('TIENDA\nAGUASCALIENTES'), 'Personales');
assert.deepStrictEqual(F.analizarTicket('OXXO SA DE CV\n15/11/2026 14:32\nPAN 22.50\nTOTAL $ 22.50\nEFECTIVO 50.00', hoyT),
  { monto: 22.5, comercio: 'Oxxo', fecha: '2026-11-15', categoria: 'Comidas' });

// Foto: ticket real de Sam's Club (texto del OCR) y variantes de comas/puntos
const ticketSams = [
  'saiisciub', 'NUEVA WAL MART DE MEXICO S DE RL DE CV', 'NEXTENGO 78 STA. CRUZ ACAYUCAN 02770',
  'AZCAPOTZALCO MEX CDMX RFC. NWM9709244W4', 'UNIDAD SAMS VALLARTA', 'AV. VALLARTA # 5455 COL. CD. GRANJA',
  '981000288 MM LECHE DES $ 294.627', '254784 30PZ HUEVO $ 74.68T', 'eu Promocion Especial $ ~19.44',
  'AJUSTE,AL CLIENTE$ 1,054.70', 'he TOTAL ® 1,054.70', 'CARNET $ 1,054.70', '> CAMBIO $ 0.00',
  'fF UN MIL CINOUENTA Y CUATRO PESOS 70/100', 'IMPORTE: 1,054.70', 'IVA 16.0% $ 4.41 $ 0.71'].join('\n');
assert.deepStrictEqual(F.analizarTicket(ticketSams, hoyT),
  { monto: 1054.7, comercio: "Sam's Club", fecha: null, categoria: 'Comidas' });
assert.strictEqual(F.extraerTotal('TOTAL $ 1.054.70'), 1054.7);   // coma leída como punto
assert.strictEqual(F.extraerTotal('TOTAL $ 1,054,70'), 1054.7);   // punto decimal leído como coma
assert.strictEqual(F.extraerTotal('TOTAL $ 1 054.70'), 1054.7);   // miles separados con espacio

// Gasto compartido: solo cuenta tu porcentaje
const c = [{ monto: 300, categoria: 'Comidas', fecha: dia(2026, 11, 3), compartido: true, persona: 'Ana', porcentaje: 40 },
           { monto: 100, categoria: 'Comidas', fecha: dia(2026, 11, 3) }];
assert.strictEqual(R.parte(c[0]), 120);
assert.strictEqual(R.parte(c[1]), 100);
assert.deepStrictEqual(R.totalPorCategoria(c), { Comidas: 220 });
assert.strictEqual(R.promedioSemanal(c), 220);

console.log('Todas las pruebas pasaron');
