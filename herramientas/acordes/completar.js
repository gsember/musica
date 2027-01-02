/* Completar la progresión: suena una vuelta de cuatro compases y hay que decir qué grado va en
   cada uno, en orden. Se prueba hasta acertar; cuenta el primer intento de cada acorde.
   En el teléfono se recuerdan sólo el nivel y el tono. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  // Adónde puede ir cada acorde. Sólo pasos usados, para que toda vuelta suene natural.
  var MAYOR = {
    'I':  ['I', 'ii', 'IV', 'V', 'vi'],
    'ii': ['IV', 'V'],
    'IV': ['I', 'IV', 'V'],
    'V':  ['I', 'IV', 'V', 'vi'],
    'vi': ['ii', 'IV', 'V']
  };
  var MENOR = {
    'i':   ['i', 'iv', 'V', 'VI', 'VII'],
    'iv':  ['i', 'iv', 'V'],
    'V':   ['i', 'V', 'VI'],
    'VI':  ['iv', 'V', 'VII'],
    'VII': ['i', 'VI']
  };
  // Nombre, pasos, grados (la tónica primero) y cuáles son nuevos: alguno tiene que aparecer.
  var NIVELES = [
    ['1: I, IV, V', MAYOR, ['I', 'IV', 'V'], ['IV', 'V']],
    ['2: + vi', MAYOR, ['I', 'IV', 'V', 'vi'], ['vi']],
    ['3: + ii', MAYOR, ['I', 'ii', 'IV', 'V', 'vi'], ['ii']],
    ['4: tono menor: i, iv, V', MENOR, ['i', 'iv', 'V'], ['iv', 'V']],
    ['5: tono menor: + VI, VII', MENOR, ['i', 'iv', 'V', 'VI', 'VII'], ['VI', 'VII']]
  ];
  var CLAVE = 'acordes-completar-v1';
  var RONDA = 21;   // siete vueltas de tres acordes

  // Cada pregunta: nivel, tono, compases, falta (el que se pregunta), errados (en ese compás).
  var preguntas = [], pos = -1, bolsa = [], bpm = 80, suena = -1;
  var cuenta = { bien: 0, total: 0 };

  NIVELES.forEach(function (n, i) { $('nivel').add(new Option(n[0], i)); });
  $('tono').add(new Option('Al azar', 'azar'));
  Figuras.NOTAS.forEach(function (n, r) { $('tono').add(new Option(n, r)); });

  var banda = Vuelta.reproductor({
    bpm: function () { return bpm; },
    clic: function () { return $('clic').checked; },
    bajo: function () { return $('con-bajo').checked; },
    mostrar: function (i) { suena = i; iluminar(); },
    estado: function (sonando) {
      $('escuchar').textContent = sonando ? 'Parar' : 'Escuchar';
      if (sonando) $('aviso').hidden = true;
      suena = -1;
      iluminar();
    },
    fallo: function () { avisar('No se pudo cargar el sonido. Revisá la conexión y probá de nuevo.'); }
  });

  function avisar(texto) { $('aviso').textContent = texto; $('aviso').hidden = false; }

  function iluminar() {
    [].forEach.call($('compases').children, function (li, k) { li.classList.toggle('activo', k === suena); });
  }

  // --- preguntas

  // Todas las vueltas posibles del nivel: salen de la tónica y el último acorde lleva de vuelta a ella.
  function vueltas(n) {
    var casa = n[2][0], lista = [];
    (function seguir(v) {
      if (v.length === 4) {
        if (n[1][v[3]].indexOf(casa) !== -1 && v[3] !== casa &&
            n[3].some(function (g) { return v.indexOf(g) !== -1; })) lista.push(v);
        return;
      }
      n[1][v[v.length - 1]].forEach(function (g) {
        var repetido = v.length > 1 && g === v[v.length - 1] && g === v[v.length - 2];
        if (n[2].indexOf(g) !== -1 && !repetido) seguir(v.concat(g));
      });
    })([casa]);
    return lista;
  }

  function nueva() {
    var nivel = Number($('nivel').value);
    if (!bolsa.length) bolsa = vueltas(NIVELES[nivel]);
    var v = bolsa.splice(Math.floor(Math.random() * bolsa.length), 1)[0];
    var tono = $('tono').value === 'azar' ? Math.floor(Math.random() * 12) : Number($('tono').value);
    preguntas.push({ nivel: nivel, tono: tono, compases: Vuelta.armar(tono, v), falta: 1, errados: [] });
    pos = preguntas.length - 1;
  }

  function responder(g) {
    var q = preguntas[pos], bien = g === q.compases[q.falta].grado;
    if (!q.errados.length) {
      cuenta.total++;
      if (bien) cuenta.bien++;
    }
    if (bien) { q.falta++; q.errados = []; }
    else if (q.errados.indexOf(g) === -1) q.errados.push(g);
    pintar(bien ? '' : g);
  }

  // Después de un error se puede seguir: se muestra el acorde que era y se pregunta el próximo compás.
  function saltear(q) {
    var era = q.compases[q.falta].grado;
    q.falta++;
    q.errados = [];
    pintar();
    if (q.falta < q.compases.length) Entrenar.decir('veredicto', false, 'Era ' + era + '.');
  }

  function pintar(errado) {
    var q = preguntas[pos], lista = q && q.falta === q.compases.length;
    $('anterior').disabled = pos < 1;
    $('marcador').textContent = Entrenar.marcador(cuenta, RONDA);
    Entrenar.cierre(cuenta, lista || (q && q.errados.length), lista && pos === preguntas.length - 1, RONDA);
    $('reiniciar').hidden = !cuenta.total;
    $('paso').hidden = !q || lista;
    $('resultado').hidden = !lista;
    $('veredicto').hidden = !errado && !lista;
    $('compases').innerHTML = '';
    if (!q) return;

    q.compases.forEach(function (c, i) {
      var li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small');
      b.textContent = i < q.falta ? c.grado : '?';
      s.textContent = i < q.falta ? c.nombre : '';
      li.classList.toggle('falta', i === q.falta);
      li.appendChild(b); li.appendChild(s);
      $('compases').appendChild(li);
    });
    iluminar();

    $('veredicto').className = 'veredicto ' + (lista ? 'bien' : 'mal');
    if (lista) {
      $('veredicto').textContent = '✓ ' + q.compases.map(function (c) { return c.grado; }).join(' – ');
      $('final').textContent = 'Sigue sonando: tocala con el bajo. Si querés, sacá la casilla Bajo.';
      return;
    }
    if (errado) $('veredicto').textContent = '✗ No es ' + errado + '. Esperá a que vuelva a pasar y probá otra vez.';
    $('pregunta').textContent = '¿Qué acorde va en el compás ' + (q.falta + 1) + '?';
    $('grados').innerHTML = '';
    NIVELES[q.nivel][2].forEach(function (g) {
      var b = document.createElement('button'), s = document.createElement('small');
      b.className = 'boton secundario' + (q.errados.indexOf(g) !== -1 ? ' errado' : '');
      b.textContent = g;
      s.textContent = Vuelta.nombre(q.tono, g);
      b.appendChild(s);
      b.addEventListener('click', function () { responder(g); });
      $('grados').appendChild(b);
    });
  }

  // --- eventos

  function ir() {
    pintar();
    banda.arrancar(preguntas[pos].compases);
    window.scrollTo(0, 0);
  }

  $('escuchar').addEventListener('click', function () {
    if (banda.sonando()) { banda.parar(); return; }
    if (pos < 0) nueva();
    ir();
  });
  $('siguiente').addEventListener('click', function () {
    var q = preguntas[pos];
    if (q.falta < q.compases.length) { saltear(q); return; }
    if (pos < preguntas.length - 1) pos++;
    else nueva();
    ir();
  });
  $('anterior').addEventListener('click', function () { pos--; ir(); });

  function tempo(d) {
    bpm = Math.max(60, Math.min(140, bpm + d));
    $('bpm').textContent = bpm + ' BPM';
  }
  $('menos').addEventListener('click', function () { tempo(-5); });
  $('mas').addEventListener('click', function () { tempo(5); });

  function cambiar() {
    try { localStorage.setItem(CLAVE, JSON.stringify({ nivel: $('nivel').value, tono: $('tono').value })); } catch (e) { /* sin recordar */ }
    banda.parar();
    preguntas = []; pos = -1; bolsa = [];
    cuenta = { bien: 0, total: 0 };
    pintar();
  }
  $('nivel').addEventListener('change', cambiar);
  $('tono').addEventListener('change', cambiar);
  Entrenar.botones(cambiar);

  try {
    var d = JSON.parse(localStorage.getItem(CLAVE)) || {};
    if (NIVELES[d.nivel]) $('nivel').value = d.nivel;
    if (Figuras.NOTAS[d.tono]) $('tono').value = d.tono;
  } catch (e) { /* dañado o bloqueado */ }
  tempo(0);
  pintar();
  Entrenar.traerNivel();
  Clips.cargar().then(function () { $('escuchar').disabled = false; }).catch(function () {
    avisar('No se pudo cargar la lista de sonidos. Revisá la conexión y recargá la página.');
  });
})();
