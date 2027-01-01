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

  // elegido y notaElegida son las primeras respuestas: las que cuentan. Después se puede
  // seguir probando hasta acertar. resuelto: ya acertó el tipo y está buscando la nota.
  var nivel = 0, actual = null, elegido = null, notaElegida = null, resuelto = false, proximo = null;
  // Preguntas ya contestadas, para poder volver. pos: cuál se está viendo (null = la que está en curso).
  var hechas = [], pos = null, pendiente = null;
  var bolsa = [], recientes = [], ultimos = [];
  var porTipo = {};   // tipo que sonó -> últimas respuestas dadas
  var CLAVE = 'acordes-entrenador-v1', MEMORIA = 12;
  var cuenta = { total: 0, tipo: 0, notas: 0, nota: 0 };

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
        .filter(function (c) { return recientes.indexOf(c.a) === -1 && Clips.comparable(c, NIVELES[nivel]); });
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

  function tocar(c) { return sonar(c.a); }

  function sonar(rutas) {
    avisar();
    return Sonido.tocar(rutas).catch(function () {
      avisar('No se pudo cargar el sonido. Revisá la conexión y tocá Escuchar de nuevo.');
    });
  }

  function mostrar(ids) {
    ['paso-tipo', 'veredicto-tipo', 'paso-nota', 'veredicto-nota', 'resultado'].forEach(function (id) {
      $(id).hidden = ids.indexOf(id) === -1;
    });
  }

  function veredicto(id, texto, primero) {
    $(id).className = 'veredicto bien';
    $(id).textContent = '✓ ' + texto + (primero ? ' Primero dijiste ' + primero + '.' : '');
  }

  function nueva() {
    actual = proximo || sortear();
    proximo = null;
    elegido = notaElegida = null;
    resuelto = false;
    pos = null;
    pintarAnterior();
    $('tipos').innerHTML = '';
    NIVELES[nivel].forEach(function (t) {
      $('tipos').appendChild(boton(Figuras.tipo(t).nombre, 'secundario', function () { responderTipo(t, this); }));
    });
    [].forEach.call($('notas').children, function (b) { b.classList.remove('errado'); });
    mostrar(['paso-tipo']);
  }

  // Cambió el nivel o las inversiones: descartar lo sorteado y volver a empezar la pregunta.
  function reiniciar() {
    Sonido.parar();
    guardar();
    hechas = []; pos = pendiente = null;
    pintarAnterior();
    bolsa = []; ultimos = []; actual = proximo = null;
    $('sugerencia').hidden = true;
    avisar();
    mostrar([]);
  }

  // Suena lo que se eligió. Si no es, queda marcado y se sigue probando.
  function errar(b, id, texto, c, visibles) {
    b.classList.add('errado');
    $(id).className = 'veredicto mal';
    $(id).textContent = '✗ ' + texto + ' Escuchá la diferencia y probá otra vez.';
    mostrar(visibles);
    tocar(c);
  }

  function responderTipo(t, b) {
    if (!elegido) {
      elegido = t;
      porTipo[actual.t] = (porTipo[actual.t] || []).concat(t).slice(-MEMORIA);
      guardar();
      cuenta.total++;
      if (t === actual.t) cuenta.tipo++;
      ultimos.push(t === actual.t);
      if (ultimos.length > 20) ultimos.shift();
    }
    if (t !== actual.t) {
      errar(b, 'veredicto-tipo', 'No es ' + Figuras.tipo(t).nombre + '.',
        Clips.parecido(actual.r, t, actual), ['paso-tipo', 'veredicto-tipo']);
      return;
    }
    resuelto = true;
    decirTipo();
    mostrar(['veredicto-tipo', 'paso-nota']);
    contar();
    // Repetir el correcto sólo después de un error: que sea lo último que queda en el oído.
    if (elegido !== actual.t) tocar(actual);
  }

  function responderNota(r, b) {
    if (notaElegida === null) {
      notaElegida = r;
      cuenta.notas++;
      if (notaBien(r)) cuenta.nota++;
    }
    if (!notaBien(r)) {
      errar(b, 'veredicto-nota', 'No es ' + Figuras.NOTAS[r] + '.',
        Clips.parecido(r, actual.t, actual), ['veredicto-tipo', 'paso-nota', 'veredicto-nota']);
      return;
    }
    hechas.push({ clip: actual, tipo: elegido, nota: notaElegida });
    pos = hechas.length - 1;
    contar();
    resultado(notaElegida);
    if (!notaBien(notaElegida)) tocar(actual);

    // Dejar bajado el próximo, para que no haya espera.
    proximo = sortear();
    Sonido.cargar(proximo.a).catch(function () {});
  }

  // El aumentado es simétrico: sus tres notas pueden ser la fundamental.
  function notaBien(r) {
    return actual.t === 'aug' ? (r - actual.r + 12) % 4 === 0 : r === actual.r;
  }

  function decirTipo() {
    // La referencia va en el mismo tipo: así lo único que cambia es la nota.
    $('referencia').textContent = nombre(0, actual.t) + ' en guitarra';
    veredicto('veredicto-tipo', 'Es ' + Figuras.tipo(actual.t).nombre + '.',
      elegido !== actual.t && Figuras.tipo(elegido).nombre);
  }

  // --- volver a preguntas anteriores

  function pintarAnterior() {
    $('anterior').disabled = pos === null ? !hechas.length : pos === 0;
  }

  function ver(i) {
    if (pos === null) pendiente = { clip: actual, tipo: elegido, nota: notaElegida, resuelto: resuelto };
    pos = i;
    actual = hechas[i].clip;
    elegido = hechas[i].tipo;
    decirTipo();
    resultado(hechas[i].nota);
  }

  // Retoma la pregunta que había quedado a medias.
  function retomar() {
    actual = pendiente.clip;
    elegido = pendiente.tipo;
    notaElegida = pendiente.nota;
    resuelto = pendiente.resuelto;
    pendiente = pos = null;
    pintarAnterior();
    if (resuelto) decirTipo();
    mostrar(resuelto ? ['veredicto-tipo', 'paso-nota'] : ['paso-tipo']);
  }

  function contar() {
    $('marcador').textContent = 'Al primer intento: tipo ' + cuenta.tipo + '/' + cuenta.total +
      ' · nota ' + cuenta.nota + '/' + cuenta.notas;
    var c = confusion();
    $('confusion').textContent = c ? 'Últimamente, cuando suena ' + Figuras.tipo(c.era).nombre +
      ' solés decir ' + Figuras.tipo(c.dijo).nombre + '.' : '';
    var aciertos = ultimos.filter(Boolean).length;
    $('sugerencia').hidden = !(ultimos.length === 20 && aciertos >= 18 && nivel < NIVELES.length - 1);
  }

  function resultado(nota) {
    var bienNota = notaBien(nota);
    veredicto('veredicto-nota', 'La nota es ' + Figuras.NOTAS[bienNota ? nota : actual.r] + '.',
      !bienNota && Figuras.NOTAS[nota]);
    var raiz = bienNota ? nota : actual.r;   // sólo cambia en el aumentado
    $('titulo').textContent = nombre(raiz, actual.t);
    $('como-suena').textContent = SUENA[actual.t];
    $('inversion').hidden = actual.i === 0;
    $('inversion').textContent = 'La guitarra tocó una inversión: en el bajo está ' + (BAJO[actual.i] || '') +
      '. La figura de abajo va con la fundamental.';
    $('dibujo').innerHTML = Figuras.svg(raiz, actual.t, Figuras.trasteRaiz(raiz));

    // Dos grupos: el acorde siempre en guitarra, y la fundamental siempre en el bajo.
    // El correcto es la misma grabación de la pregunta; el elegido, lo más parecido que haya.
    $('comparar').innerHTML = '';
    var erro = elegido !== actual.t || !bienNota;
    function grupo(titulo) {
      var h = document.createElement('h2'), d = document.createElement('div');
      h.textContent = titulo;
      d.className = 'opciones';
      $('comparar').appendChild(h);
      $('comparar').appendChild(d);
      return function (texto, detalle, ruta) {
        var b = boton(texto, 'secundario', function () { sonar(ruta); });
        if (detalle) {
          var s = document.createElement('small');
          s.textContent = detalle;
          b.appendChild(s);
        }
        d.appendChild(b);
      };
    }
    var guitarra = grupo('Acorde en guitarra');
    guitarra(nombre(raiz, actual.t), erro && 'correcto', actual.a);
    if (erro) guitarra(nombre(nota, elegido), 'tu primera respuesta', Clips.parecido(nota, elegido, actual).a);
    var bajo = grupo('Nota fundamental en el bajo');
    var trastes = Clips.trastes([actual, Clips.parecido(nota, elegido, actual)]);
    bajo(Figuras.NOTAS[raiz], !bienNota && 'correcta', Figuras.bajo(trastes[0]));
    if (!bienNota) bajo(Figuras.NOTAS[nota], 'tu primera respuesta', Figuras.bajo(trastes[1]));

    mostrar(['veredicto-tipo', 'veredicto-nota', 'resultado']);
    pintarAnterior();
  }

  // --- eventos

  Figuras.NOTAS.forEach(function (n, r) {
    $('notas').appendChild(boton(n, 'secundario', function () { responderNota(r, this); }));
  });
  $('escuchar').addEventListener('click', function () {
    if (!actual) nueva();
    tocar(actual);
  });
  $('siguiente').addEventListener('click', function () {
    if (pos !== null && pos < hechas.length - 1) ver(pos + 1);
    else if (pendiente) retomar();
    else nueva();
    tocar(actual);
    window.scrollTo(0, 0);
  });
  $('anterior').addEventListener('click', function () {
    ver(pos === null ? hechas.length - 1 : pos - 1);
    tocar(actual);
    window.scrollTo(0, 0);
  });
  $('referencia').addEventListener('click', function () { tocar(Clips.parecido(0, actual.t, actual)); });
  // El Do del bajo queda del mismo lado que el de la guitarra: arriba o abajo de la nota buscada.
  $('referencia-bajo').addEventListener('click', function () {
    sonar(Figuras.bajo(Clips.trastes([actual, Clips.parecido(0, actual.t, actual)])[1]));
  });
  $('nivel').addEventListener('change', function () { nivel = Number($('nivel').value); reiniciar(); });
  $('inversiones').addEventListener('change', reiniciar);
  $('subir').addEventListener('click', function () {
    nivel++;
    $('nivel').value = nivel;
    reiniciar();
    window.scrollTo(0, 0);
  });

  recordar();
  contar();
  Clips.cargar().then(function () { $('escuchar').disabled = false; }).catch(function () {
    avisar('No se pudo cargar la lista de sonidos. Revisá la conexión y recargá la página.');
  });
})();
