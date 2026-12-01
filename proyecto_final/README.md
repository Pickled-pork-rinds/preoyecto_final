# Gastos CUCEI

App web para que los estudiantes de CUCEI registren sus gastos en segundos y sepan cuánto les queda hasta su siguiente ingreso.

Proyecto final de **Análisis de Algoritmos** (2026B), equipo **Pickled Pork Rinds**. 

- App publicada: https://preoyectofinal.vercel.app/
- Página del proyecto (reporte, resultados y evidencias): `proyecto.html`
- Reporte: `docs/Reporte_Final_Gastos_CUCEI.pdf` y `.docx`

No usa cuentas, no pide datos bancarios y no necesita instalación. Todo se guarda en el navegador de cada dispositivo (localStorage).

## Qué hace

- **Registro de gastos** (pantalla principal): monto, categoría (Personales, Universidad, Transporte, Comidas, Médicos), fecha y nota. Se puede editar y borrar, con opción de deshacer.
- **Gasto compartido:** con quién y qué porcentaje pagas; todos los cálculos cuentan solo tu parte.
- **Dictado por voz:** “gasté 80 pesos en tacos” llena el monto y la categoría para confirmar.
- **Foto del ticket:** muestra la vista previa y lee con OCR solo la línea TOTAL.
- **Lista:** agrupada por día, con búsqueda, filtros por categoría y periodo, totales y exportación a CSV.
- **Resumen:** gastado, restante, días al siguiente ingreso, gasto diario sugerido, total por categoría, promedio semanal y recomendación.
- **Aviso** al llegar al 80 % del ingreso del periodo.
- Tema claro y oscuro.

## Algoritmos

La consulta central es “¿cuánto gasté entre dos fechas?”. Se comparan tres estrategias (`js/estrategias.js`):

| Estrategia | Técnica | Preparar | Consultar |
| --- | --- | --- | --- |
| E1 · Recorrido lineal | Fuerza bruta | O(1) | O(n) |
| E2 · Ordenar + búsqueda binaria | Divide y vencerás | O(n log n) | O(log n) |
| E3 · Tabla acumulada por día | Programación dinámica | O(n + D) | O(1) |

La app usa E1: con cientos de gastos y unas 6 consultas por pantalla es la más rápida. E2 y E3 convienen con muchas consultas sobre los mismos datos. Los detalles y las mediciones están en `proyecto.html` y en el reporte.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | La app: Gastos, Resumen y Ajustes |
| `proyecto.html` | Página pública con el reporte, resultados y evidencias |
| `css/styles.css` | Estilos (colores neutros, tema claro y oscuro) |
| `js/db.js` | Guardado en localStorage: agregar, editar, borrar, restaurar, CSV |
| `js/resumen.js` | Algoritmo base: total por categoría, promedio semanal, periodo, recomendación |
| `js/estrategias.js` | Las tres estrategias de consulta por rango |
| `js/avisos.js` | Aviso del 80 % y notificación |
| `js/voz.js` | Dictado por voz |
| `js/foto.js` | Lectura de la línea TOTAL del ticket (Tesseract.js) |
| `js/app.js` | Interfaz: formularios, lista, filtros, edición |
| `tests/` | Pruebas automáticas |
| `bench/` | Generador de datos con semilla y mediciones |
| `resultados/` | Resultados de las mediciones (JSON y CSV) |
| `img/` | Gráficas y capturas usadas en la página y el reporte |
| `docs/` | Reporte en PDF y Word |
| `vercel.json`, `.gitignore`, `package.json` | Configuración |

## Pruebas y mediciones

Con Node.js instalado:

```bash
npm test        # pruebas del algoritmo base, voz, foto y estrategias
npm run bench   # mediciones; tarda unos 2 minutos y guarda resultados/
```

## Subir a Vercel

1. Sube esta carpeta a un repositorio de GitHub. Los archivos deben quedar en las rutas de la tabla de arriba (`js/`, `css/`, etc.), porque `index.html` los busca ahí.
2. En vercel.com: Add New > Project > importa el repositorio. Si la app está en una subcarpeta del repositorio, indícala en **Root Directory**.
3. Framework Preset: **Other**. Build Command y Output Directory: vacíos. Deploy.

La voz y la cámara necesitan HTTPS, que Vercel ya da.

## Limitaciones

- El dictado funciona en Chrome, Edge y Safari, pero no en Firefox. Los montos deben decirse en cifras.
- El lector de tickets descarga Tesseract.js desde un CDN la primera vez y falla con fotos borrosas o arrugadas.
- Los gastos solo existen en el navegador donde se registraron; no se sincronizan entre dispositivos.

## Equipo

- Juan Manuel Murillo López
- Erin Fernando Cuellar Gonzalez
- Brian Ulises Vazquez Hernandez
- Francisco Javier Quintero Magaña
