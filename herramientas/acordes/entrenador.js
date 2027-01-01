/* Entrenador: suena un acorde y se contesta en dos pasos, primero el tipo y después la nota.
   En el teléfono se recuerdan sólo el nivel, las inversiones y las últimas respuestas de cada tipo,
   para repetir más lo que se confunde. No hay historial ni puntajes, a propósito. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var NIVELES = [
    ['maj', 'min'],
    ['maj', 'min', '7'],
    ['maj', 'min', '7', 'maj7', 'm7'],
    ['maj', 'min', '7', 'maj7', 'm7', 'dim', 'aug'],
    ['maj', 'min', '7', 'maj7', 'm7', 'dim', 'aug', 'm7b5']
  ];
  var SUENA = {
    maj: 'Abierto y estable.',
    min: 'Estable, pero más oscuro.',
    '7': 'Con tensión: pide resolver.',
    maj7: 'Abierto y suave, con un roce arriba.',
    m7: 'Oscuro pero blando, sin apuro.',
    dim: 'Apretado e inestable.',
    aug: 'Estirado, como suspendido.',
    m7b5: 'Oscuro e inestable, más lleno que el disminuido.'
  };
  var BAJO = { 3: 'la tercera', 4: 'la tercera', 6: 'la quinta', 7: 'la quinta', 10: 'la séptima', 11: 'la séptima' };

  var nivel = 0, actual = null, elegido = null, proximo = null;
  var bolsa = [], recientes = [], ultimos = [];
  var porTipo = {};   // tipo que sonó -> últimas respuestas dadas
  var CLAVE = 'acordes-entrenador-v1', MEMORIA = 12;
  var cuenta = { total: 0, tipo: 0, nota: 0 };

  NIVELES.forEach(function (ts, i) {
    var nombres = ts.map(function (t) { return Figuras.tipo(t).nombre; });
    var nuevos = i ? nombres.slice(NIVELES[i - 1].length) : nombres;
    $('nivel').add(new Option((i + 1) + ': ' + (i ? '+ ' : '') + nuevos.join(', '), i));
  });

  function azar(lista) { return lista[Math.floor(Math.random() * lista.length)]; }

  function boton(texto, clase, accion) {
    var b = document.createElement('button');
    b.className = 'boton ' + clase;
    b.textContent = texto;
    b.addEventListener('click', accion);
    return b;
  }

  function nombre(raiz, tipo) { return Figuras.NOTAS[raiz] + ' ' + Figuras.tipo(tipo).nombre; }

  // --- memoria

  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ nivel: nivel, inversiones: $('inversiones').checked, porTipo: porTipo }));
    } catch (e) { /* sin lugar o bloqueado: se sigue sin recordar */ }
  }

  function recordar() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(CLAVE)); } catch (e) { /* dañado o bloqueado */ }
    if (!d || typeof d !== 'object') d = {};
    nivel = NIVELES[d.nivel] ? Number(d.nivel) : 0;
    $('nivel').value = nivel;
    $('inversiones').checked = d.inversiones === true;
    Figuras.TIPOS.forEach(function (t) {
      var l = d.porTipo && d.porTipo[t.id];
      if (Array.isArray(l)) porTipo[t.id] = l.filter(function (x) { return Figuras.tipo(x); }).slice(-MEMORIA);
    });
  }

  function errores(t) {
    return (porTipo[t] || []).filter(function (x) { return x !== t; });
  }

  // La confusión más repetida del nivel, si pasó al menos tres veces.
  function confusion() {
    var mejor = null;
    NIVELES[nivel].forEach(function (t) {
      var n = {};
      errores(t).forEach(function (x) {
        n[x] = (n[x] || 0) + 1;
        if (n[x] >= 3 && (!mejor || n[x] > mejor.n)) mejor = { n: n[x], era: t, dijo: x };
      });
    });
    return mejor;
  }

  // --- qué acorde toca

  // Cada vuelta trae todos los tipos del nivel una vez, más una repetición del que más falla.
  // Así el reparto es casi parejo y no se puede acertar por costumbre.
  function sacarTipo() {
    if (!bolsa.length) {
      bolsa = NIVELES[nivel].slice();
      var peor = null, tasa = 0.25;
      bolsa.forEach(function (t) {
        var total = (porTipo[t] || []).length, mal = errores(t).length;
        if (total >= 4 && mal / total > tasa) { peor = t; tasa = mal / total; }
      });
      // Con dos tipos, repetir uno lo haría adivinable.
      if (peor && bolsa.length > 2) bolsa.push(peor);
    }
    return bolsa.splice(Math.floor(Math.random() * bolsa.length), 1)[0];
  }

  function sortear() {
    var t = sacarTipo(), opciones = [], intentos = 0;
    while (!opciones.length && intentos++ < 50) {
      opciones = Clips.buscar(Math.floor(Math.random() * 12), t, $('inversiones').checked)
        .filter(function (c) { return recientes.indexOf(c.a) === -1; });
    }
    var c = azar(opciones);
    recientes.push(c.a);
    if (recientes.length > 20) recientes.shift();
    return c;
  }

  // --- pantalla

  function avisar(texto) {
    $('aviso').textContent = texto || '';
    $('aviso').hidden = !texto;
  }

  function tocar(c) {
    avisar();
    return Sonido.tocar(c.a).catch(function () {
      avisar('No se pudo cargar el sonido. Revisá la conexión y tocá Escuchar de nuevo.');
    });
  }

  function mostrar(ids) {
    ['paso-tipo', 'veredicto-tipo', 'paso-nota', 'veredicto-nota', 'resultado'].forEach(function (id) {
      $(id).hidden = ids.indexOf(id) === -1;
    });
  }

  function veredicto(id, bien, texto) {
    $(id).className = 'veredicto ' + (bien ? 'bien' : 'mal');
    $(id).textContent = (bien ? '✓ Bien: ' : '✗ No: ') + texto;
  }

  function nueva() {
    actual = proximo || sortear();
    proximo = null;
    elegido = null;
    $('tipos').innerHTML = '';
    NIVELES[nivel].forEach(function (t) {
      $('tipos').appendChild(boton(Figuras.tipo(t).nombre, 'secundario', function () { responderTipo(t); }));
    });
    mostrar(['paso-tipo']);
  }

  // Cambió el nivel o las inversiones: descartar lo sorteado y volver a empezar la pregunta.
  function reiniciar() {
    Sonido.parar();
    guardar();
    bolsa = []; ultimos = []; actual = proximo = null;
    $('sugerencia').hidden = true;
    avisar();
    mostrar([]);
  }

  function responderTipo(t) {
    if (elegido) return;
    var bien = t === actual.t;
    elegido = t;
    porTipo[actual.t] = (porTipo[actual.t] || []).concat(t).slice(-MEMORIA);
    guardar();
    cuenta.total++;
    if (bien) cuenta.tipo++;
    ultimos.push(bien);
    if (ultimos.length > 20) ultimos.shift();
    veredicto('veredicto-tipo', bien, 'es ' + Figuras.tipo(actual.t).nombre + '.');
    mostrar(['veredicto-tipo', 'paso-nota']);
  }

  function responderNota(r) {
    // El aumentado es simétrico: sus tres notas pueden ser la fundamental.
    var bien = actual.t === 'aug' ? (r - actual.r + 12) % 4 === 0 : r === actual.r;
    if (bien) cuenta.nota++;
    veredicto('veredicto-nota', bien, 'la nota es ' + Figuras.NOTAS[bien ? r : actual.r] + '.');
    resultado(r, bien);
  }

  function resultado(nota, bienNota) {
    var raiz = bienNota ? nota : actual.r;   // sólo cambia en el aumentado
    $('titulo').textContent = nombre(raiz, actual.t);
    $('como-suena').textContent = SUENA[actual.t];
    $('inversion').hidden = actual.i === 0;
    $('inversion').textContent = 'La guitarra tocó una inversión: en el bajo está ' + (BAJO[actual.i] || '') +
      '. La figura de abajo va con la fundamental.';
    $('dibujo').innerHTML = Figuras.svg(raiz, actual.t, Figuras.trasteRaiz(raiz));

    $('comparar').innerHTML = '';
    var malTipo = elegido !== actual.t;
    // El correcto es la misma grabación de la pregunta; los otros, lo más parecido que haya.
    var sonado = actual;
    function comparar(r, t, c) {
      $('comparar').appendChild(boton('Escuchar ' + nombre(r, t), 'secundario', function () { tocar(c); }));
    }
    if (malTipo || !bienNota) comparar(raiz, sonado.t, sonado);
    if (malTipo) comparar(raiz, elegido, Clips.parecido(raiz, elegido, sonado));
    if (!bienNota) comparar(nota, sonado.t, Clips.parecido(nota, sonado.t, sonado));

    $('otra').hidden = !malTipo;
    if (malTipo) {
      $('otra-titulo').textContent = 'La que elegiste: ' + nombre(raiz, elegido);
      $('otra-dibujo').innerHTML = Figuras.svg(raiz, elegido, Figuras.trasteRaiz(raiz));
    }

    $('marcador').textContent = 'En esta sesión: tipo ' + cuenta.tipo + ' de ' + cuenta.total +
      ', nota ' + cuenta.nota + ' de ' + cuenta.total + '.';
    var c = confusion();
    if (c) {
      $('marcador').textContent += ' Últimamente, cuando suena ' + Figuras.tipo(c.era).nombre +
        ' solés decir ' + Figuras.tipo(c.dijo).nombre + '.';
    }
    var aciertos = ultimos.filter(Boolean).length;
    $('sugerencia').hidden = !(ultimos.length === 20 && aciertos >= 18 && nivel < NIVELES.length - 1);
    mostrar(['veredicto-tipo', 'veredicto-nota', 'resultado']);

    // Dejar bajado el próximo, para que no haya espera.
    proximo = sortear();
    Sonido.cargar(proximo.a).catch(function () {});
  }

  // --- eventos

  Figuras.NOTAS.forEach(function (n, r) {
    $('notas').appendChild(boton(n, 'secundario', function () { responderNota(r); }));
  });
  $('escuchar').addEventListener('click', function () {
    if (!actual) nueva();
    tocar(actual);
  });
  $('siguiente').addEventListener('click', function () {
    nueva();
    tocar(actual);
    window.scrollTo(0, 0);
  });
  $('referencia').addEventListener('click', function () { tocar(Clips.tipico(0, 'maj')); });
  $('nivel').addEventListener('change', function () { nivel = Number($('nivel').value); reiniciar(); });
  $('inversiones').addEventListener('change', reiniciar);
  $('subir').addEventListener('click', function () {
    nivel++;
    $('nivel').value = nivel;
    reiniciar();
    window.scrollTo(0, 0);
  });

  recordar();
  Clips.cargar().then(function () { $('escuchar').disabled = false; }).catch(function () {
    avisar('No se pudo cargar la lista de sonidos. Revisá la conexión y recargá la página.');
  });
})();
