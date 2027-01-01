/* Teoría mínima y dibujo de la figura en el bajo (4 cuerdas, Mi La Re Sol).
   Lo usan todas las partes de la herramienta, para que una figura se vea siempre igual. */
var Figuras = (function () {
  'use strict';

  var NOTAS = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  var LETRAS = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
  var ALTURAS = [0, 2, 4, 5, 7, 9, 11];
  // Con qué letra se escribe cada fundamental de NOTAS.
  var LETRA_RAIZ = [0, 0, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
  var CUERDAS = [{ n: 'Mi', alt: 4 }, { n: 'La', alt: 9 }, { n: 'Re', alt: 2 }, { n: 'Sol', alt: 7 }];

  // Cada grado: semitonos desde la fundamental, letras de distancia, y cómo se nombra.
  var GRADOS = {
    '1':  { s: 0,  l: 0, n: 'fundamental' },
    '♭3': { s: 3,  l: 2, n: 'tercera menor' },
    '3':  { s: 4,  l: 2, n: 'tercera mayor' },
    '♭5': { s: 6,  l: 4, n: 'quinta bemol' },
    '5':  { s: 7,  l: 4, n: 'quinta' },
    '♯5': { s: 8,  l: 4, n: 'quinta aumentada' },
    '♭7': { s: 10, l: 6, n: 'séptima menor' },
    '7':  { s: 11, l: 6, n: 'séptima mayor' }
  };

  // figura: por cuerda (Mi, La, Re, Sol), distancia en trastes desde la fundamental y grado.
  var TIPOS = [
    { id: 'maj',  nombre: 'mayor',       figura: [[0, '1'], [2, '5'],  null,      [1, '3']] },
    { id: 'min',  nombre: 'menor',       figura: [[0, '1'], [2, '5'],  null,      [0, '♭3']] },
    { id: '7',    nombre: '7',           figura: [[0, '1'], null,      [0, '♭7'], [1, '3']], sinQuinta: true },
    { id: 'maj7', nombre: 'maj7',        figura: [[0, '1'], null,      [1, '7'],  [1, '3']], sinQuinta: true },
    { id: 'm7',   nombre: 'm7',          figura: [[0, '1'], null,      [0, '♭7'], [0, '♭3']], sinQuinta: true },
    { id: 'dim',  nombre: 'disminuido',  figura: [[0, '1'], [1, '♭5'], null,      [0, '♭3']] },
    { id: 'aug',  nombre: 'aumentado',   figura: [[0, '1'], [3, '♯5'], null,      [1, '3']] },
    { id: 'm7b5', nombre: 'm7♭5',        figura: [[0, '1'], [1, '♭5'], [0, '♭7'], [0, '♭3']] }
  ];

  function tipo(id) {
    return TIPOS.filter(function (t) { return t.id === id; })[0];
  }

  // Nombre de una nota según su grado: la tercera menor de Do es Mi♭, no Re♯.
  // Si daría un nombre rebuscado (doble alteración, Mi♯, Do♭), usa el común.
  function nombreNota(raiz, grado) {
    return nombrar(raiz, GRADOS[grado].s, GRADOS[grado].l);
  }

  // Lo mismo para cualquier distancia: semitonos y letras desde la fundamental.
  function nombrar(raiz, semitonos, letras) {
    var alt = (raiz + semitonos) % 12;
    var letra = (LETRA_RAIZ[raiz] + letras) % 7;
    var dif = ((alt - ALTURAS[letra] + 18) % 12) - 6;
    if (dif === 0) return LETRAS[letra];
    if (Math.abs(dif) > 1 || ALTURAS.indexOf(alt) !== -1) return NOTAS[alt];
    return LETRAS[letra] + (dif > 0 ? '♯' : '♭');
  }

  // Traste de la fundamental en la cuerda Mi: del 5 al 16, donde el acorde suena claro.
  function trasteRaiz(raiz) {
    var t = (raiz - CUERDAS[0].alt + 12) % 12;
    return t < 5 ? t + 12 : t;
  }

  // Grabación de la fundamental en el bajo, en ese traste de la cuerda Mi (al aire = MIDI 28).
  function bajo(traste) { return 'bajo/' + (28 + traste) + '.mp3'; }

  // Notas de la figura, de la cuerda más grave a la más aguda. null = no se toca.
  function notas(raiz, idTipo, base) {
    return tipo(idTipo).figura.map(function (p, c) {
      if (!p) return null;
      return { cuerda: CUERDAS[c].n, traste: base + p[0], grado: p[1],
               nota: nombreNota(raiz, p[1]), descripcion: GRADOS[p[1]].n };
    });
  }

  // Dibujo horizontal, como una tablatura: Sol arriba, Mi abajo.
  function svg(raiz, idTipo, base) {
    var ns = notas(raiz, idTipo, base);
    var X0 = 62, AN = 66, Y0 = 30, AL = 46, TR = 5;
    var desde = Math.max(1, base - 1);
    var ancho = X0 + AN * TR + 10, alto = Y0 + AL * 3 + 62;
    var leido = ns.map(function (n, c) {
      return 'cuerda ' + CUERDAS[c].n + (n ? ' traste ' + n.traste + ', ' + n.nota : ' no se toca');
    }).join('; ');
    var s = '<svg class="mastil" viewBox="0 0 ' + ancho + ' ' + alto + '" role="img" aria-label="' + leido + '">';
    var i, x, y;
    for (i = 0; i <= TR; i++) {
      x = X0 + AN * i;
      s += '<line class="traste' + (desde === 1 && i === 0 ? ' cejuela' : '') + '" x1="' + x + '" x2="' + x +
           '" y1="' + Y0 + '" y2="' + (Y0 + AL * 3) + '"/>';
    }
    for (i = 0; i < TR; i++) {
      var t = desde + i;
      x = X0 + AN * (i + 0.5);
      if ([3, 5, 7, 9, 15, 17, 19].indexOf(t) !== -1) {
        s += '<circle class="marca" cx="' + x + '" cy="' + (Y0 + AL * 1.5) + '" r="6"/>';
      } else if (t === 12) {
        s += '<circle class="marca" cx="' + x + '" cy="' + (Y0 + AL * 0.5) + '" r="6"/>' +
             '<circle class="marca" cx="' + x + '" cy="' + (Y0 + AL * 2.5) + '" r="6"/>';
      }
      s += '<text class="num" x="' + x + '" y="' + (Y0 + AL * 3 + 50) + '">' + t + '</text>';
    }
    for (i = 0; i < 4; i++) {
      var c = 3 - i, n = ns[c];
      y = Y0 + AL * i;
      s += '<line class="cuerda" stroke-width="' + (1.5 + i * 0.9) + '" x1="' + X0 + '" x2="' + (X0 + AN * TR) +
           '" y1="' + y + '" y2="' + y + '"/>';
      s += '<text class="nombre" x="34" y="' + (y + 6) + '">' + CUERDAS[c].n + '</text>';
      if (!n) {
        s += '<text class="muda" x="' + (X0 - 10) + '" y="' + (y + 6) + '">×</text>';
      } else {
        x = X0 + AN * (n.traste - desde + 0.5);
        s += '<circle class="punto' + (n.grado === '1' ? ' raiz' : '') + '" cx="' + x + '" cy="' + y + '" r="20"/>' +
             '<text class="grado" x="' + x + '" y="' + (y + 7) + '">' + n.grado + '</text>';
      }
    }
    return s + '</svg>';
  }

  return { ULTIMO: 22, NOTAS: NOTAS, TIPOS: TIPOS, tipo: tipo, notas: notas, svg: svg, trasteRaiz: trasteRaiz, nombrar: nombrar, bajo: bajo };
})();
