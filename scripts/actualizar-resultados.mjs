// Descarga los resultados de Primitiva y Bonoloto de los últimos días y los guarda en resultados.json.
// Usa el mismo servicio que el widget oficial de "Resultados en tu web" de Loterías y Apuestas del Estado.
import { readFile, writeFile } from 'node:fs/promises';
const DIAS = 21, JUEGOS = { LAPR: [1, 4, 6], BONO: [0, 1, 2, 3, 4, 5, 6] };
const clave = d => d.toISOString().slice(0, 10).replace(/-/g, '');
let datos = { sorteos: {} };
try { datos = JSON.parse(await readFile('resultados.json', 'utf8')); } catch {}
let nuevos = 0, fallos = 0;
for (const [juego, dias] of Object.entries(JUEGOS)) {
  for (let i = 0; i < DIAS; i++) {
    const d = new Date(); d.setUTCDate(d.getUTCDate() - i);
    if (!dias.includes(d.getUTCDay())) continue;
    const k = `${juego}-${clave(d)}`;
    if (datos.sorteos[k]) continue;
    try {
      const r = await fetch(`https://www.loteriasyapuestas.es/servicios/fechav3?game_id=${juego}&fecha_sorteo=${clave(d)}`,
        { headers: { 'User-Agent': 'Mozilla/5.0 (MiBoleto; uso personal)', 'Accept': 'application/json' } });
      if (!r.ok) { fallos++; console.log(k, 'HTTP', r.status); continue; }
      const j = await r.json();
      if (Array.isArray(j) && j[0] && j[0].combinacion && (j[0].escrutinio || []).length) { datos.sorteos[k] = j[0]; nuevos++; console.log(k, j[0].combinacion); }
    } catch (e) { fallos++; console.log(k, 'error', e.message); }
    await new Promise(r => setTimeout(r, 400));
  }
}
// Quedarse solo con los últimos 100 días (el plazo de cobro es de 3 meses)
const corte = clave(new Date(Date.now() - 100 * 864e5));
for (const k of Object.keys(datos.sorteos)) if (k.split('-')[1] < corte) delete datos.sorteos[k];
const fechas = Object.keys(datos.sorteos).map(k => k.split('-')[1]).sort();
if (fechas.length) { const f = fechas.at(-1); datos.actualizado = `${f.slice(0, 4)}-${f.slice(4, 6)}-${f.slice(6)}T23:00:00`; }
await writeFile('resultados.json', JSON.stringify(datos));
console.log(`Nuevos: ${nuevos}. Fallos: ${fallos}.`);
if (fallos && !nuevos && !fechas.length) process.exit(1);
