/* Registro de rondas terminadas. Se guarda en el aparato y, si se conectó, también en un repositorio
   privado de GitHub, para sumar lo de todos los aparatos. Las rondas reiniciadas o abandonadas no llegan acá.
   Cada ronda: id, e (ejercicio), n (nivel, desde 1), b (bien a la primera), t (total), f (fecha), s (ya subida).
   De los niveles se recuerda el último elegido en cada ejercicio, con su fecha. */
var Registro = (function () {
  'use strict';
  var DATOS = 'acordes-rondas-v1', CLAVE = 'acordes-clave-github';
  var ARCHIVO = 'https://api.github.com/repos/gsember/musica-datos/contents/rondas.json';
  var EJERCICIOS = { nota: 'Nota', acorde: 'Acorde suelto', funcion: 'Función', progresion: 'Progresión' };
  var APRUEBA = 0.9;
  var enCurso = null, otraVez = false;

  // --- en el aparato

  // Lo que venga roto se descarta, sin perder el resto.
  function limpiar(d) {
    var ids = {}, limpio = { rondas: [], niveles: {} };
    if (!d || typeof d !== 'object') return limpio;
    (Array.isArray(d.rondas) ? d.rondas : []).forEach(function (r) {
      if (!r || typeof r.id !== 'string' || ids[r.id] || !EJERCICIOS[r.e] || !(r.n > 0) || !(r.t > 0) || !(r.b >= 0 && r.b <= r.t)) return;
      ids[r.id] = true;
      limpio.rondas.push({ id: r.id, e: r.e, n: r.n, b: r.b, t: r.t, f: String(r.f), s: r.s ? 1 : 0 });
    });
    Object.keys(EJERCICIOS).forEach(function (e) {
      var v = d.niveles && d.niveles[e];
      if (v && v.n > 0) limpio.niveles[e] = { n: v.n, f: String(v.f) };
    });
    return limpio;
  }

  function leer() {
    try { return limpiar(JSON.parse(localStorage.getItem(DATOS))); } catch (e) { return limpiar(null); }
  }

  function guardar(d) {
    try { localStorage.setItem(DATOS, JSON.stringify(d)); } catch (e) { /* sin lugar o bloqueado */ }
  }

  function anotar(e, nivel, bien, total) {
    var d = leer(), ahora = new Date();
    d.rondas.push({ id: ahora.getTime().toString(36) + Math.random().toString(36).slice(2, 8),
                    e: e, n: nivel, b: bien, t: total, f: ahora.toISOString(), s: 0 });
    guardar(d);
    return sincronizar();
  }

  function elegirNivel(e, nivel) {
    var d = leer();
    d.niveles[e] = { n: nivel, f: new Date().toISOString() };
    guardar(d);
    return sincronizar();
  }

  function nivel(e) { return leer().niveles[e] || null; }

  // --- cuentas

  function aprobada(r) { return r.b / r.t >= APRUEBA; }

  // Las rondas de un ejercicio, de la más vieja a la más nueva; nivel es opcional.
  function rondas(e, nivel) {
    return leer().rondas.filter(function (r) { return r.e === e && (!nivel || r.n === nivel); })
      .sort(function (a, b) { return a.f < b.f ? -1 : a.f > b.f ? 1 : 0; });
  }

  function resumen(e, nivel) {
    var l = rondas(e, nivel), mejor = null;
    l.forEach(function (r) { if (!mejor || r.b / r.t > mejor.b / mejor.t) mejor = r; });
    return { total: l.length, aprobadas: l.filter(aprobada).length, mejor: mejor,
             ultimas: l.slice(-5).map(function (r) { return r.b; }) };
  }

  // --- en GitHub

  function clave() { try { return localStorage.getItem(CLAVE) || ''; } catch (e) { return ''; } }

  function fallo(texto) { var e = new Error(texto); e.propio = true; return e; }

  function pedir(opciones) {
    opciones.headers = { Authorization: 'Bearer ' + clave() };
    opciones.cache = 'no-store';
    return fetch(ARCHIVO, opciones).then(function (r) {
      if (r.status === 401) throw fallo('GitHub no acepta la clave: está mal copiada o venció.');
      if (r.status === 403) throw fallo('La clave no tiene permiso para escribir en musica-datos.');
      return r;
    }, function () { throw fallo('No hay conexión con GitHub.'); });
  }

  // Suma las dos listas sin repetir. En los niveles vale el más nuevo.
  function juntar(aca, alla) {
    var subidas = {}, d = { rondas: alla.rondas.slice(), niveles: {} };
    d.rondas.forEach(function (r) { r.s = 1; subidas[r.id] = true; });
    aca.rondas.forEach(function (r) { if (!subidas[r.id]) { r.s = 0; d.rondas.push(r); } });
    Object.keys(EJERCICIOS).forEach(function (e) {
      var a = aca.niveles[e], b = alla.niveles[e];
      if (a || b) d.niveles[e] = !b || (a && a.f > b.f) ? a : b;
    });
    return d;
  }

  function intentar(vez) {
    var version, alla;
    return pedir({}).then(function (r) {
      if (r.status === 404) return null;   // todavía no existe el archivo
      if (!r.ok) throw fallo('GitHub contestó con un error (' + r.status + ').');
      return r.json();
    }).then(function (x) {
      version = x ? x.sha : undefined;
      try { alla = x ? JSON.parse(atob(x.content.replace(/\s/g, ''))) : null; } catch (e) {
        // No pisar algo que no se entiende.
        throw fallo('El archivo rondas.json de GitHub está dañado. No se tocó.');
      }
      alla = limpiar(alla);
      var d = juntar(leer(), alla);
      guardar(d);
      var faltan = d.rondas.some(function (r) { return !r.s; }) || Object.keys(d.niveles).some(function (e) {
        return !alla.niveles[e] || alla.niveles[e].f !== d.niveles[e].f;
      });
      if (!faltan && x) return;
      var texto = JSON.stringify({ niveles: d.niveles, rondas: d.rondas.map(function (r) {
        return { id: r.id, e: r.e, n: r.n, b: r.b, t: r.t, f: r.f };
      }) });
      return pedir({ method: 'PUT', body: JSON.stringify({ message: 'Rondas', content: btoa(texto), sha: version }) }).then(function (r) {
        // Otro aparato guardó en el medio: volver a leer y sumar.
        if ((r.status === 409 || r.status === 422) && vez < 4) return intentar(vez + 1);
        if (r.status === 404) throw fallo('La clave no tiene acceso a musica-datos.');
        if (!r.ok) throw fallo('GitHub no guardó los datos (' + r.status + ').');
        var subidas = {}, ahora = leer();
        d.rondas.forEach(function (x) { subidas[x.id] = true; });
        ahora.rondas.forEach(function (x) { if (subidas[x.id]) x.s = 1; });
        guardar(ahora);
      });
    });
  }

  // Devuelve una promesa con '' si salió bien o no hay clave, o con lo que pasó. De a una por vez.
  function sincronizar() {
    if (!clave()) return Promise.resolve('');
    if (enCurso) { otraVez = true; return enCurso; }
    enCurso = (function seguir() {
      otraVez = false;
      return intentar(1).then(function () { return otraVez ? seguir() : ''; });
    })().catch(function (e) {
      return e.propio ? e.message : 'No se pudo guardar en GitHub.';
    }).then(function (m) { enCurso = null; return m; });
    return enCurso;
  }

  function conectar(texto) {
    if (!/^[\x21-\x7e]+$/.test(texto)) return Promise.resolve('Eso no parece una clave: copiala de nuevo.');
    try { localStorage.setItem(CLAVE, texto); } catch (e) { return Promise.resolve('Este navegador no deja guardar la clave.'); }
    return sincronizar().then(function (m) {
      if (/clave/.test(m)) desconectar();   // no sirve: que no quede guardada
      return m;
    });
  }

  function desconectar() { try { localStorage.removeItem(CLAVE); } catch (e) { /* bloqueado */ } }

  function sinSubir() { return leer().rondas.filter(function (r) { return !r.s; }).length; }

  window.addEventListener('online', sincronizar);

  return { EJERCICIOS: EJERCICIOS, APRUEBA: APRUEBA, anotar: anotar, elegirNivel: elegirNivel, nivel: nivel,
           rondas: rondas, resumen: resumen, sincronizar: sincronizar, conectar: conectar, desconectar: desconectar,
           conectado: function () { return !!clave(); }, sinSubir: sinSubir };
})();
