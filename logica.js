/* Mi Boleto — lógica: leer el QR del resguardo, saber qué sorteos cubre y calcular premios.
   Funciona igual en el navegador y en Node (para las pruebas). */
(function (raiz) {
  'use strict';

  const MESES = { ENE: 0, FEB: 1, MAR: 2, ABR: 3, MAY: 4, JUN: 5, JUL: 6, AGO: 7, SEP: 8, OCT: 9, NOV: 10, DIC: 11 };
  const NOMBRE_MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const NOMBRE_DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

  // P= del QR → juego. Días de sorteo: 0 = domingo … 6 = sábado.
  const JUEGOS = {
    '1': { id: 'LAPR', nombre: 'La Primitiva', dias: [1, 4, 6] },
    '2': { id: 'BONO', nombre: 'Bonoloto', dias: [0, 1, 2, 3, 4, 5, 6] },
  };
  const NOMBRES_OTROS = { '3': 'El Gordo de la Primitiva', '4': 'Euromillones', '5': 'La Quiniela' };

  /* ---------- Lectura del QR ----------
     Ejemplo: A=1331602021614451455329125178816928;P=2;S=34814DIC26:7;W=1;.1=051314222931.2=071317273747;T=39430-0;R=3; */
  function leerQR(texto) {
    if (!texto || typeof texto !== 'string') throw new Error('QR vacío');
    texto = texto.trim();
    if (!/(^|;)P=\d+;/.test(texto) || !/(^|;)S=/.test(texto)) {
      throw new Error('NO_ES_BOLETO');
    }
    const campos = {};
    const apuestas = [];
    for (const trozo of texto.split(';')) {
      if (!trozo) continue;
      if (trozo.startsWith('.')) {
        // ".1=051314222931.2=071317273747" (pueden venir varias seguidas)
        const re = /\.(\d+)=(\d+)/g;
        let m;
        while ((m = re.exec(trozo))) apuestas.push({ linea: +m[1], numeros: partirNumeros(m[2]) });
        continue;
      }
      const i = trozo.indexOf('=');
      if (i > 0) campos[trozo.slice(0, i)] = trozo.slice(i + 1);
    }

    const juego = JUEGOS[campos.P];
    if (!juego) {
      const e = new Error('JUEGO_NO_SOPORTADO');
      e.juego = NOMBRES_OTROS[campos.P] || ('juego ' + campos.P);
      e.texto = texto;
      throw e;
    }

    const s = /^(\d+?)(\d{2})([A-Z]{3})(\d{2}):(\d+)$/.exec(campos.S || '');
    if (!s || !(s[3] in MESES)) throw new Error('FECHA_ILEGIBLE');
    const primera = new Date(2000 + +s[4], MESES[s[3]], +s[2]);
    const numSorteos = +s[5];

    if (!apuestas.length) throw new Error('SIN_APUESTAS');
    for (const a of apuestas) {
      if (a.numeros.length !== 6 || a.numeros.some(n => n < 1 || n > 49)) throw new Error('APUESTA_RARA');
    }

    let joker = null;
    if (campos.J && /^\d{7}$/.test(campos.J)) joker = campos.J;

    return {
      juego: juego.id,
      nombreJuego: juego.nombre,
      apuestas,
      reintegro: campos.R !== undefined ? +campos.R : null,
      joker,
      primerSorteo: +s[1],
      fechas: fechasDeSorteo(primera, numSorteos, juego.dias),
      codigo: campos.A || '',
      texto,
    };
  }

  function partirNumeros(cadena) {
    const out = [];
    for (let i = 0; i + 1 < cadena.length; i += 2) out.push(+cadena.slice(i, i + 2));
    return out;
  }

  function fechasDeSorteo(primera, cuantos, dias) {
    const out = [];
    const d = new Date(primera);
    let vueltas = 0;
    while (out.length < cuantos && vueltas < 400) {
      if (dias.includes(d.getDay())) out.push(new Date(d));
      d.setDate(d.getDate() + 1);
      vueltas++;
    }
    return out;
  }

  /* ---------- Resultados oficiales (formato del servicio de resultados de SELAE) ---------- */
  function leerResultado(r) {
    // "combinacion":"11 - 18 - 25 - 31 - 40 - 49 C(20) R(6)"
    const comb = String(r.combinacion || '');
    const numeros = (comb.split('C(')[0].match(/\d+/g) || []).map(Number);
    const c = /C\((\d+)\)/.exec(comb);
    const re = /R\((\d+)\)/.exec(comb);
    const categorias = {};
    for (const e of r.escrutinio || []) {
      categorias[e.categoria] = { tipo: String(e.tipo).trim(), premio: euros(e.premio), ganadores: +e.ganadores || 0 };
    }
    let joker = null;
    if (r.joker && r.joker.combinacion) {
      const cats = (r.escrutinio_joker || []).slice()
        .sort((a, b) => (+a.orden_escrutinio) - (+b.orden_escrutinio))
        .map(e => ({ tipo: String(e.tipo).trim(), premio: euros(e.premio) }));
      joker = { numero: String(r.joker.combinacion), categorias: cats };
    }
    return {
      numeros,
      complementario: c ? +c[1] : null,
      reintegro: re ? +re[1] : null,
      categorias,
      joker,
      listo: numeros.length === 6 && Object.keys(categorias).length > 0,
    };
  }

  function euros(v) {
    if (typeof v === 'number') return v;
    const n = parseFloat(String(v || '0').replace(/\./g, '').replace(',', '.'));
    return isNaN(n) ? 0 : n;
  }

  /* ---------- Comprobación de un boleto en un sorteo ---------- */
  function comprobarSorteo(boleto, resultado) {
    const res = leerResultado(resultado);
    const reintegroAcertado = boleto.reintegro !== null && boleto.reintegro === res.reintegro;
    const lineas = boleto.apuestas.map(a => {
      const aciertos = a.numeros.filter(n => res.numeros.includes(n));
      const tieneC = a.numeros.includes(res.complementario);
      const premios = [];
      const n = aciertos.length;
      let cat = null;
      if (boleto.juego === 'LAPR') {
        if (n === 6 && reintegroAcertado) cat = 1;
        else if (n === 6) cat = 2;
        else if (n === 5 && tieneC) cat = 3;
        else if (n === 5) cat = 4;
        else if (n === 4) cat = 5;
        else if (n === 3) cat = 6;
        if (cat) premios.push(premioDe(res, cat));
        if (reintegroAcertado && cat !== 1) premios.push(premioDe(res, 7, 'Reintegro'));
      } else {
        if (n === 6) cat = 1;
        else if (n === 5 && tieneC) cat = 2;
        else if (n === 5) cat = 3;
        else if (n === 4) cat = 4;
        else if (n === 3) cat = 5;
        if (cat) premios.push(premioDe(res, cat));
        if (reintegroAcertado) premios.push(premioDe(res, 6, 'Reintegro'));
      }
      const importe = premios.reduce((s, p) => s + p.importe, 0);
      return {
        linea: a.linea,
        numeros: a.numeros,
        aciertos,
        complementarioAcertado: tieneC && n === 5,
        premios,
        importe,
        pendienteDeImporte: premios.some(p => p.pendiente),
      };
    });

    let joker = null;
    if (boleto.joker && res.joker) {
      const a = boleto.joker, b = res.joker.numero;
      let ini = 0, fin = 0;
      while (ini < 7 && a[ini] === b[ini]) ini++;
      while (fin < 7 && a[6 - fin] === b[6 - fin]) fin++;
      const k = Math.max(ini, fin);
      const cat = k >= 1 ? res.joker.categorias[7 - k] : null;
      joker = { suyo: a, ganador: b, cifras: k, premio: cat ? { tipo: 'Joker ' + cat.tipo, importe: cat.premio } : null };
    }

    const total = lineas.reduce((s, l) => s + l.importe, 0) + (joker && joker.premio ? joker.premio.importe : 0);
    return { resultado: res, reintegroAcertado, lineas, joker, total };
  }

  function premioDe(res, cat, nombre) {
    const c = res.categorias[cat];
    if (!c) return { tipo: nombre || ('Categoría ' + cat), importe: 0, pendiente: true };
    return { tipo: nombre || c.tipo, importe: c.premio, pendiente: c.premio === 0 && c.ganadores === 0 };
  }

  /* ---------- Utilidades de fechas y texto ---------- */
  function claveFecha(d) {
    return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  }
  function fechaLarga(d) {
    return NOMBRE_DIA[d.getDay()] + ' ' + d.getDate() + ' de ' + NOMBRE_MES[d.getMonth()];
  }
  function dinero(n) {
    return n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  }
  function dineroHablado(n) {
    const e = Math.floor(n + 1e-9), c = Math.round((n - e) * 100);
    let t = e + (e === 1 ? ' euro' : ' euros');
    if (c) t += ' con ' + c + (c === 1 ? ' céntimo' : ' céntimos');
    return t;
  }

  // ¿A partir de qué hora se puede esperar el resultado de un sorteo? (los sorteos son sobre las 21:30–21:45)
  function sorteoYaCelebrado(fecha, ahora) {
    const limite = new Date(fecha);
    limite.setHours(22, 15, 0, 0);
    return (ahora || new Date()) >= limite;
  }

  const api = { leerQR, leerResultado, comprobarSorteo, claveFecha, fechaLarga, dinero, dineroHablado, sorteoYaCelebrado, euros, JUEGOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Logica = api;
})(typeof self !== 'undefined' ? self : this);
