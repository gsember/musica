/* Vuelta: arma una progresión (un acorde por compás) y la hace sonar en redondo.
   La usan Progresiones y el ejercicio de completar. */
var Vuelta = (function () {
  'use strict';
  // Cada grado: semitonos y letras desde la tónica, y tipo de acorde.
  var G = {
    'I': [0, 0, 'maj'], 'IV': [5, 3, 'maj'], 'V': [7, 4, 'maj'], 'vi': [9, 5, 'min'], 'ii': [2, 1, 'min'],
    'ii m7': [2, 1, 'm7'], 'V 7': [7, 4, '7'], 'I maj7': [0, 0, 'maj7'],
    'I 7': [0, 0, '7'], 'IV 7': [5, 3, '7'],
    'i': [0, 0, 'min'], 'iv': [5, 3, 'min'], 'VII': [10, 6, 'maj'], 'VI': [8, 5, 'maj']
  };
  var CORTO = { maj: '', min: ' m', '7': ' 7', maj7: ' maj7', m7: ' m7' };
  var PULSOS = 4;


  // Traste de la fundamental lo más cerca posible de la tónica, para saltar poco.
  function traste(raiz, cerca) {
    var alto = Figuras.trasteRaiz(raiz), bajo = alto - 12;
    if (bajo < 1) return alto;
    return Math.abs(bajo - cerca) < Math.abs(alto - cerca) ? bajo : alto;
  }

  // De las grabaciones de un acorde, la que menos se mueve respecto de la anterior.
  function enlazar(raiz, tipo, previo) {
    if (!previo) return Clips.tipico(raiz, tipo);
    function salto(c) {
      var s = 0;
      c.n.forEach(function (x) {
        s += Math.min.apply(null, previo.n.map(function (y) { return Math.abs(x - y); }));
      });
      return s / c.n.length + Math.abs(c.n[c.n.length - 1] - previo.n[previo.n.length - 1]) / 2;
    }
    return Clips.buscar(raiz, tipo, true).sort(function (a, b) { return salto(a) - salto(b); })[0];
  }

  // Los compases de una vuelta: grado, clip (guitarra), nombre y traste (bajo).
  function armar(tonica, grados) {
    var elegidos = {}, previo = null, base = Figuras.trasteRaiz(tonica);
    if (base - 12 >= 3) base -= 12;
    return grados.map(function (grado) {
      var g = G[grado], raiz = (tonica + g[0]) % 12, clave = raiz + g[2];
      // El mismo acorde suena siempre igual dentro de la vuelta.
      if (!elegidos[clave]) elegidos[clave] = enlazar(raiz, g[2], previo);
      previo = elegidos[clave];
      return { grado: grado, clip: previo, nombre: nombre(tonica, grado),
               traste: raiz === tonica ? base : traste(raiz, base) };
    });
  }

  function nombre(tonica, grado) {
    var g = G[grado];
    return Figuras.nombrar(tonica, g[0], g[1]) + CORTO[g[2]];
  }

  // Reproductor. Se agenda un poco por adelantado contra el reloj de audio.
  // o: bpm(), clic() y bajo() se consultan en cada pulso; mostrar(i) avisa el compás que suena,
  // estado(sonando) cuándo arranca o para, y fallo() si no se pudo cargar.
  function reproductor(o) {
    var compases = [], sonando = false, turno = 0, reloj = null, pulso = 0, proximo = 0;
    var cola = [], fuentes = [], pantalla = null;

    function golpe(ctx, t, fuerte) {
      var osc = ctx.createOscillator(), g = ctx.createGain();
      osc.frequency.value = fuerte ? 1500 : 1000;
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.06);
      anotar({ f: osc });
    }

    function nota(ctx, buf, t, dura, nivel) {
      var f = ctx.createBufferSource(), g = ctx.createGain();
      f.buffer = buf;
      g.gain.setValueAtTime(nivel, t);
      g.gain.setValueAtTime(nivel, t + dura - 0.06);
      g.gain.linearRampToValueAtTime(0, t + dura);
      f.connect(g); g.connect(ctx.destination);
      f.start(t); f.stop(t + dura + 0.01);
      anotar({ f: f });
    }

    function anotar(x) {
      fuentes.push(x);
      x.f.onended = function () { fuentes.splice(fuentes.indexOf(x), 1); };
    }

    function agendar(ctx, buffers) {
      // Con la pantalla en otra cosa el navegador atiende menos seguido: agendar más lejos.
      var hasta = ctx.currentTime + (document.hidden ? 2.5 : 0.3);
      while (proximo < hasta) {
        var dura = 60 / o.bpm(), p = pulso - PULSOS;   // el primer compás es la cuenta
        if (p < 0 || o.clic()) golpe(ctx, proximo, pulso % PULSOS === 0);
        if (p >= 0 && p % PULSOS === 0) {
          var i = (p / PULSOS) % compases.length;
          var conBajo = o.bajo(), nivel = conBajo ? Sonido.JUNTOS : 1;
          nota(ctx, buffers[i], proximo, dura * PULSOS, nivel);
          if (conBajo) nota(ctx, buffers[compases.length + i], proximo, dura * PULSOS, nivel);
          cola.push({ t: proximo, i: i });
        }
        proximo += dura;
        pulso++;
      }
      var ver = null;
      while (cola.length && cola[0].t <= ctx.currentTime) ver = cola.shift();
      if (ver) o.mostrar(ver.i);
    }

    function pedirPantalla() {
      if (!navigator.wakeLock) return;
      navigator.wakeLock.request('screen').then(function (w) {
        if (sonando) pantalla = w; else w.release();
      }).catch(function () {});
    }

    function parar() {
      turno++;
      sonando = false;
      clearInterval(reloj);
      fuentes.slice().forEach(function (x) { try { x.f.stop(); } catch (e) { /* ya terminó */ } });
      cola = [];
      if (pantalla) { pantalla.release(); pantalla = null; }
      o.estado(false);
    }

    function arrancar(lista) {
      parar();
      compases = lista;
      var ctx = Sonido.contexto(), mio = ++turno;
      sonando = true;
      o.estado(true);
      // Primero las guitarras y después los bajos, en el mismo orden.
      var rutas = compases.map(function (c) { return c.clip.a; })
        .concat(compases.map(function (c) { return Figuras.bajo(c.traste); }));
      Promise.all(rutas.map(Sonido.cargar)).then(function (buffers) {
        if (mio !== turno) return;
        pulso = 0; cola = [];
        proximo = ctx.currentTime + 0.1;
        agendar(ctx, buffers);
        reloj = setInterval(function () { agendar(ctx, buffers); }, 50);
        pedirPantalla();
      }).catch(function () {
        if (mio !== turno) return;
        parar();
        o.fallo();
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && sonando) pedirPantalla();
    });

    return { arrancar: arrancar, parar: parar, sonando: function () { return sonando; } };
  }

  return { armar: armar, nombre: nombre, reproductor: reproductor };
})();
