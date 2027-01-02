/* Estadística: las rondas terminadas de cada ejercicio, por nivel, y la conexión con GitHub. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  function poner(padre, etiqueta, texto) {
    var x = document.createElement(etiqueta);
    x.textContent = texto;
    padre.appendChild(x);
    return x;
  }

  function pintar() {
    $('ejercicios').innerHTML = '';
    Object.keys(Registro.EJERCICIOS).forEach(function (e) {
      var s = document.createElement('section'), todo = Registro.resumen(e), niveles = {};
      poner(s, 'h2', Registro.EJERCICIOS[e]);
      $('ejercicios').appendChild(s);
      if (!todo.total) { poner(s, 'p', 'Todavía no terminaste ninguna ronda.'); return; }
      var p = poner(s, 'p', '');
      p.className = 'puntaje';
      poner(p, 'b', todo.aprobadas);
      p.appendChild(document.createTextNode(todo.aprobadas === 1 ? ' ronda de 90% o más' : ' rondas de 90% o más'));
      Registro.rondas(e).forEach(function (r) { niveles[r.n] = true; });
      var ul = poner(s, 'ul', '');
      ul.className = 'niveles';
      Object.keys(niveles).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) {
        var r = Registro.resumen(e, n), li = poner(ul, 'li', '');
        poner(li, 'b', 'Nivel ' + n + ': ' + r.aprobadas + ' de ' + r.total);
        poner(li, 'span', 'Mejor: ' + r.mejor.b + ' de ' + r.mejor.t);
        poner(li, 'span', 'Últimas: ' + r.ultimas.join(' · '));
      });
    });
    $('conectar').hidden = Registro.conectado();
    $('conectado').hidden = !Registro.conectado();
  }

  function decir(m) {
    var n = Registro.sinSubir();
    $('estado').textContent = m ? m + (n ? ' Las rondas siguen guardadas en este aparato.' : '') :
      !Registro.conectado() ? '' : 'Conectado. Está todo guardado.';
    $('estado').hidden = !$('estado').textContent;
    pintar();
  }

  function sincronizar() {
    if (Registro.conectado()) { $('estado').textContent = 'Guardando…'; $('estado').hidden = false; }
    return Registro.sincronizar().then(decir);
  }

  $('conectar').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var texto = $('clave').value.trim();
    if (!texto) return;
    $('clave').value = '';
    $('estado').textContent = 'Conectando…';
    $('estado').hidden = false;
    Registro.conectar(texto).then(decir);
  });
  $('desconectar').addEventListener('click', function () { Registro.desconectar(); decir(''); });
  $('reintentar').addEventListener('click', sincronizar);

  pintar();
  sincronizar();
})();
