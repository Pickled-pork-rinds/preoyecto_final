// Tres estrategias para la misma consulta: "¿cuánto gasté entre la fecha `ini` y la fecha `fin`?"
// (intervalo [ini, fin), con ini y fin a medianoche, como los periodos y semanas de la app).
// Cada estrategia tiene dos pasos: preparar(gastos) una vez y consultar(datos, ini, fin) muchas veces.
// Funciones puras: se prueban y se miden con Node (tests/ y bench/).
(function (root) {
  const DIA = 86400000;

  // Lo que paga el usuario: en un gasto compartido, solo su porcentaje
  const parte = g => (g.compartido ? g.monto * (g.porcentaje / 100) : g.monto);

  // Número de día local (sin horas), estable aunque cambie el horario de verano
  function numeroDia(ms) {
    const d = new Date(ms);
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DIA);
  }

  // Primera posición i con arr[i] >= x (búsqueda binaria). O(log n)
  function cotaInferior(arr, x) {
    let lo = 0, hi = arr.length;
    while (lo < hi) {
      const mitad = (lo + hi) >>> 1;
      if (arr[mitad] < x) lo = mitad + 1; else hi = mitad;
    }
    return lo;
  }

  // ---------------------------------------------------------------
  // E1 · Fuerza bruta: recorrido lineal
  // Preparar O(1) · Consultar O(n) · Agregar un gasto O(1) · Memoria extra O(1)
  // ---------------------------------------------------------------
  const recorridoLineal = {
    clave: 'lineal',
    nombre: 'Recorrido lineal',
    tecnica: 'Fuerza bruta',
    preparar(gastos) { return gastos; },
    consultar(gastos, ini, fin) {
      let total = 0;
      for (let i = 0; i < gastos.length; i++) {
        const g = gastos[i];
        if (g.fecha >= ini && g.fecha < fin) total += parte(g);
      }
      return total;
    }
  };

  // ---------------------------------------------------------------
  // E2 · Divide y vencerás: ordenar por fecha + sumas acumuladas + búsqueda binaria
  // Preparar O(n log n) · Consultar O(log n) · Agregar un gasto O(n) · Memoria extra O(n)
  // ---------------------------------------------------------------
  const busquedaBinaria = {
    clave: 'binaria',
    nombre: 'Ordenar + búsqueda binaria',
    tecnica: 'Divide y vencerás',
    preparar(gastos) {
      const ordenados = gastos.slice().sort((a, b) => a.fecha - b.fecha);   // O(n log n)
      const n = ordenados.length;
      const fechas = new Float64Array(n);
      const acumulado = new Float64Array(n + 1);                             // acumulado[i] = suma de los primeros i
      for (let i = 0; i < n; i++) {
        fechas[i] = ordenados[i].fecha;
        acumulado[i + 1] = acumulado[i] + parte(ordenados[i]);
      }
      return { fechas, acumulado };
    },
    consultar({ fechas, acumulado }, ini, fin) {
      const a = cotaInferior(fechas, ini);   // primer gasto con fecha >= ini
      const b = cotaInferior(fechas, fin);   // primer gasto con fecha >= fin
      return b > a ? acumulado[b] - acumulado[a] : 0;
    }
  };

  // ---------------------------------------------------------------
  // E3 · Programación dinámica: tabla acumulada por día
  // T[d] = total gastado antes del día d (se construye con T[d+1] = T[d] + gastoDelDia[d])
  // Preparar O(n + D) · Consultar O(1) · Agregar un gasto O(D) · Memoria extra O(D)
  // D = días entre el primer y el último gasto. Solo responde rangos de días completos.
  // ---------------------------------------------------------------
  const tablaPorDia = {
    clave: 'tabla',
    nombre: 'Tabla acumulada por día',
    tecnica: 'Programación dinámica',
    preparar(gastos) {
      const n = gastos.length;
      if (!n) return { primerDia: 0, tabla: new Float64Array(1) };
      const dias = new Int32Array(n);
      let min = Infinity, max = -Infinity;
      for (let i = 0; i < n; i++) {
        const d = numeroDia(gastos[i].fecha);
        dias[i] = d;
        if (d < min) min = d;
        if (d > max) max = d;
      }
      const D = max - min + 1;
      const tabla = new Float64Array(D + 1);
      for (let i = 0; i < n; i++) tabla[dias[i] - min + 1] += parte(gastos[i]);   // gasto de cada día
      for (let d = 1; d <= D; d++) tabla[d] += tabla[d - 1];                      // subproblemas: acumulado
      return { primerDia: min, tabla };
    },
    consultar({ primerDia, tabla }, ini, fin) {
      const D = tabla.length - 1;
      const limitar = x => (x < 0 ? 0 : x > D ? D : x);
      const a = limitar(numeroDia(ini) - primerDia);
      const b = limitar(numeroDia(fin) - primerDia);
      return b > a ? tabla[b] - tabla[a] : 0;
    }
  };

  const ESTRATEGIAS = [recorridoLineal, busquedaBinaria, tablaPorDia];

  const API = { ESTRATEGIAS, recorridoLineal, busquedaBinaria, tablaPorDia, parte, numeroDia, cotaInferior, DIA };
  root.Estrategias = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
