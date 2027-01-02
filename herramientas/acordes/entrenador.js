/* Acorde suelto: suena un acorde y se dice de qué tipo es. Los primeros niveles usan siempre la
   misma nota, así lo único que cambia es el tipo. Se sigue probando hasta acertar; cuenta el primer intento.
   En el teléfono se recuerdan sólo el nivel, las inversiones y las últimas respuestas de cada tipo,
   para repetir más lo que se confunde. No hay historial ni puntajes, a propósito. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FIJA = 9;   // La: la nota de los niveles con fija
  var NIVELES = [
    { tipos: ['maj', 'min'], fija: true },
    { tipos: ['maj', 'min', '7'], fija: true },
    { tipos: ['maj', 'min', '7'] },
    { tipos: ['maj', 'min', '7', 'maj7'] },
    { tipos: ['maj', 'min', '7', 'maj7', 'm7'] },
    { tipos: ['maj', 'min', '7', 'maj7', 'm7', 'dim'] },
    { tipos: ['maj', 'min', '7', 'maj7', 'm7', 'dim', 'aug'] },
    { tipos: ['maj', 'min', '7', 'maj7', 'm7', 'dim', 'aug', 'm7b5'] }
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
  // Con cuál se compara cada tipo: el que difiere en una sola nota. Si no está en el nivel, el siguiente.
  var VECINOS = { maj: ['min'], min: ['maj'], '7': ['maj7', 'maj'], maj7: ['7'], m7: ['7'], dim: ['min'], aug: ['maj'], m7b5: ['m7'] };
  var BAJO = { 3: 'la tercera', 4: 'la tercera', 6: 'la quinta', 7: 'la quinta', 10: 'la séptima', 11: 'la séptima' };
  var CLAVE = 'acordes-entrenador-v2', MEMORIA = 12;
  var PAUSA = 1.8, PASO = 1;   // segundos entre acordes, y entre notas del bajo

  // Cada pregunta: clip (grabación), primera respuesta, errados, y lista cuando ya se acertó.
  var nivel = 0, preguntas = [], pos = -1, proximo = null;
  var bolsa = [], recientes = [];
  var porTipo = {};   // tipo que sonó -> últimas respuestas dadas
  var cuenta = { bien: 0, total: 0 };

  NIVELES.forEach(function (n, i) {
    var previo = i ? NIVELES[i - 1].tipos : [];
    var nuevos = n.tipos.filter(function (t) { return previo.indexOf(t) === -1; });
    var texto = nuevos.length ? (i ? '+ ' : '') + nuevos.map(function (t) { return Figuras.tipo(t).nombre; }).join(', ') : 'los mismos';
    if (n.fija) texto += ', siempre en ' + Figuras.NOTAS[FIJA];
    else if (i && NIVELES[i - 1].fija) texto += ', con cualquier nota';
    $('nivel').add(new Option((i + 1) + ': ' + texto, i));
  });

  function azar(lista) { return lista[Math.floor(Math.random() * lista.length)]; }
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
    NIVELES[nivel].tipos.forEach(function (t) {
      var n = {};
      errores(t).forEach(function (x) {
        n[x] = (n[x] || 0) + 1;
        if (n[x] >= 3 && (!mejor || n[x] > mejor.n)) mejor = { n: n[x], era: t, dijo: x };
      });
    });
    return mejor;
  }

  // --- qué acorde toca

  // Cada vuelta trae todos los tipos la misma cantidad de veces, más una repetición del que más falla.
  // Son ocho o más por vuelta: con menos, el último se adivina por descarte.
  function sacarTipo() {
    if (!bolsa.length) {
      var tipos = NIVELES[nivel].tipos, peor = null, tasa = 0.25;
      while (bolsa.length < 8) bolsa = bolsa.concat(tipos);
      tipos.forEach(function (t) {
        var total = (porTipo[t] || []).length, mal = errores(t).length;
        if (total >= 4 && mal / total > tasa) { peor = t; tasa = mal / total; }
      });
      if (peor) bolsa.push(peor);
    }
    return bolsa.splice(Math.floor(Math.random() * bolsa.length), 1)[0];
  }

  // Sólo alturas e inversiones en las que están grabados todos los tipos del nivel: así la octava
  // no delata la respuesta, y siempre se puede comparar cambiando nada más que el tipo.
  function sortear() {
    var n = NIVELES[nivel], t = sacarTipo(), c, intentos = 0;
    do {
      var raiz = n.fija ? FIJA : Math.floor(Math.random() * 12);
      c = azar(azar(Clips.lugares(raiz, n.tipos, $('inversiones').checked, t)));
    } while (recientes.slice(n.fija ? -3 : -20).indexOf(c.a) !== -1 && intentos++ < 50);
    recientes.push(c.a);
    if (recientes.length > 20) recientes.shift();
    return c;
  }

  function nueva() {
    preguntas.push({ clip: proximo || sortear(), primera: null, errados: [], lista: false });
    proximo = null;
    pos = preguntas.length - 1;
  }

  // --- sonido

  function avisar(texto) {
    $('aviso').textContent = texto || '';
    $('aviso').hidden = !texto;
  }

  function sonar(rutas, pausa) {
    avisar();
    Sonido.seguidos([].concat(rutas), pausa || 0).catch(function () {
      avisar('No se pudo cargar el sonido. Revisá la conexión y probá de nuevo.');
    });
  }

  // El mismo acorde en otro tipo: misma nota, misma octava.
  function enTipo(q, t) { return Clips.parecido(q.clip.r, t, q.clip).a; }

  // Con qué se compara: con lo que se contestó mal, o con el más parecido del nivel.
  function rival(q) {
    if (q.primera !== q.clip.t) return q.primera;
    return VECINOS[q.clip.t].filter(function (t) { return NIVELES[nivel].tipos.indexOf(t) !== -1; })[0];
  }

  function tercera(q) { return Figuras.tipo(q.clip.t).figura[3][1] === '3' ? 4 : 3; }

  // --- respuestas y pantalla

  function responder(q, t) {
    var bien = t === q.clip.t;
    if (!q.primera) {
      q.primera = t;
      porTipo[q.clip.t] = (porTipo[q.clip.t] || []).concat(t).slice(-MEMORIA);
      guardar();
      cuenta.total++;
      if (bien) cuenta.bien++;
    }
    if (bien) q.lista = true;
    else if (q.errados.indexOf(t) === -1) q.errados.push(t);
    pintar(t);
    if (!bien) { sonar(enTipo(q, t)); return; }
    // Repetir el correcto sólo después de un error: que sea lo último que queda en el oído.
    if (q.errados.length) sonar(q.clip.a);
    // Dejar bajado el próximo, para que no haya espera.
    proximo = sortear();
    Sonido.cargar(proximo.a).catch(function () {});
  }

  // Sólo antes de la primera pregunta: los tipos del nivel, uno detrás de otro, en cada altura que va a salir.
  function pintarEjemplos(n, antes) {
    var grupos = antes && n.fija ? Clips.lugares(FIJA, n.tipos, false, n.tipos[0]) : [];
    $('ejemplos').hidden = !grupos.length;
    if (!grupos.length) return;
    $('ejemplos-detalle').textContent = 'En cada altura suena ' + n.tipos.map(function (t) { return nombre(FIJA, t); }).join(' → ') + '.';
    $('alturas').innerHTML = '';
    $('alturas').classList.toggle('tres', grupos.length === 3);
    grupos.sort(function (a, b) { return a[0].n[0] - b[0].n[0]; }).forEach(function (g, i) {
      $('alturas').appendChild(Entrenar.boton(['Grave', 'Medio', 'Agudo'][i], '', function () {
        sonar(n.tipos.map(function (t) { return Clips.parecido(FIJA, t, g[0]).a; }), PAUSA);
      }));
    });
  }

  function pintar(ultimo) {
    var q = preguntas[pos], n = NIVELES[nivel];
    $('nota-fija').hidden = !n.fija;
    $('escuchar').textContent = q ? 'Escuchar' : 'Empezar';
    pintarEjemplos(n, !q);
    $('anterior').disabled = pos < 1;
    $('marcador').textContent = Entrenar.marcador(cuenta);
    $('reiniciar').hidden = !cuenta.total;
    Entrenar.cierre(cuenta, q && q.primera, pos === preguntas.length - 1);
    var c = confusion();
    $('confusion').textContent = c ? 'Últimamente, cuando suena ' + Figuras.tipo(c.era).nombre +
      ' solés decir ' + Figuras.tipo(c.dijo).nombre + '.' : '';
    $('paso-tipo').hidden = !q || q.lista;
    $('resultado').hidden = !q || !q.lista;
    $('veredicto').hidden = true;
    if (!q) return;

    if (!q.lista) {
      $('tipos').innerHTML = '';
      n.tipos.forEach(function (t) {
        var b = Entrenar.boton(Figuras.tipo(t).nombre, '', function () { responder(q, t); });
        b.classList.toggle('errado', q.errados.indexOf(t) !== -1);
        $('tipos').appendChild(b);
      });
      if (ultimo) Entrenar.decir('veredicto', false, 'No es ' + Figuras.tipo(ultimo).nombre + '. Escuchá la diferencia y probá otra vez.');
      return;
    }

    var clip = q.clip, erro = q.primera !== clip.t;
    Entrenar.decir('veredicto', true, 'Es ' + Figuras.tipo(clip.t).nombre + '.' +
      (erro ? ' Primero dijiste ' + Figuras.tipo(q.primera).nombre + '.' : ''));
    $('titulo').textContent = nombre(clip.r, clip.t);
    $('como-suena').textContent = SUENA[clip.t];
    $('diferencia-detalle').textContent = nombre(clip.r, clip.t) + ' → ' + nombre(clip.r, rival(q));
    $('notas-detalle').textContent = Figuras.NOTAS[clip.r] + ' → ' + Figuras.nombrar(clip.r, tercera(q), 2);
    $('inversion').hidden = clip.i === 0;
    $('inversion').textContent = 'La guitarra tocó una inversión: en el bajo está ' + (BAJO[clip.i] || '') +
      '. La figura de abajo va con la fundamental.';
    $('dibujo').innerHTML = Figuras.svg(clip.r, clip.t, Figuras.trasteRaiz(clip.r));
  }

  // --- eventos

  function escuchar() { sonar(preguntas[pos].clip.a); }

  // Cambió el nivel o las inversiones, o se pidió: volver a empezar, con la cuenta en cero.
  function reiniciar() {
    Sonido.parar();
    guardar();
    preguntas = []; pos = -1; proximo = null; bolsa = [];
    cuenta = { bien: 0, total: 0 };
    avisar();
    pintar();
  }

  function mover(a) {
    if (a < preguntas.length) pos = a;
    else nueva();
    pintar();
    escuchar();
    window.scrollTo(0, 0);
  }

  $('escuchar').addEventListener('click', function () {
    if (pos < 0) { nueva(); pintar(); }
    escuchar();
  });
  $('siguiente').addEventListener('click', function () { mover(pos + 1); });
  $('anterior').addEventListener('click', function () { mover(pos - 1); });
  $('diferencia').addEventListener('click', function () {
    var q = preguntas[pos];
    sonar([q.clip.a, enTipo(q, rival(q))], PAUSA);
  });
  $('notas-bajo').addEventListener('click', function () {
    var q = preguntas[pos], t = Figuras.trasteRaiz(q.clip.r);
    sonar([t, t + tercera(q)].map(Figuras.bajo), PASO);
  });
  $('nivel').addEventListener('change', function () { nivel = Number($('nivel').value); reiniciar(); });
  $('inversiones').addEventListener('change', reiniciar);
  Entrenar.botones(reiniciar);

  recordar();
  pintar();
  Entrenar.traerNivel();
  Clips.cargar().then(function () { $('escuchar').disabled = false; pintar(); }).catch(function () {
    avisar('No se pudo cargar la lista de sonidos. Revisá la conexión y recargá la página.');
  });
})();
