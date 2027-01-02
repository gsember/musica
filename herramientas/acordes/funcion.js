/* Función: suena la tónica y después un acorde del mismo tono; hay que decir qué grado es.
   Se sigue probando hasta acertar; para el marcador cuenta el primer intento.
   Paso opcional: después del grado, nombrar el acorde. Ahí los botones de grado no dicen el nombre.
   En el teléfono se recuerdan sólo el nivel, el tono y esa casilla. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  // Cada grado: semitonos y letras desde la tónica, tipo, qué función cumple, y por dónde
  // pasa antes de volver a casa (el camino más usado).
  var MAYOR = {
    'ii':  [2, 1, 'min', 'Se aleja y prepara el V.', ['V']],
    'iii': [4, 2, 'min', 'Cerca de casa, pero ambiguo.', ['IV', 'V']],
    'IV':  [5, 3, 'maj', 'Se aleja de casa, sin apuro por volver.', ['V']],
    'V':   [7, 4, 'maj', 'Tensión: pide volver al I.', []],
    'vi':  [9, 5, 'min', 'Casi en casa, pero más oscuro.', ['IV', 'V']]
  };
  var MENOR = {
    'iv':  [5, 3, 'min', 'Se aleja de casa, sin apuro por volver.', ['V']],
    'V':   [7, 4, 'maj', 'Tensión: pide volver al i.', []],
    'VI':  [8, 5, 'maj', 'Se abre: un acorde mayor lejos de casa.', ['VII']],
    'VII': [10, 6, 'maj', 'Se aleja y empuja, más suave que el V.', []]
  };
  // La tónica no se pregunta: serían dos acordes iguales.
  var NIVELES = [
    ['1: IV, V', MAYOR, ['IV', 'V']],
    ['2: + vi', MAYOR, ['IV', 'V', 'vi']],
    ['3: + ii', MAYOR, ['ii', 'IV', 'V', 'vi']],
    ['4: + iii', MAYOR, ['ii', 'iii', 'IV', 'V', 'vi']],
    ['5: tono menor: iv, V', MENOR, ['iv', 'V']],
    ['6: tono menor: + VI, VII', MENOR, ['iv', 'V', 'VI', 'VII']]
  ];
  var CLAVE = 'acordes-funcion-v1', PAUSA = 1.8;   // segundos de tónica antes del acorde

  // Cada pregunta: nivel, tono, tonica (grabación), grado; conNombre, si lleva el segundo paso;
  // primera y errados, lo contestado en el grado; primerNombre y erradosNombre, en el nombre;
  // paso: 'grado', 'nombre' o 'lista'.
  var preguntas = [], pos = -1, bolsa = [];
  var cuenta = { bien: 0, total: 0, nombreBien: 0, nombres: 0 };

  NIVELES.forEach(function (n, i) { $('nivel').add(new Option(n[0], i)); });
  $('tono').add(new Option('Al azar', 'azar'));
  Figuras.NOTAS.forEach(function (n, r) { $('tono').add(new Option(n, r)); });

  function tipoCasa(nivel) { return NIVELES[nivel][1] === MAYOR ? 'maj' : 'min'; }
  function grados(q) { return NIVELES[q.nivel][1]; }
  function raiz(q, g) { return (q.tono + grados(q)[g][0]) % 12; }
  function nombre(q, g) {
    return Figuras.nombrar(q.tono, grados(q)[g][0], grados(q)[g][1]) + (grados(q)[g][2] === 'min' ? ' menor' : ' mayor');
  }

  // El acorde de un grado, lo más cerca posible de la tónica.
  function clip(q, g) {
    return Clips.parecido(raiz(q, g), grados(q)[g][2], q.tonica);
  }

  // --- sonido

  function sonar(rutas) {
    $('aviso').hidden = true;
    Sonido.seguidos(rutas, PAUSA).catch(function () {
      $('aviso').textContent = 'No se pudo cargar el sonido. Revisá la conexión y probá de nuevo.';
      $('aviso').hidden = false;
    });
  }

  function desdeCasa(q, g) { sonar([q.tonica.a, clip(q, g).a]); }

  // De casa al acorde, y de ahí la vuelta completa.
  function vuelta(q) { return [q.grado].concat(grados(q)[q.grado][4]); }

  function volver(q) {
    sonar([q.tonica.a].concat(vuelta(q).map(function (g) { return clip(q, g).a; }), q.tonica.a));
  }

  // Traste de cada grado en el bajo, con los mismos saltos que la guitarra.
  function trastes(q) {
    var gs = Object.keys(grados(q)), t = {};
    var lista = Clips.trastes([q.tonica].concat(gs.map(function (g) { return clip(q, g); })));
    t.casa = lista[0];
    gs.forEach(function (g, i) { t[g] = lista[i + 1]; });
    return t;
  }

  function volverBajo(q) {
    var t = trastes(q);
    sonar([t.casa].concat(vuelta(q).map(function (g) { return t[g]; }), t.casa).map(Figuras.bajo));
  }

  // --- preguntas

  function azar(lista) { return lista[Math.floor(Math.random() * lista.length)]; }

  function nueva() {
    var nivel = Number($('nivel').value), n = NIVELES[nivel];
    if (!bolsa.length) bolsa = n[2].slice();
    var tono = $('tono').value === 'azar' ? Math.floor(Math.random() * 12) : Number($('tono').value);
    var q = { nivel: nivel, tono: tono, primera: null, errados: [], paso: 'grado',
              conNombre: $('con-nombre').checked, primerNombre: null, erradosNombre: [],
              grado: bolsa.splice(Math.floor(Math.random() * bolsa.length), 1)[0] };
    q.tonica = azar(Clips.buscar(tono, tipoCasa(nivel)).filter(function (c) {
      // Sin inversiones en el camino: con otra nota en el bajo, el salto suena confuso.
      return Clips.comparable(c, ['maj', 'min']) && Object.keys(n[1]).every(function (g) {
        return Clips.parecido((tono + n[1][g][0]) % 12, n[1][g][2], c).i === 0;
      });
    }));
    preguntas.push(q);
    pos = preguntas.length - 1;
  }

  function boton(texto, detalle, accion) {
    var b = document.createElement('button');
    b.className = 'boton secundario';
    b.textContent = texto;
    if (detalle) {
      var s = document.createElement('small');
      s.textContent = detalle;
      b.appendChild(s);
    }
    b.addEventListener('click', accion);
    return b;
  }

  function responder(q, g) {
    if (!q.primera) {
      q.primera = g;
      cuenta.total++;
      if (g === q.grado) cuenta.bien++;
    }
    if (g === q.grado) q.paso = q.conNombre ? 'nombre' : 'lista';
    else if (q.errados.indexOf(g) === -1) q.errados.push(g);
    pintar(g);
    // Al terminar, la vuelta a casa. Si falta nombrarlo, repetir el correcto sólo después de un error.
    if (q.paso === 'lista') volver(q);
    else if (g !== q.grado || q.errados.length) desdeCasa(q, g);
  }

  function responderNombre(q, r) {
    var bien = r === raiz(q, q.grado);
    if (q.primerNombre === null) {
      q.primerNombre = r;
      cuenta.nombres++;
      if (bien) cuenta.nombreBien++;
    }
    if (bien) q.paso = 'lista';
    else if (q.erradosNombre.indexOf(r) === -1) q.erradosNombre.push(r);
    pintar(r);
    if (!bien) sonar([q.tonica.a, Clips.parecido(r, grados(q)[q.grado][2], q.tonica).a]);
    else volver(q);
  }

  // Las 12 notas, escritas como corresponde al tono: en Mi mayor, Sol♯ y no La♭.
  function notaEnTono(q, r) {
    var escala = tipoCasa(q.nivel) === 'maj' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
    var k = escala.indexOf((r - q.tono + 12) % 12);
    return k === -1 ? Figuras.NOTAS[r] : Figuras.nombrar(q.tono, escala[k], k);
  }

  function decir(id, bien, texto) {
    $(id).className = 'veredicto ' + (bien ? 'bien' : 'mal');
    $(id).textContent = (bien ? '✓ ' : '✗ ') + texto;
    $(id).hidden = false;
  }

  function pintar(ultimo) {
    var q = preguntas[pos];
    $('anterior').disabled = pos < 1;
    $('marcador').textContent = Entrenar.marcador(cuenta) +
      (cuenta.nombres ? ' · nombre: ' + cuenta.nombreBien : '');
    Entrenar.cierre(cuenta, q && (q.paso === 'lista' || q.errados.length || q.erradosNombre.length), pos === preguntas.length - 1);
    $('reiniciar').hidden = !cuenta.total;
    $('partes').hidden = !q;
    $('paso').hidden = !q || q.paso !== 'grado';
    $('paso-nombre').hidden = !q || q.paso !== 'nombre';
    $('resultado').hidden = !q || q.paso !== 'lista';
    $('veredicto').hidden = $('veredicto-nombre').hidden = true;
    if (!q) return;

    var casa = Figuras.NOTAS[q.tono] + (tipoCasa(q.nivel) === 'min' ? ' menor' : ' mayor');
    $('solo-tonica').textContent = 'Repetir ' + casa;
    $('solo-acorde').textContent = 'Repetir ' + (q.paso === 'lista' ? nombre(q, q.grado) : 'el misterioso');
    $('en-tono').textContent = 'Suena ' + casa + ', que es tu casa, y después el misterioso.';
    $('grados').innerHTML = '';
    NIVELES[q.nivel][2].forEach(function (g) {
      var b = boton(g, !q.conNombre && nombre(q, g), function () { responder(q, g); });
      b.classList.toggle('errado', q.errados.indexOf(g) !== -1);
      $('grados').appendChild(b);
    });

    if (q.paso === 'grado') {
      if (ultimo !== undefined) decir('veredicto', false, 'No es ' + ultimo + '. Escuchá la diferencia y probá otra vez.');
      return;
    }
    var erro = q.primera !== q.grado, r = raiz(q, q.grado), menor = grados(q)[q.grado][2] === 'min';
    decir('veredicto', true, 'Es ' + q.grado + '.' + (erro ? ' Primero dijiste ' + q.primera + '.' : ''));

    if (q.paso === 'nombre') {
      $('pregunta-nombre').textContent = '¿Qué acorde es el ' + q.grado + ' de ' + casa + '?';
      $('ayuda-nombre').textContent = 'Es un acorde ' + (menor ? 'menor' : 'mayor') + '. Elegí la nota.';
      $('nombres').innerHTML = '';
      Figuras.NOTAS.forEach(function (n, k) {
        var b = boton(notaEnTono(q, k), '', function () { responderNombre(q, k); });
        b.classList.toggle('errado', q.erradosNombre.indexOf(k) !== -1);
        $('nombres').appendChild(b);
      });
      if (q.erradosNombre.length && typeof ultimo === 'number') {
        decir('veredicto-nombre', false, 'No es ' + notaEnTono(q, ultimo) + (menor ? ' menor' : ' mayor') + '. Probá otra vez.');
      }
      return;
    }
    if (q.conNombre) {
      decir('veredicto-nombre', true, 'Es ' + nombre(q, q.grado) + '.' +
        (q.primerNombre !== r ? ' Primero dijiste ' + notaEnTono(q, q.primerNombre) + '.' : ''));
    }
    $('titulo').textContent = q.grado + ': ' + nombre(q, q.grado);
    $('que-hace').textContent = grados(q)[q.grado][3];

    var tonica = tipoCasa(q.nivel) === 'min' ? 'i' : 'I';
    $('camino').innerHTML = '';
    [[tonica, casa]].concat(vuelta(q).map(function (g) { return [g, nombre(q, g)]; }), [[tonica, casa]]).forEach(function (p) {
      var li = document.createElement('li'), b = document.createElement('b'), m = document.createElement('small');
      b.textContent = p[0];
      m.textContent = p[1];
      li.appendChild(b); li.appendChild(m);
      $('camino').appendChild(li);
    });

    // Lo correcto ya está en la vuelta; acá sólo lo que se eligió mal, para comparar.
    $('primera').hidden = !erro;
    if (erro) $('primera-titulo').textContent = 'Tu primera respuesta: ' + q.primera + ', ' + nombre(q, q.primera);

    var traste = trastes(q)[q.grado];
    $('dibujo').innerHTML = Figuras.svg(r, grados(q)[q.grado][2], traste < 1 ? traste + 12 : traste > 16 ? traste - 12 : traste);
  }

  // --- eventos

  function escuchar() { var q = preguntas[pos]; desdeCasa(q, q.grado); }

  $('escuchar').addEventListener('click', function () {
    if (pos < 0) { nueva(); pintar(); }
    escuchar();
  });
  $('solo-tonica').addEventListener('click', function () { sonar([preguntas[pos].tonica.a]); });
  $('solo-acorde').addEventListener('click', function () { var q = preguntas[pos]; sonar([clip(q, q.grado).a]); });
  $('volver').addEventListener('click', function () { volver(preguntas[pos]); });
  $('volver-bajo').addEventListener('click', function () { volverBajo(preguntas[pos]); });
  $('primera-guitarra').addEventListener('click', function () { var q = preguntas[pos]; desdeCasa(q, q.primera); });
  $('primera-bajo').addEventListener('click', function () {
    var q = preguntas[pos], t = trastes(q);
    sonar([t.casa, t[q.primera]].map(Figuras.bajo));
  });
  $('siguiente').addEventListener('click', function () {
    if (pos < preguntas.length - 1) pos++;
    else nueva();
    pintar();
    escuchar();
    window.scrollTo(0, 0);
  });
  $('anterior').addEventListener('click', function () {
    pos--;
    pintar();
    escuchar();
    window.scrollTo(0, 0);
  });

  function cambiar() {
    try { localStorage.setItem(CLAVE, JSON.stringify({ nivel: $('nivel').value, tono: $('tono').value, conNombre: $('con-nombre').checked })); } catch (e) { /* sin recordar */ }
    Sonido.parar();
    preguntas = []; pos = -1; bolsa = [];
    cuenta = { bien: 0, total: 0, nombreBien: 0, nombres: 0 };
    pintar();
  }
  $('nivel').addEventListener('change', cambiar);
  $('tono').addEventListener('change', cambiar);
  Entrenar.botones(cambiar);
  $('con-nombre').addEventListener('change', cambiar);

  try {
    var d = JSON.parse(localStorage.getItem(CLAVE)) || {};
    if (NIVELES[d.nivel]) $('nivel').value = d.nivel;
    if (Figuras.NOTAS[d.tono]) $('tono').value = d.tono;
    $('con-nombre').checked = d.conNombre === true;
  } catch (e) { /* dañado o bloqueado */ }
  pintar();
  Entrenar.traerNivel();
  Clips.cargar().then(function () { $('escuchar').disabled = false; }).catch(function () {
    $('aviso').textContent = 'No se pudo cargar la lista de sonidos. Revisá la conexión y recargá la página.';
    $('aviso').hidden = false;
  });
})();
