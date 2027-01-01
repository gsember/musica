/* Lista de acordes grabados. Cada uno: a archivo, r fundamental (0 = Do), t tipo,
   i semitonos entre la fundamental y el bajo (0 = fundamental en el bajo), n notas MIDI. */
var Clips = (function () {
  'use strict';
  var todos = [];

  function cargar() {
    return fetch('clips.json').then(function (r) {
      if (!r.ok) throw new Error('No se pudo cargar la lista de sonidos');
      return r.json();
    }).then(function (d) { todos = d; });
  }

  function buscar(raiz, tipo, conInversiones) {
    return todos.filter(function (c) {
      return c.r === raiz && c.t === tipo && (conInversiones || c.i === 0);
    });
  }

  // El de registro medio, con la fundamental en el bajo.
  function tipico(raiz, tipo) {
    return buscar(raiz, tipo).sort(function (a, b) {
      return Math.abs(a.n[0] - 52) - Math.abs(b.n[0] - 52);
    })[0];
  }

  // Qué nota del acorde está en el bajo: 0 fundamental, 1 tercera, 2 quinta, 3 séptima.
  function inversion(c) { return c.i === 0 ? 0 : c.i < 5 ? 1 : c.i < 9 ? 2 : 3; }
  function forma(c) { return c.a.split('/').pop().split('_')[0]; }

  // El que más se parece a otro: misma inversión, misma forma en la guitarra y altura cercana.
  // Así, al comparar, cambia lo que se pregunta y no la octava.
  function parecido(raiz, tipo, otro) {
    function distancia(c) {
      return (inversion(c) === inversion(otro) ? 0 : 20) + (forma(c) === forma(otro) ? 0 : 4) +
        Math.abs(c.n[0] - otro.n[0]) + Math.abs(c.n[c.n.length - 1] - otro.n[otro.n.length - 1]);
    }
    return buscar(raiz, tipo, true).sort(function (a, b) { return distancia(a) - distancia(b); })[0];
  }

  return { cargar: cargar, buscar: buscar, tipico: tipico, parecido: parecido };
})();
