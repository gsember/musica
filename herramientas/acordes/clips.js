/* Lista de acordes grabados. Cada uno: a archivo, r fundamental (0 = Do), t tipo,
   i semitonos entre la fundamental y el bajo (0 = fundamental en el bajo), n notas MIDI. */
var Clips = (function () {
  'use strict';
  var todos = [];

  function cargar() {
    return fetch('clips.json?v=2').then(function (r) {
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

  // Altura de la fundamental, aunque el acorde esté invertido.
  function altura(c) { return c.n[0] - c.i; }

  // Lo máximo que se puede correr una comparación, en semitonos. Con más, la diferencia
  // de octava confunde: un La y un Si vecinos no pueden sonar a diez semitonos.
  var CERCA = 8;

  // El más parecido a otro: primero que esté cerca, después la misma inversión y la misma forma.
  function parecido(raiz, tipo, otro) {
    function distancia(c) {
      var d = Math.abs(altura(c) - altura(otro));
      return (d > CERCA ? 100 : 0) + (inversion(c) === inversion(otro) ? 0 : 20) + d +
        (forma(c) === forma(otro) ? 0 : 0.5);
    }
    return buscar(raiz, tipo, true).sort(function (a, b) { return distancia(a) - distancia(b); })[0];
  }

  // Grabaciones de una nota en un tipo, agrupadas por altura e inversión. Sólo los grupos donde también
  // están todos los otros tipos. El aumentado es simétrico y no tiene inversiones: se le pide sólo la altura.
  function lugares(raiz, tipos, conInversiones, tipo) {
    function clave(c) { return altura(c) + '/' + inversion(c); }
    var grupos = {};
    tipos.forEach(function (t) {
      buscar(raiz, t, conInversiones).forEach(function (c) {
        var g = grupos[clave(c)] = grupos[clave(c)] || { alto: altura(c) };
        (g[t] = g[t] || []).push(c);
      });
    });
    return Object.keys(grupos).map(function (k) { return grupos[k]; }).filter(function (g) {
      return g[tipo] && tipos.every(function (t) {
        return g[t] || (t === 'aug' && buscar(raiz, t).some(function (c) { return altura(c) === g.alto; }));
      });
    }).map(function (g) { return g[tipo]; });
  }

  // ¿Se puede comparar con cualquier respuesta posible sin cambiar de octava?
  function comparable(c, tipos) {
    return tipos.every(function (t) {
      for (var r = 0; r < 12; r++) {
        if (Math.abs(altura(parecido(r, t, c)) - altura(c)) > CERCA) return false;
      }
      return true;
    });
  }

  // Las mismas fundamentales en el bajo (trastes de la cuerda Mi), con los mismos saltos:
  // si la guitarra sube, el bajo sube. Toda la línea se corre de octava junta si no entra.
  function trastes(clips) {
    var casa = Figuras.trasteRaiz(clips[0].r), lineas = [casa, casa - 12, casa + 12].map(function (base) {
      return clips.map(function (c) { return base + altura(c) - altura(clips[0]); });
    });
    return lineas.filter(function (l) {
      return l.every(function (t) { return t >= 0 && t <= Figuras.ULTIMO; });
    })[0] || lineas[0];
  }

  return { lugares: lugares, trastes: trastes, cargar: cargar, buscar: buscar, tipico: tipico, parecido: parecido, comparable: comparable };
})();
