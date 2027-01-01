/* Carga y reproducción de los acordes. Cada MP3 se baja una sola vez, cuando hace falta. */
var Sonido = (function () {
  'use strict';
  var ctx = null, cache = {}, actual = null, pedido = 0;

  function contexto() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function cargar(ruta) {
    if (!cache[ruta]) {
      cache[ruta] = fetch(ruta).then(function (r) {
        if (!r.ok) throw new Error('No se pudo bajar ' + ruta);
        return r.arrayBuffer();
      }).then(function (b) {
        return new Promise(function (ok, mal) { contexto().decodeAudioData(b, ok, mal); });
      });
      cache[ruta].catch(function () { delete cache[ruta]; });
    }
    return cache[ruta];
  }

  function parar() {
    if (!actual) return;
    var t = ctx.currentTime;
    actual.g.gain.setValueAtTime(1, t);
    actual.g.gain.linearRampToValueAtTime(0, t + 0.04);
    actual.f.stop(t + 0.05);
    actual = null;
  }

  // Si se piden varios seguidos, suena solamente el último.
  function tocar(ruta) {
    var mio = ++pedido;
    contexto();
    return cargar(ruta).then(function (buf) {
      if (mio !== pedido) return;
      parar();
      var f = ctx.createBufferSource(), g = ctx.createGain();
      f.buffer = buf;
      f.connect(g); g.connect(ctx.destination);
      f.start();
      var este = actual = { f: f, g: g };
      f.onended = function () { if (actual === este) actual = null; };
    });
  }

  return { tocar: tocar, parar: parar, cargar: cargar };
})();
