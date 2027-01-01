/* Carga y reproducción de los acordes. Cada MP3 se baja una sola vez, cuando hace falta. */
var Sonido = (function () {
  'use strict';
  var JUNTOS = 0.56;   // guitarra y bajo a la vez, sin saturar
  var ESPERA = 10000;   // lo máximo que se espera un archivo antes de avisar, en milisegundos
  var ctx = null, cache = {}, actual = null, pedido = 0;

  function contexto() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }

  function cargar(ruta) {
    if (!cache[ruta]) {
      var bajada = fetch(ruta).then(function (r) {
        if (!r.ok) throw new Error('No se pudo bajar ' + ruta);
        return r.arrayBuffer();
      }).then(function (b) {
        return new Promise(function (ok, mal) { contexto().decodeAudioData(b, ok, mal); });
      });
      // Si la conexión se cuelga, avisar y dejar que se pueda volver a pedir.
      cache[ruta] = Promise.race([bajada, new Promise(function (ok, mal) {
        setTimeout(function () { mal(new Error('Tardó demasiado: ' + ruta)); }, ESPERA);
      })]);
      cache[ruta].catch(function () { delete cache[ruta]; });
    }
    return cache[ruta];
  }

  function parar() {
    if (!actual) return;
    var t = ctx.currentTime;
    actual.g.gain.setValueAtTime(actual.nivel, t);
    actual.g.gain.linearRampToValueAtTime(0, t + 0.04);
    actual.fs.forEach(function (f) { f.stop(t + 0.05); });
    actual = null;
  }

  // Baja las rutas y las arranca con preparar(fuente, ganancia, i, t), que ubica cada una en el
  // tiempo. Si mientras tanto se pide otra cosa, suena solamente lo último.
  function lanzar(rutas, nivel, preparar) {
    var mio = ++pedido;
    contexto();
    parar();   // ya mismo: si lo nuevo tarda en cargar, que no siga sonando lo de la pregunta anterior
    return Promise.all(rutas.map(cargar)).then(function (bufs) {
      if (mio !== pedido) return;
      var g = ctx.createGain(), t = ctx.currentTime;
      g.gain.setValueAtTime(nivel, t);
      g.connect(ctx.destination);
      var este = actual = { g: g, nivel: nivel, fs: bufs.map(function (buf, i) {
        var f = ctx.createBufferSource();
        f.buffer = buf;
        preparar(f, g, i, t);
        return f;
      }) };
      este.fs[este.fs.length - 1].onended = function () { if (actual === este) actual = null; };
    });
  }

  // Una ruta, o varias para que suenen juntas.
  function tocar(rutas) {
    rutas = [].concat(rutas);
    return lanzar(rutas, rutas.length > 1 ? JUNTOS : 1, function (f, g, i, t) {
      f.connect(g);
      f.start(t);
    });
  }

  // Una después de otra: cada una dura `pausa` segundos, menos la última, que suena entera.
  // pausa puede ser una lista, con lo que dura cada una.
  function seguidos(rutas, pausa) {
    var inicio = [0];
    rutas.forEach(function (r, i) { inicio.push(inicio[i] + (Array.isArray(pausa) ? pausa[i] || 0 : pausa)); });
    return lanzar(rutas, 1, function (f, g, i, t) {
      var corte = ctx.createGain(), fin = t + inicio[i + 1];
      if (i < rutas.length - 1) {
        corte.gain.setValueAtTime(1, fin - 0.08);
        corte.gain.linearRampToValueAtTime(0, fin);
      }
      f.connect(corte);
      corte.connect(g);
      f.start(t + inicio[i]);
      if (i < rutas.length - 1) f.stop(fin + 0.01);
    });
  }

  return { tocar: tocar, seguidos: seguidos, parar: parar, cargar: cargar, contexto: contexto, JUNTOS: JUNTOS };
})();
