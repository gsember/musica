/* Lo que comparten los ejercicios: botones, veredictos y la ronda, que corta a las 20 respuestas
   y queda anotada en Registro. El ejercicio lo dice la página, en data-ejercicio. */
var Entrenar = (function () {
  'use strict';
  var RONDA = 20;
  var EJERCICIO = document.body.getAttribute('data-ejercicio'), empezo = false, trayendo = false;
  function $(id) { return document.getElementById(id); }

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

  function decir(id, bien, texto) {
    var v = $(id);
    v.className = 'veredicto ' + (bien ? 'bien' : 'mal');
    v.textContent = (bien ? '✓ ' : '✗ ') + texto;
    v.hidden = false;
  }

  // largo: cuántas respuestas lleva la ronda, si no son 20.
  function marcador(cuenta, largo) {
    return cuenta.total + ' de ' + (largo || RONDA) + ' · bien a la primera: ' + cuenta.bien;
  }

  function faltaNivel() { return $('nivel').selectedIndex < $('nivel').options.length - 1; }

  // Siguiente aparece apenas se contesta, bien o mal: no hace falta encontrar la correcta.
  // Al completar la ronda, en su lugar van cómo salió y qué conviene hacer. Se pasa con 9 de cada 10.
  // ultima: se está viendo la última pregunta que salió.
  function cierre(cuenta, contestada, ultima, largo) {
    var fin = contestada && ultima && cuenta.total >= (largo || RONDA), parte = cuenta.bien / cuenta.total;
    $('fin').hidden = !fin;
    $('siguiente').hidden = fin || !contestada;
    if (!fin) return;
    var aprueba = parte >= Registro.APRUEBA, pasa = aprueba && faltaNivel();
    $('fin-titulo').textContent = 'Ronda terminada: ' + cuenta.bien + ' de ' + cuenta.total;
    $('fin-texto').textContent = pasa ? 'Ya podés pasar de nivel.' :
      aprueba ? 'Es el último nivel, y te sale.' :
      parte < 0.6 && $('nivel').selectedIndex ? 'Si mañana te pasa lo mismo, bajá un nivel.' :
      'Seguí en este nivel: se pasa con ' + Math.ceil(Registro.APRUEBA * cuenta.total) + '.';
    $('subir').hidden = !pasa;
    // Una sola vez por ronda, aunque se vuelva a mirar esta pantalla.
    if (!cuenta.anotada) {
      cuenta.anotada = true;
      $('fin-guardado').textContent = '';
      Registro.anotar(EJERCICIO, $('nivel').selectedIndex + 1, cuenta.bien, cuenta.total).then(function (m) {
        $('fin-guardado').textContent = m && m + ' La ronda quedó guardada en este aparato.';
      });
      var r = Registro.resumen(EJERCICIO, $('nivel').selectedIndex + 1);
      $('fin-cuenta').textContent = 'En este nivel: ' + r.total + (r.total === 1 ? ' ronda terminada, ' : ' rondas terminadas, ') +
        r.aprobadas + ' con 90% o más. Últimas: ' + r.ultimas.join(' · ') + '.';
    }
  }

  // El último nivel elegido en otro aparato, si es más nuevo y todavía no se empezó.
  function traerNivel() {
    var antes = Registro.nivel(EJERCICIO);
    Registro.sincronizar().then(function () {
      var v = Registro.nivel(EJERCICIO), i = v && v.n - 1;
      if (!v || empezo || (antes && antes.f === v.f) || i === $('nivel').selectedIndex || !$('nivel').options[i]) return;
      $('nivel').selectedIndex = i;
      trayendo = true;
      $('nivel').dispatchEvent(new Event('change'));
      trayendo = false;
    });
  }

  // reiniciar: vuelve a empezar en el mismo nivel, con la cuenta en cero.
  function botones(reiniciar) {
    $('escuchar').addEventListener('click', function () { empezo = true; });
    $('nivel').addEventListener('change', function () {
      if (!trayendo) Registro.elegirNivel(EJERCICIO, $('nivel').selectedIndex + 1);
    });
    $('reiniciar').addEventListener('click', reiniciar);
    $('otra').addEventListener('click', function () {
      reiniciar();
      window.scrollTo(0, 0);
    });
    $('subir').addEventListener('click', function () {
      $('nivel').selectedIndex++;
      $('nivel').dispatchEvent(new Event('change'));
      window.scrollTo(0, 0);
    });
  }

  return { boton: boton, decir: decir, marcador: marcador, cierre: cierre, botones: botones, traerNivel: traerNivel };
})();
