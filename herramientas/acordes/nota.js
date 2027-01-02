/* Nota: la guitarra toca una vuelta que ubica en el tono, el bajo toca una nota y se dice qué grado es.
   Se sigue probando hasta acertar; cuenta el primer intento. Al acertar, el bajo camina hasta la tónica.
   En el teléfono se recuerdan sólo el nivel y el tono. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  // Cada grado: semitonos desde la tónica, qué hace, y por dónde vuelve a casa.
  // Del 2 al 4 se baja; del 5 al 7 se sube.
  var MAYOR = {
    '1': [0, 'Es casa: reposo total.', []],
    '2': [2, 'Cerca de casa, con ganas de bajar.', ['1']],
    '3': [4, 'Estable. Es la nota que hace mayor al tono.', ['2', '1']],
    '4': [5, 'Inestable: se apoya en el 3.', ['3', '2', '1']],
    '5': [7, 'Firme, pero lejos de casa.', ['6', '7', '1']],
    '6': [9, 'Blanda, sin apuro por volver.', ['7', '1']],
    '7': [11, 'Tensión: está pegada a la tónica y pide subir.', ['1']]
  };
  var MENOR = {
    '1': [0, 'Es casa: reposo total.', []],
    '2': [2, 'Pegada a la tercera, con ganas de moverse.', ['1']],
    '♭3': [3, 'Estable. Es la nota que hace menor al tono.', ['2', '1']],
    '4': [5, 'Inestable: se apoya en la tercera.', ['♭3', '2', '1']],
    '5': [7, 'Firme, pero lejos de casa.', ['♭6', '♭7', '1']],
    '♭6': [8, 'Oscura: pesa hacia el 5.', ['♭7', '1']],
    '♭7': [10, 'Sube a casa sin tanta tensión.', ['1']]
  };
  var NIVELES = [
    ['1: 1, 3, 5', MAYOR, ['1', '3', '5']],
    ['2: + 2', MAYOR, ['1', '2', '3', '5']],
    ['3: + 4', MAYOR, ['1', '2', '3', '4', '5']],
    ['4: + 6', MAYOR, ['1', '2', '3', '4', '5', '6']],
    ['5: + 7', MAYOR, Object.keys(MAYOR)],
    ['6: tono menor, los siete', MENOR, ['1', '2', '♭3', '4', '5', '♭6', '♭7']]
  ];
  var CLAVE = 'acordes-nota-v1';
  // Segundos: cada acorde de la vuelta, el último, cada nota de la caminata, y notas para comparar.
  var ACORDE = 0.9, REPOSO = 1.5, PASO = 0.65, COMPARAR = 1.2;
  var CERCA = 8;   // lo máximo, en semitonos, entre la nota y cualquier otra respuesta

  // Cada pregunta: nivel, tono, grado, traste, tonica (grabación), primera, errados y lista.
  var preguntas = [], pos = -1, bolsa = [];
  var cuenta = { bien: 0, total: 0 };

  NIVELES.forEach(function (n, i) { $('nivel').add(new Option(n[0], i)); });
  Figuras.NOTAS.forEach(function (n, r) { $('tono').add(new Option(n, r)); });
  $('tono').add(new Option('Al azar', 'azar'));

  function azar(lista) { return lista[Math.floor(Math.random() * lista.length)]; }
  function grados(q) { return NIVELES[q.nivel][1]; }
  function esMenor(q) { return grados(q) === MENOR; }
  function casa(q) { return Figuras.NOTAS[q.tono] + (esMenor(q) ? ' menor' : ' mayor'); }
  function nota(q, g) { return Figuras.nombrar(q.tono, grados(q)[g][0], Number(g.slice(-1)) - 1); }

  // --- dónde suena cada nota en el bajo

  // Todos los trastes de la cuerda Mi donde está un grado.
  function trastes(q, g) {
    var lista = [], t = (q.tono + grados(q)[g][0] + 8) % 12;
    for (; t <= Figuras.ULTIMO; t += 12) lista.push(t);
    return lista;
  }

  // El grado, en la octava más cercana a la nota que sonó.
  function cerca(q, g, desde) {
    return trastes(q, g).sort(function (a, b) { return Math.abs(a - desde) - Math.abs(b - desde); })[0];
  }

  // De la nota a casa, paso a paso, sin saltar de octava.
  function caminata(q) {
    var t = q.traste;
    return [{ g: q.grado, t: t }].concat(grados(q)[q.grado][2].map(function (g) {
      var antes = grados(q)[q.grado][0], salto = grados(q)[g][0] - antes;
      if (g === '1' && antes >= 7) salto += 12;
      return { g: g, t: t + salto };
    }));
  }

  // Un traste sirve si la caminata entra en lo grabado y las demás respuestas quedan cerca.
  function sirve(q, t) {
    q.traste = t;
    return caminata(q).every(function (p) { return p.t >= 0 && p.t <= Figuras.ULTIMO; }) &&
      NIVELES[q.nivel][2].every(function (g) { return Math.abs(cerca(q, g, t) - t) <= CERCA; });
  }

  // --- sonido

  function sonar(rutas, pausas) {
    $('aviso').hidden = true;
    Sonido.seguidos(rutas, pausas).catch(function () {
      $('aviso').textContent = 'No se pudo cargar el sonido. Revisá la conexión y probá de nuevo.';
      $('aviso').hidden = false;
    });
  }

  // La vuelta que ubica en el tono: I, IV, V, I (o su versión menor; el V, siempre mayor).
  function vuelta(q) {
    var t = esMenor(q) ? 'min' : 'maj';
    return [q.tonica, Clips.parecido((q.tono + 5) % 12, t, q.tonica), Clips.parecido((q.tono + 7) % 12, 'maj', q.tonica), q.tonica]
      .map(function (c) { return c.a; });
  }

  function escuchar() {
    var q = preguntas[pos];
    sonar(vuelta(q).concat(Figuras.bajo(q.traste)), [ACORDE, ACORDE, ACORDE, REPOSO]);
  }

  function caminar(q) { sonar(caminata(q).map(function (p) { return Figuras.bajo(p.t); }), PASO); }

  // --- preguntas

  function nueva() {
    var nivel = Number($('nivel').value), n = NIVELES[nivel], anterior = preguntas[preguntas.length - 1];
    // Ocho o más por vuelta: con menos, la última se adivina por descarte.
    if (!bolsa.length) while (bolsa.length < 8) bolsa = bolsa.concat(n[2]);
    var q = { nivel: nivel, tono: $('tono').value === 'azar' ? Math.floor(Math.random() * 12) : Number($('tono').value),
              grado: bolsa.splice(Math.floor(Math.random() * bolsa.length), 1)[0],
              primera: null, errados: [], lista: false };
    var lugares = trastes(q, q.grado).filter(function (t) { return sirve(q, t); });
    // Si la nota se repite, que al menos cambie de octava cuando se puede.
    var otros = lugares.filter(function (t) { return !anterior || t !== anterior.traste; });
    q.traste = azar(otros.length ? otros : lugares);
    // La vuelta va sin inversiones: con otra nota en el bajo, el camino suena confuso.
    var tipo = esMenor(q) ? 'min' : 'maj';
    q.tonica = azar(Clips.buscar(q.tono, tipo).filter(function (c) {
      return [[5, tipo], [7, 'maj']].every(function (a) {
        var d = Clips.parecido((q.tono + a[0]) % 12, a[1], c);
        return d.i === 0 && Math.abs(d.n[0] - c.n[0]) <= CERCA;
      });
    }));
    preguntas.push(q);
    pos = preguntas.length - 1;
  }

  function responder(q, g) {
    var bien = g === q.grado;
    if (!q.primera) {
      q.primera = g;
      cuenta.total++;
      if (bien) cuenta.bien++;
    }
    if (bien) q.lista = true;
    else if (q.errados.indexOf(g) === -1) q.errados.push(g);
    pintar(g);
    if (bien) caminar(q);
    // La casa y lo que se eligió, en la octava más cercana a la nota buscada.
    else sonar([q.tonica.a, Figuras.bajo(cerca(q, g, q.traste))], REPOSO);
  }

  // --- pantalla

  function pintar(ultimo) {
    var q = preguntas[pos];
    $('anterior').disabled = pos < 1;
    $('marcador').textContent = Entrenar.marcador(cuenta);
    $('reiniciar').hidden = !cuenta.total;
    Entrenar.cierre(cuenta, q && q.primera, pos === preguntas.length - 1);
    $('partes').hidden = !q;
    $('paso').hidden = !q || q.lista;
    $('resultado').hidden = !q || !q.lista;
    $('veredicto').hidden = true;
    if (!q) return;
    $('solo-tono').textContent = 'Repetir ' + casa(q);
    $('solo-nota').textContent = 'Repetir ' + (q.lista ? nota(q, q.grado) : 'la nota');

    if (!q.lista) {
      $('en-tono').textContent = 'Estás en ' + casa(q) + '. Cantala o buscala en tu bajo antes de elegir.';
      $('grados').innerHTML = '';
      NIVELES[q.nivel][2].forEach(function (g) {
        var b = Entrenar.boton(g, nota(q, g), function () { responder(q, g); });
        b.classList.toggle('errado', q.errados.indexOf(g) !== -1);
        $('grados').appendChild(b);
      });
      if (ultimo) Entrenar.decir('veredicto', false, 'No es ' + ultimo + '. Escuchá la diferencia y probá otra vez.');
      return;
    }

    var erro = q.primera !== q.grado, camino = caminata(q);
    Entrenar.decir('veredicto', true, 'Es ' + q.grado + '.' + (erro ? ' Primero dijiste ' + q.primera + '.' : ''));
    $('titulo').textContent = q.grado + ': ' + nota(q, q.grado);
    $('que-hace').textContent = grados(q)[q.grado][1];
    $('caminata').hidden = camino.length < 2;
    $('camino').innerHTML = '';
    camino.forEach(function (p) {
      var li = document.createElement('li'), b = document.createElement('b'), m = document.createElement('small');
      b.textContent = p.g;
      m.textContent = nota(q, p.g);
      li.appendChild(b); li.appendChild(m);
      $('camino').appendChild(li);
    });
    $('comparar').hidden = !erro;
    if (erro) $('comparar-detalle').textContent = q.primera + ', ' + nota(q, q.primera) + ' → ' + q.grado + ', ' + nota(q, q.grado);
  }

  // --- eventos

  function mover(a) {
    if (a < preguntas.length) pos = a;
    else nueva();
    pintar();
    escuchar();
    window.scrollTo(0, 0);
  }

  function cambiar() {
    try { localStorage.setItem(CLAVE, JSON.stringify({ nivel: $('nivel').value, tono: $('tono').value })); } catch (e) { /* sin recordar */ }
    Sonido.parar();
    preguntas = []; pos = -1; bolsa = [];
    cuenta = { bien: 0, total: 0 };
    $('aviso').hidden = true;
    pintar();
  }

  $('escuchar').addEventListener('click', function () {
    if (pos < 0) { nueva(); pintar(); }
    escuchar();
  });
  $('solo-tono').addEventListener('click', function () { sonar(vuelta(preguntas[pos]), ACORDE); });
  $('solo-nota').addEventListener('click', function () { sonar([Figuras.bajo(preguntas[pos].traste)], 0); });
  $('caminar').addEventListener('click', function () { caminar(preguntas[pos]); });
  $('comparar').addEventListener('click', function () {
    var q = preguntas[pos];
    sonar([cerca(q, q.primera, q.traste), q.traste].map(Figuras.bajo), COMPARAR);
  });
  $('siguiente').addEventListener('click', function () { mover(pos + 1); });
  $('anterior').addEventListener('click', function () { mover(pos - 1); });
  $('nivel').addEventListener('change', cambiar);
  $('tono').addEventListener('change', cambiar);
  Entrenar.botones(cambiar);

  try {
    var d = JSON.parse(localStorage.getItem(CLAVE)) || {};
    if (NIVELES[d.nivel]) $('nivel').value = d.nivel;
    if (Figuras.NOTAS[d.tono] || d.tono === 'azar') $('tono').value = d.tono;
  } catch (e) { /* dañado o bloqueado */ }
  pintar();
  Entrenar.traerNivel();
  Clips.cargar().then(function () { $('escuchar').disabled = false; }).catch(function () {
    $('aviso').textContent = 'No se pudo cargar la lista de sonidos. Revisá la conexión y recargá la página.';
    $('aviso').hidden = false;
  });
})();
