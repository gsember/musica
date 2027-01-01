/* Progresiones: un acorde por compás, en vuelta, para tocar encima.
   Agregar una progresión es agregar un renglón a la lista PROGRESIONES. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  // Nombre, compases, y 'm' si el tono es menor.
  var PROGRESIONES = [
    ['I – IV – V', ['I', 'IV', 'V', 'V']],
    ['I – V – vi – IV', ['I', 'V', 'vi', 'IV']],
    ['I – vi – IV – V', ['I', 'vi', 'IV', 'V']],
    ['ii – V – I', ['ii m7', 'V 7', 'I maj7', 'I maj7']],
    ['Blues de 12 compases', ['I 7', 'I 7', 'I 7', 'I 7', 'IV 7', 'IV 7', 'I 7', 'I 7', 'V 7', 'IV 7', 'I 7', 'V 7']],
    ['i – VII – VI – V (andaluza)', ['i', 'VII', 'VI', 'V'], 'm'],
    ['i – iv – V', ['i', 'iv', 'V 7', 'V 7'], 'm']
  ];
  var compases = [], bpm = 80;

  PROGRESIONES.forEach(function (p, i) { $('progresion').add(new Option(p[0], i)); });

  function menor() { return PROGRESIONES[$('progresion').value][2] === 'm'; }

  function llenarTonos(valor) {
    $('tono').innerHTML = '';
    Figuras.NOTAS.forEach(function (n, r) { $('tono').add(new Option(n + (menor() ? ' menor' : ' mayor'), r)); });
    $('tono').value = valor;
  }

  function armar() {
    compases = Vuelta.armar(Number($('tono').value), PROGRESIONES[$('progresion').value][1]);
    $('compases').innerHTML = '';
    compases.forEach(function (c) {
      var li = document.createElement('li');
      li.innerHTML = '<b></b><small></small>';
      li.firstChild.textContent = c.nombre;
      li.lastChild.textContent = c.grado.split(' ')[0];
      $('compases').appendChild(li);
    });
    mostrar(0, false);
  }

  function mostrar(i, activo) {
    [].forEach.call($('compases').children, function (li, k) { li.classList.toggle('activo', activo && k === i); });
  }

  var banda = Vuelta.reproductor({
    bpm: function () { return bpm; },
    clic: function () { return $('clic').checked; },
    bajo: function () { return $('con-bajo').checked; },
    mostrar: function (i) { mostrar(i, true); },
    estado: function (sonando) {
      $('escuchar').textContent = sonando ? 'Parar' : 'Escuchar';
      if (sonando) $('aviso').hidden = true;
      else mostrar(0, false);
    },
    fallo: function () {
      $('aviso').textContent = 'No se pudo cargar el sonido. Revisá la conexión y probá de nuevo.';
      $('aviso').hidden = false;
    }
  });

  // --- eventos

  function cambiar() {
    var seguia = banda.sonando();
    banda.parar();
    armar();
    if (seguia) banda.arrancar(compases);
  }

  function tempo(d) {
    bpm = Math.max(60, Math.min(140, bpm + d));
    $('bpm').textContent = bpm + ' BPM';
  }

  $('escuchar').addEventListener('click', function () { if (banda.sonando()) banda.parar(); else banda.arrancar(compases); });
  $('progresion').addEventListener('change', function () { llenarTonos($('tono').value); cambiar(); });
  $('tono').addEventListener('change', cambiar);
  $('menos').addEventListener('click', function () { tempo(-5); });
  $('mas').addEventListener('click', function () { tempo(5); });

  tempo(0);
  llenarTonos(0);
  Clips.cargar().then(function () {
    armar();
    $('escuchar').disabled = false;
  }).catch(function () {
    $('aviso').textContent = 'No se pudo cargar la lista de sonidos. Revisá la conexión y recargá la página.';
    $('aviso').hidden = false;
  });
})();
