/* Consulta: elegir nota y tipo, escuchar el acorde y ver la figura. No pregunta ni guarda nada. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var graves = false, modo = 'guitarra', MODOS = ['guitarra', 'bajo', 'juntos'];

  Figuras.NOTAS.forEach(function (n, i) { $('nota').add(new Option(n, i)); });
  Figuras.TIPOS.forEach(function (t) { $('tipo').add(new Option(t.nombre, t.id)); });

  function raiz() { return Number($('nota').value); }

  // Traste de la fundamental que se está mostrando.
  function base() {
    var t = Figuras.trasteRaiz(raiz());
    return graves && t > 12 ? t - 12 : t;
  }

  function dibujar() {
    var r = raiz(), t = Figuras.tipo($('tipo').value);
    var hayGrave = Figuras.trasteRaiz(r) > 12;
    $('titulo').textContent = Figuras.NOTAS[r] + ' ' + t.nombre;
    $('dibujo').innerHTML = Figuras.svg(r, t.id, base());
    $('detalle').innerHTML = '';
    Figuras.notas(r, t.id, base()).forEach(function (n) {
      if (!n) return;
      var li = document.createElement('li'), b = document.createElement('b');
      b.textContent = n.nota;
      li.appendChild(b);
      li.appendChild(document.createTextNode(' ' + n.descripcion + ' · cuerda ' + n.cuerda + ', traste ' + n.traste));
      $('detalle').appendChild(li);
    });
    $('nota-quinta').hidden = !t.sinQuinta;
    $('posicion').hidden = !hayGrave;
    $('posicion').textContent = graves ? 'Ver más arriba en el mástil' : 'Ver en los primeros trastes';
  }

  // Al cambiar de acorde suena lo mismo que se venía escuchando: guitarra, bajo o los dos.
  function sonar() {
    var guitarra = Clips.tipico(raiz(), $('tipo').value), bajo = Figuras.bajo(base());
    $('aviso').hidden = true;
    if (!guitarra) return;
    Sonido.tocar(modo === 'guitarra' ? guitarra.a : modo === 'bajo' ? bajo : [guitarra.a, bajo]).catch(function () {
      $('aviso').textContent = 'No se pudo cargar el sonido. Revisá la conexión y probá de nuevo.';
      $('aviso').hidden = false;
    });
  }

  function cambiar() { dibujar(); sonar(); }
  $('nota').addEventListener('change', cambiar);
  $('tipo').addEventListener('change', cambiar);
  MODOS.forEach(function (m) {
    $(m).addEventListener('click', function () { modo = m; sonar(); });
  });
  $('posicion').addEventListener('click', function () { graves = !graves; dibujar(); });

  dibujar();
  Clips.cargar().then(function () {
    MODOS.forEach(function (m) { $(m).disabled = false; });
  }).catch(function () {
    $('aviso').textContent = 'No se pudo cargar la lista de sonidos. Las figuras se ven igual.';
    $('aviso').hidden = false;
  });
})();
