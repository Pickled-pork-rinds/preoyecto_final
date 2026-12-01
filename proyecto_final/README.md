# Gastos CUCEI

App web para que los estudiantes de licenciatura de CUCEI controlen sus gastos: registrar un gasto en pocos segundos, ver cuánto se ha gastado y cuánto queda hasta el siguiente ingreso, y recibir el promedio semanal con una recomendación.

Proyecto final de **Análisis de Algoritmos** (2026B), equipo **Pickled Pork Rinds**.

No usa cuentas, no pide datos bancarios y no necesita instalación. Todo se guarda en el navegador de cada dispositivo (localStorage).

Página publicada: https://preoyectofinal.vercel.app/

## Qué hace

- **Registro de gastos:** monto, categoría (Personales, Universidad, Transporte, Comidas, Médicos), fecha (hoy por defecto; no puede ser futura) y nota opcional. La lista permite borrar gastos.
- **Gasto compartido:** se marca con quién se comparte y qué porcentaje paga el usuario. Todos los cálculos cuentan solo su parte.
- **Ajustes:** ingreso del periodo, frecuencia (semanal, quincenal o mensual) y fecha del siguiente ingreso.
- **Resumen:** gastado, restante, días al siguiente ingreso, gasto diario sugerido y total por categoría.
- **Promedio semanal y recomendación:** compara lo gastado en Personales esta semana contra el promedio de las semanas anteriores.
- **Avisos:** alerta al llegar al 80 % del ingreso del periodo.
- **Dictado por voz:** por ejemplo, "gasté 80 pesos en tacos" llena el monto y la categoría para confirmar.
- **Foto de ticket:** con OCR lee el total (ignora subtotal, efectivo y cambio), el comercio, la fecha y sugiere una categoría. Todo se llena en el formulario para confirmar o corregir.

## Algoritmo base

`totalPorCategoria` y `promedioSemanal` recorren la lista de gastos una sola vez, con una tabla hash y un conjunto, así que ambas son **O(n)** en tiempo. El espacio es O(k) con k categorías y O(s) con s semanas distintas.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | Pantallas: Inicio, Agregar, Resumen y Ajustes |
| `css/styles.css` | Estilos |
| `js/db.js` | Guardado en localStorage: gastos, ajustes y tiempos de registro |
| `js/resumen.js` | Algoritmos del resumen, promedio semanal y recomendación |
| `js/avisos.js` | Tarjeta de aviso semanal y alerta del 80 % |
| `js/voz.js` | Dictado por voz y extracción de monto y categoría |
| `js/foto.js` | Lectura del ticket con Tesseract.js: total, comercio, fecha y categoría sugerida |
| `js/app.js` | Navegación, formularios y pintado de pantallas |
| `tests/algoritmos.test.js` | Pruebas de las funciones, con `node tests/algoritmos.test.js` |
| `vercel.json`, `.gitignore` | Configuración de despliegue |

## Subir a Vercel

1. Sube esta carpeta a un repositorio de GitHub (`git init`, `git add .`, `git commit`, `git push`).
2. En vercel.com: Add New > Project > importa el repositorio.
3. Framework Preset: **Other**. Build Command y Output Directory: vacíos. Deploy.

Alternativa: `npx vercel` dentro de esta carpeta y `npx vercel --prod`.

La voz y la cámara necesitan HTTPS, que Vercel ya da.

## Limitaciones

- El dictado funciona en Chrome, Edge y Safari, pero no en Firefox. Los números deben salir en dígitos: "mil quinientos" no se entiende.
- El lector de tickets descarga Tesseract.js desde un CDN la primera vez que se usa, y falla con fotos borrosas o arrugadas. La categoría y la fecha son sugerencias: conviene revisarlas antes de guardar.
- Los gastos solo existen en el navegador donde se registraron; no se sincronizan entre dispositivos.

## Equipo

- Juan Manuel Murillo López
- Erin Fernando Cuellar Gonzalez
- Brian Ulises Vazquez Hernandez
- Francisco Javier Quintero Magaña
