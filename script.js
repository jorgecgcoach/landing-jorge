/* =========================================================
   JorgeCGCoach · Landing v2 — interacciones y animaciones
   Vanilla JS, sin librerías. Respeta prefers-reduced-motion.
   ========================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var seg = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };

  /* ---------- Loader (latido) ---------- */
  var loader = $('#loader');
  function start() { root.classList.add('ready'); }
  if (loader) {
    if (reduceMotion || sessionStorage.getItem('jcg-seen')) {
      loader.classList.add('skip'); start();
    } else {
      sessionStorage.setItem('jcg-seen', '1');
      var minTime = new Promise(function (r) { setTimeout(r, 1500); });
      var loaded = new Promise(function (r) { if (document.readyState === 'complete') r(); else window.addEventListener('load', r); });
      var cap = new Promise(function (r) { setTimeout(r, 3200); });
      Promise.race([Promise.all([minTime, loaded]), cap]).then(function () {
        loader.classList.add('done'); setTimeout(start, 250);
      });
    }
  } else { start(); }

  /* ---------- Menú móvil ---------- */
  var nav = $('#nav'), burger = $('#hamburger');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    document.body.style.overflow = open ? 'hidden' : '';
  }
  if (burger) {
    burger.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
    $$('#navLinks a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); burger.focus(); } });
  }

  /* ---------- Reveal al hacer scroll ---------- */
  var revealEls = $$('.reveal');
  var lineEls = $$('.reveal-line');
  if ('IntersectionObserver' in window && !reduceMotion) {
    // Las filas recortadas (clip-path al 100 %) no cuentan como visibles para
    // IntersectionObserver, así que observamos su lista contenedora.
    var parents = [];
    lineEls.forEach(function (el) { if (parents.indexOf(el.parentNode) < 0) parents.push(el.parentNode); });
    var lineIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        lineIO.unobserve(en.target);
        $$('.reveal-line', en.target).forEach(function (el, k) {
          el.style.transitionDelay = (k * 120) + 'ms';
          el.classList.add('visible');
          setTimeout(function () { el.classList.remove('reveal-line', 'visible'); el.style.transitionDelay = ''; }, 1300 + k * 120);
        });
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0 });
    parents.forEach(function (p) { lineIO.observe(p); });
  } else {
    lineEls.forEach(function (el) { el.classList.remove('reveal-line'); });
  }
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.classList.add('visible');
        io.unobserve(el);
        var i = parseFloat(getComputedStyle(el).getPropertyValue('--i')) || 0;
        setTimeout(function () { el.classList.remove('reveal', 'visible'); }, 1200 + i * 110);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: .12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
       revealEls.forEach(function (el) { el.classList.remove('reveal'); });
  }

  /* ---------- Enlace activo en el menú ---------- */
  var navMap = {};
  $$('#navLinks a[href^="#"]').forEach(function (a) { navMap[a.getAttribute('href').slice(1)] = a; });
  if ('IntersectionObserver' in window) {
    var secIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var link = navMap[en.target.id];
        if (link && en.isIntersecting) {
          $$('#navLinks a.active').forEach(function (l) { l.classList.remove('active'); });
          link.classList.add('active');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(navMap).forEach(function (id) { var s = document.getElementById(id); if (s) secIO.observe(s); });
  }

  /* =========================================================
     SECUENCIAS DE FOTOGRAMAS (vídeo IA que avanza con el scroll)
     ========================================================= */
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  function SeqPlayer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.base = canvas.getAttribute('data-seq');
    this.count = parseInt(canvas.getAttribute('data-count'), 10);
    this.frames = [];
    this.loaded = [];
    this.current = -1;
    this.started = false;
    this.mobile = window.innerWidth < 760;
    this.mzoom = parseFloat(canvas.getAttribute('data-mzoom') || '1.18');
    this.my = parseFloat(canvas.getAttribute('data-my') || '.5');
  }
  SeqPlayer.prototype.src = function (i) {
    var n = ('00' + (i + 1)).slice(-3);
    return this.base + (this.mobile ? '-m' : '') + '/f' + n + '.webp';
  };
  SeqPlayer.prototype.load = function (i, cb) {
    if (this.frames[i]) return;
    var self = this, img = new Image();
    img.decoding = 'async';
    img.onload = function () { self.loaded[i] = true; if (cb) cb(); else if (self.want === i) self.draw(i, true); };
    img.src = this.src(i);
    this.frames[i] = img;
  };
  SeqPlayer.prototype.start = function () {
    if (this.started) return;
    this.started = true;
    var self = this, order = [], step;
    // primero fotogramas repartidos, luego el resto: la animación se ve fluida pronto
    for (step = 8; step >= 1; step = step >> 1) {
      for (var i = 0; i < this.count; i += step) if (order.indexOf(i) < 0) order.push(i);
    }
    if (order.indexOf(this.count - 1) < 0) order.push(this.count - 1);
    var k = 0, active = 0;
    function next() {
      while (active < 6 && k < order.length) {
        active++;
        self.load(order[k++], function () { active--; if (self.want != null) self.draw(self.want, true); next(); });
      }
    }
    next();
  };
  SeqPlayer.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect();
    var w = Math.round(r.width * DPR), h = Math.round(r.height * DPR);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.current = -1; }
  };
  SeqPlayer.prototype.draw = function (i, force) {
    this.want = i;
    var j = i;
    while (j > 0 && !this.loaded[j]) j--;
    if (!this.loaded[j]) { j = i; while (j < this.count - 1 && !this.loaded[j]) j++; }
    if (!this.loaded[j] || (j === this.current && !force)) return;
    var img = this.frames[j], c = this.canvas, cw = c.width, ch = c.height;
    if (this.custom) { this.custom(img, cw, ch); this.current = j; return; }
    var iw = img.naturalWidth, ih = img.naturalHeight;
    // pantallas horizontales: cubrir; verticales (móvil): ajustar al ancho con un poco de zoom
    var sc = cw >= ch ? Math.max(cw / iw, ch / ih) : (cw / iw) * this.mzoom;
    var dw = iw * sc, dh = ih * sc;
    this.ctx.fillStyle = '#0E0C0A';
    this.ctx.fillRect(0, 0, cw, ch);
    var dy = cw >= ch ? (ch - dh) / 2 : (ch - dh) * this.my;
    this.ctx.drawImage(img, (cw - dw) / 2, dy, dw, dh);
    if (dh < ch) {
      // fundido de los bordes superior e inferior hacia el fondo
      var f = dh * .22, g;
      g = this.ctx.createLinearGradient(0, dy, 0, dy + f);
      g.addColorStop(0, 'rgba(14,12,10,1)'); g.addColorStop(1, 'rgba(14,12,10,0)');
      this.ctx.fillStyle = g; this.ctx.fillRect(0, dy - 1, cw, f + 1);
      g = this.ctx.createLinearGradient(0, dy + dh - f, 0, dy + dh);
      g.addColorStop(0, 'rgba(14,12,10,0)'); g.addColorStop(1, 'rgba(14,12,10,1)');
      this.ctx.fillStyle = g; this.ctx.fillRect(0, dy + dh - f, cw, f + 1);
    }
    this.current = j;
  };
  SeqPlayer.prototype.progress = function (p) {
    this.draw(Math.round(clamp(p, 0, 1) * (this.count - 1)));
  };

  var players = [];
  $$('.seq-canvas').forEach(function (c) {
    var pl = new SeqPlayer(c);
    pl.section = c.closest('section');
    pl.resize();
    pl.load(reduceMotion ? pl.count - 1 : 0);
    players.push(pl);
  });
  // los fotogramas se piden después de que cargue la portada, para no retrasarla
  function whenLoaded(fn) {
    if (document.readyState === 'complete') setTimeout(fn, 300);
    else window.addEventListener('load', function () { setTimeout(fn, 300); });
  }
  if ('IntersectionObserver' in window) {
    var seqIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        players.forEach(function (pl) { if (pl.section === en.target && !reduceMotion) whenLoaded(function () { pl.start(); }); });
        seqIO.unobserve(en.target);
      });
    }, { rootMargin: '150% 0px 150% 0px' });
    players.forEach(function (pl) { seqIO.observe(pl.section); });
  } else { players.forEach(function (pl) { pl.start(); }); }
  window.addEventListener('resize', function () { players.forEach(function (pl) { pl.resize(); pl.draw(pl.want || 0, true); }); });
  if (reduceMotion) players.forEach(function (pl) { pl.want = pl.count - 1; });

  // Textos que entran y salen según el avance (sección de las pesas)
  function fadeWindow(p, from, to) {
    var span = to - from, local = (p - from) / span;
    if (local < 0 || local > 1) return 0;
    var edge = .25;
    var o = Math.min(local / edge, 1);
    if (to < 1) o = Math.min(o, (1 - local) / edge);
    if (from === 0 && local < edge) o = 1;
    return clamp(o, 0, 1);
  }
  var piezasLines = $$('.seq-text .seq-line');
  function drawLines(scope, p) {
    $$('.seq-line', scope).forEach(function (ln) {
      var o = fadeWindow(p, parseFloat(ln.getAttribute('data-from')), parseFloat(ln.getAttribute('data-to')));
      ln.style.opacity = o.toFixed(3);
      ln.style.transform = 'translateY(' + ((1 - o) * 24).toFixed(1) + 'px)';
    });
  }

  /* ---------- Historia: columna → barra (textos y pie) ---------- */
  var story = $('#historia');
  var storyLines = $$('.story-line');
  var storyMeter = $('#storyMeter');
  var storyCaption = $('#storyCaption');
  var captions = [
    'Nada de reposo eterno ni estiramientos genéricos sin progresión.',
    'Analizamos tu historial, tus entrenos y qué movimientos te molestan.',
    'Progresamos la carga semana a semana según cómo responde tu espalda.',
    'Barra, CrossFit o Hyrox: vuelves a lo que te gusta, con confianza.'
  ];
  var lastStep = -1;
  function drawStory(p) {
    var step = Math.min(3, Math.floor(p * 4));
    storyLines.forEach(function (ln, k) {
      var local = (p * 4) - k;
      var o = k === 3 ? clamp(local * 3, 0, 1) : clamp(Math.min(local * 3, (1 - local) * 3), 0, 1);
      if (k === 0 && p < .05) o = 1;
      ln.style.opacity = o.toFixed(3);
      ln.style.transform = 'translateY(' + ((1 - o) * 30 * (local < .5 ? 1 : -1)).toFixed(1) + 'px)';
    });
    if (step !== lastStep && storyCaption) { storyCaption.textContent = captions[step]; lastStep = step; }
    if (storyMeter) storyMeter.style.transform = 'scaleX(' + p.toFixed(3) + ')';
  }
  if (reduceMotion) { storyLines.forEach(function (l) { l.style.opacity = 1; l.style.transform = 'none'; }); piezasLines.forEach(function (l) { l.style.opacity = 1; }); }


  /* =========================================================
     ESCENARIO DE LA PORTADA: la columna cae, gira sola y se despieza
     ========================================================= */
  var stage = null;
  (function () {
    var spinC = $('#spinCanvas'), anaC = $('#anaCanvas');
    if (!spinC || !anaC || reduceMotion) return;
    var veil = $('#stageVeil'), shade = $('#stageShade'), linesBox = $('#stageLines');
    var FW = 1178, FH = 662;                       // tamaño de los fotogramas
    var SPIN_BOX = [0, 0, FW, FH];                  // recorte de los fotogramas del giro
    var box = spinC.getAttribute('data-box');
    if (box) SPIN_BOX = box.split(',').map(Number);
    var zoom = 0;   // 0 = columna pequeña y centrada, 1 = tamaño completo del despiece
    function geom(cw, ch) {
      var land = cw >= ch;
      var full = land ? Math.min(cw / FW, ch / FH) : (cw * 2.4) / FW;
      var small = land ? full * .56 : full * .66;
      var s = small + (full - small) * zoom;
      var dw = FW * s, dh = FH * s;
      return { s: s, ox: (cw - dw) / 2, oy: land ? (ch - dh) / 2 : (ch - dh) * (.42 - .1 * zoom) };
    }
    var spin = new SeqPlayer(spinC), ana = new SeqPlayer(anaC);
    spin.mobile = ana.mobile = false;
    spin.custom = function (img, cw, ch) {
      var g = geom(cw, ch), ctx = this.ctx;
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(img, g.ox + SPIN_BOX[0] * g.s, g.oy + SPIN_BOX[1] * g.s, SPIN_BOX[2] * g.s, SPIN_BOX[3] * g.s);
    };
    ana.custom = function (img, cw, ch) {
      var g = geom(cw, ch), ctx = this.ctx;
      ctx.fillStyle = '#0E0C0A'; ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, g.ox, g.oy, FW * g.s, FH * g.s);
    };
    [spin, ana].forEach(function (pl) { pl.resize(); pl.load(0); });
    whenLoaded(function () { spin.start(); setTimeout(function () { ana.start(); }, 400); });
    window.addEventListener('resize', function () { spin.resize(); ana.resize(); spin.draw(spin.want || 0, true); ana.draw(ana.want || 0, true); });

    var anaLines = $$('.seq-line', linesBox);
    stage = {
      update: function (y) {
        if (!phaseB) return;
        var tB = clamp((y - phaseA) / phaseB, 0, 1);
        var tC = clamp((y - phaseA - phaseB) / phaseC, 0, 1);
        // velo: la portada desaparece mientras cae la columna
        veil.style.opacity = clamp(tB / .4, 0, 1).toFixed(3);
        // caída con rebote: da una vuelta completa mientras cae y aterriza de frente,
        // en la misma postura con la que empieza el despiece
        var fall = bounceOut(clamp(tB / .75, 0, 1));
        var turn = clamp(tB / .85, 0, 1);
        var spinVis = tB > 0 && tC < .04;
        spinC.style.opacity = spinVis ? 1 : 0;
        spinC.style.transform = 'translateY(' + ((1 - fall) * -110).toFixed(2) + 'vh)';
        if (spinVis) spin.draw(Math.round((1 - Math.pow(1 - turn, 2)) * spin.count) % spin.count, true);
        // despiece guiado por el scroll; crece desde el tamaño pequeño
        zoom = 1 - Math.pow(1 - clamp(tC / .3, 0, 1), 3);
        var aOp = tC > 0 ? 1 : 0;
        anaC.style.opacity = aOp;
        shade.style.opacity = clamp(tC / .2, 0, 1).toFixed(3);
        if (tC > 0) ana.draw(Math.round(clamp(tC, 0, 1) * (ana.count - 1)), true);
        // textos
        linesBox.style.opacity = clamp((tB - .75) / .25, 0, 1).toFixed(3);
        anaLines.forEach(function (ln) {
          var o = fadeWindow(tC, parseFloat(ln.getAttribute('data-from')), parseFloat(ln.getAttribute('data-to')));
          ln.style.opacity = o.toFixed(3);
          ln.style.transform = 'translateY(' + ((1 - o) * 24).toFixed(1) + 'px)';
        });
      }
    };
  })();

  /* =========================================================
     BUCLE DE SCROLL (un solo rAF)
     ========================================================= */
  var progress = $('#scrollProgress');
  var mobileCta = $('#mobileCta');
  var hero = $('#hero'), heroPin = $('#heroPin'), finalSec = $('#empieza');
  var heroPinDist = 0, phaseA = 0, phaseB = 0, phaseC = 0;
  var heroFigure = $('.hero-figure');
  var driftEls = $$('[data-drift]');
  var hxSecs = $$('[data-hscroll]');
  var heroWord2 = $('#heroWord2'), heroChars = [];
  var lastY = window.scrollY, ticking = false;

  function sectionProgress(el) {
    var r = el.getBoundingClientRect();
    var total = el.offsetHeight - window.innerHeight;
    return total > 0 ? clamp(-r.top / total, 0, 1) : 0;
  }

  function onScroll() {
    var y = window.scrollY, vh = window.innerHeight;
    var max = document.documentElement.scrollHeight - vh;
    if (progress) progress.style.transform = 'scaleX(' + (max > 0 ? y / max : 0).toFixed(4) + ')';

    // nav: ocultar al bajar, mostrar al subir
    if (!nav.classList.contains('open')) {
      if (y > lastY + 4 && y > vh * .6) nav.classList.add('hidden');
      else if (y < lastY - 4 || y < 80) nav.classList.remove('hidden');
    }

    // CTA móvil
    if (mobileCta) {
      var past = y > vh * .8;
      var atEnd = finalSec ? finalSec.getBoundingClientRect().top < vh * .9 : false;
      mobileCta.classList.toggle('show', past && !atEnd);
    }

    if (!reduceMotion) {
      // parallax del retrato
      if (heroFigure && y < vh * 1.2 && window.innerWidth > 900) {
        heroFigure.style.transform = 'translateX(-50%) translateY(' + (Math.max(0, y - heroPinDist) * .12).toFixed(1) + 'px)';
      }
      // palabras gigantes que se desplazan
      driftEls.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var t = (r.top + r.height / 2 - vh / 2) / vh;
        el.style.translate = (t * -14).toFixed(2) + 'vw 0';
      });
      // secuencias de fotogramas + textos
      players.forEach(function (pl) {
        var r = pl.section.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) {
          var sp = sectionProgress(pl.section);
          pl.progress(sp);
          if (pl.section === story) drawStory(sp); else drawLines(pl.section, sp);
        }
      });
      // secciones que se desplazan en horizontal al bajar (testimonios)
      hxSecs.forEach(function (sec) {
        var hr = sec.getBoundingClientRect();
        if (hr.top < vh && hr.bottom > 0) {
          var track = $('[data-htrack]', sec);
          var dist = Math.max(0, track.scrollWidth - window.innerWidth);
          track.style.transform = 'translate3d(' + (-sectionProgress(sec) * dist).toFixed(1) + 'px,0,0)';
        }
      });
      if (stage) stage.update(y);
      // DOLOR LUMBAR cae letra a letra bajo FUERZA
      if (heroChars.length && y < phaseA * 1.5 + 10) {
        var t = clamp(y / Math.max(1, phaseA * .8), 0, 1), n = heroChars.length;
        heroChars.forEach(function (c, k) {
          var start = (k / n) * .55;
          var e = bounceOut(clamp((t - start) / .45, 0, 1));
          c.style.transform = 'translateY(' + ((1 - e) * -120).toFixed(1) + 'vh) rotate(' + ((1 - e) * c._r).toFixed(1) + 'deg)';
          c.style.opacity = e > 0 ? 1 : 0;
        });
      }
    }
    lastY = y; ticking = false;
  }
  function requestTick() { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }
  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', function () {
    if (window.innerWidth <= 900 && heroFigure) heroFigure.style.transform = '';
    requestTick();
  });
  onScroll();

  // portada fija: la página no baja hasta que DOLOR LUMBAR ha caído
  function sizeHero() {
    if (!heroPin || !hero) return;
    if (reduceMotion) { heroPin.style.height = ''; hero.style.top = ''; heroPinDist = 0; return; }
    var vh = window.innerHeight, hh = hero.offsetHeight;
    phaseA = Math.round(vh * .7);                                   // caen las letras
    phaseB = Math.round(vh * .9);                                   // cae la columna y desaparece la portada
    phaseC = Math.round(vh * (window.innerWidth > 900 ? 4.6 : 4));  // despiece
    heroPinDist = phaseA + phaseB + phaseC;
    heroPin.style.height = (hh + heroPinDist) + 'px';
    hero.style.top = Math.min(0, vh - hh) + 'px';
  }
  sizeHero();
  window.addEventListener('resize', sizeHero);

  // altura de cada sección horizontal según el ancho real de su pista
  function sizeHScroll() {
    hxSecs.forEach(function (sec) {
      var track = $('[data-htrack]', sec);
      if (reduceMotion) { sec.style.height = ''; return; }
      var dist = Math.max(0, track.scrollWidth - window.innerWidth);
      sec.style.height = (window.innerHeight + dist * 1.15) + 'px';
    });
  }
  sizeHScroll();
  window.addEventListener('resize', sizeHScroll);
  window.addEventListener('load', function () { sizeHScroll(); requestTick(); });


  /* =========================================================
     ANIMACIONES DE TEXTO
     ========================================================= */
  function bounceOut(x) {
    var n1 = 7.5625, d1 = 2.75;
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + .75;
    if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + .9375;
    return n1 * (x -= 2.625 / d1) * x + .984375;
  }
  // Parte un texto en palabras y letras, manteniendo <br> y la lectura accesible
  function splitChars(el) {
    var label = el.textContent.replace(/\s+/g, ' ').trim();
    var idx = 0, frag = document.createDocumentFragment();
    Array.prototype.slice.call(el.childNodes).forEach(function (node) {
      if (node.nodeType === 1 && node.tagName === 'BR') { frag.appendChild(document.createElement('br')); return; }
      var txt = node.textContent;
      txt.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
        var w = document.createElement('span'); w.className = 'sw'; w.setAttribute('aria-hidden', 'true');
        Array.prototype.forEach.call(part, function (ch) {
          var c = document.createElement('span'); c.className = 'ch'; c.textContent = ch;
          c.style.setProperty('--c', idx++);
          c.style.setProperty('--r', ((Math.random() * 50) - 25).toFixed(0) + 'deg');
          w.appendChild(c);
        });
        frag.appendChild(w);
      });
    });
    el.textContent = '';
    el.appendChild(frag);
    el.setAttribute('aria-label', label);
    return idx;
  }
  function splitWords(el) {
    var label = el.textContent.replace(/\s+/g, ' ').trim();
    el.textContent = '';
    label.split(' ').forEach(function (word, i) {
      var m = document.createElement('span'); m.className = 'wm'; m.setAttribute('aria-hidden', 'true');
      var w = document.createElement('span'); w.className = 'wi'; w.textContent = word; w.style.setProperty('--c', i);
      m.appendChild(w); el.appendChild(m); el.appendChild(document.createTextNode(' '));
    });
    el.setAttribute('aria-label', label);
  }

  if (!reduceMotion && 'IntersectionObserver' in window) {
    // Portada: letras de DOLOR LUMBAR
    if (heroWord2) {
      splitChars(heroWord2);
      heroChars = $$('.ch', heroWord2);
      heroChars.forEach(function (c) { c._r = (Math.random() * 60) - 30; c.style.opacity = 0; });
      requestTick();
    }
    // Asesoría: letras que caen
    $$('.fall-text').forEach(splitChars);
    $$('.fall-item strong').forEach(splitChars);
    var fallIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('fall-in');
        fallIO.unobserve(en.target);
      });
    }, { threshold: .35 });
    $$('.fall-text, .fall-item').forEach(function (el, i) { el.style.setProperty('--d', (i * 140) + 'ms'); fallIO.observe(el); });

    // ¿Te suena?: palabras que suben desde una máscara
    $$('.words-up .pain-big').forEach(splitWords);
    var wordsIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('words-in');
        wordsIO.unobserve(en.target);
      });
    }, { threshold: .4 });
    $$('.words-up').forEach(function (el) { wordsIO.observe(el); });

    // Método: los recuadros caen, golpean y levantan polvo
    var dropIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        dropIO.unobserve(en.target);
        dropCard(en.target);
      });
    }, { threshold: .45 });
    $$('.drop-card').forEach(function (el) { el.classList.add('drop-wait'); dropIO.observe(el); });
  } else {
    $$('.fall-text, .fall-item').forEach(function (el) { el.classList.add('fall-in'); });
  }

  function dropCard(card) {
    card.classList.remove('drop-wait');
    var fall = card.animate([
      { transform: 'translateY(-70vh) rotate(-2deg)', opacity: 1 },
      { transform: 'translateY(0) rotate(0deg)', opacity: 1 }
    ], { duration: 620, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'backwards' });
    fall.onfinish = function () {
      card.animate([
        { transform: 'scale(1.03, .9)', transformOrigin: '50% 100%' },
        { transform: 'scale(.99, 1.03)', transformOrigin: '50% 100%', offset: .45 },
        { transform: 'scale(1, 1)', transformOrigin: '50% 100%' }
      ], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
      dust(card);
      var parent = card.parentNode;
      parent.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(4px)' }, { transform: 'translateY(-2px)' }, { transform: 'translateY(0)' }], { duration: 260 });
    };
  }
  function dust(card) {
    var wrap = document.createElement('span');
    wrap.className = 'dust';
    wrap.setAttribute('aria-hidden', 'true');
    card.appendChild(wrap);
    var w = card.offsetWidth, N = 26;
    for (var i = 0; i < N; i++) {
      var d = document.createElement('i');
      var size = 10 + Math.random() * 26;
      var x = Math.random() * w;
      var dir = x < w / 2 ? -1 : 1;
      d.style.width = d.style.height = size + 'px';
      d.style.left = (x - size / 2) + 'px';
      wrap.appendChild(d);
      d.animate([
        { transform: 'translate(0,0) scale(.3)', opacity: .75 },
        { transform: 'translate(' + (dir * (25 + Math.random() * 90)) + 'px,' + (-(10 + Math.random() * 55)) + 'px) scale(' + (1.4 + Math.random()) + ')', opacity: 0 }
      ], { duration: 800 + Math.random() * 700, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    }
    setTimeout(function () { wrap.remove(); }, 1700);
  }

  /* ---------- Luz del hero que sigue al ratón ---------- */
  var heroLight = $('#heroLight');
  if (heroLight && finePointer && !reduceMotion) {
    hero.addEventListener('pointermove', function (e) {
      var x = (e.clientX / window.innerWidth) * 100;
      heroLight.style.setProperty('--lx', (40 + x * .2).toFixed(1) + '%');
    });
  }

  /* =========================================================
     TEST DE 3 TOQUES (no guarda ni envía datos)
     ========================================================= */
  var quiz = $('#quiz');
  if (quiz) {
    var steps = $$('.quiz-step', quiz);
    var answers = {};
    var FORM = 'https://wa.me/34722663744?text=Hola%20Jorge%2C%20quiero%20solicitar%20una%20revisi%C3%B3n%20sobre%20mi%20dolor%20de%20espalda%20para%20ver%20c%C3%B3mo%20podr%C3%ADa%20solucionarse.';
    var DM = 'https://ig.me/m/jorgeecantos';
    var G_ENTRENO = 'https://claude.ai/artifact/V8bZkJT4zvkuQY9ELNEtMu';
    var G_HERNIA = 'https://claude.ai/artifact/FKhpho1Y9qiiU35FKDiA19';
    var sportTxt = { fuerza: 'en el gimnasio', crossfit: 'en CrossFit', hyrox: 'en Hyrox', volver: 'al volver a entrenar' };

    function result() {
      var pain = answers.pain, goal = answers.goal, sp = sportTxt[answers.sport] || '';
      var r;
      if (goal === 'plan') {
        r = {
          t: 'Solicita tu valoración inicial',
          d: 'Quieres un plan hecho para ti. Escríbeme por WhatsApp y en la videollamada vemos tu caso ' + sp + ' y cómo te ayudaría la asesoría 1:1 de 12 semanas.',
          cta: ['Solicitar valoración', FORM], alt: ['Prefiero escribirte por Instagram', DM]
        };
      } else if (pain === 'hernia') {
        r = {
          t: 'Empieza por la Guía HERNIA',
          d: 'Los 3 ejercicios con los que empezaría si entrenas ' + sp + ' y tienes una hernia lumbar. Cuando quieras un plan para tu caso, pide la valoración.',
          cta: ['Abrir Guía HERNIA', G_HERNIA], alt: ['O escribe HERNIA por DM', DM]
        };
      } else if (pain === 'tecnica' || pain === 'miedo') {
        r = {
          t: 'Mándame tu peso muerto',
          d: 'Escríbeme PESO por Instagram con un vídeo de tu levantamiento y te respondo con feedback en audio sobre tu técnica.',
          cta: ['Escribir PESO por DM', DM], alt: ['Ver la Guía ENTRENO', G_ENTRENO]
        };
      } else {
        r = {
          t: 'Empieza por la Guía ENTRENO',
          d: 'El semáforo antes de entrenar: cómo decidir si hoy toca apretar, ajustar o bajar el ritmo ' + sp + ' para que el dolor deje de volver.',
          cta: ['Abrir Guía ENTRENO', G_ENTRENO], alt: ['O escribe ENTRENO por DM', DM]
        };
      }
      $('#quizTitle').textContent = r.t;
      $('#quizText').textContent = r.d;
      var c = $('#quizCta'), a = $('#quizAlt');
      c.textContent = r.cta[0]; c.href = r.cta[1];
      a.textContent = r.alt[0]; a.href = r.alt[1];
    }

    function go(n) {
      quiz.setAttribute('data-step', n);
      steps.forEach(function (s, k) { s.classList.toggle('is-active', k === n); });
      if (n === 3) { result(); setTimeout(function () { $('#quizResult').focus({ preventScroll: true }); }, 50); }
      else { var b = $('button', steps[n]); if (b && n > 0) b.focus({ preventScroll: true }); }
    }

    steps.forEach(function (s, k) {
      $$('button', s).forEach(function (b) {
        b.addEventListener('click', function () {
          $$('button', s).forEach(function (x) { x.classList.remove('picked'); });
          b.classList.add('picked');
          answers[s.getAttribute('data-q')] = b.getAttribute('data-v');
          setTimeout(function () { go(k + 1); }, reduceMotion ? 0 : 280);
        });
      });
    });
    $('#quizRestart').addEventListener('click', function () {
      answers = {};
      $$('.picked', quiz).forEach(function (x) { x.classList.remove('picked'); });
      go(0); $('button', steps[0]).focus({ preventScroll: true });
    });
  }

  /* ---------- Fachada de YouTube (carga el iframe al pulsar) ---------- */
  $$('.yt-facade').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var file = btn.getAttribute('data-video');
      if (file) {
        // vídeo propio: se carga solo al pulsar
        var v = document.createElement('video');
        v.src = file; v.controls = true; v.autoplay = true; v.playsInline = true; v.preload = 'auto';
        v.setAttribute('playsinline', '');
        v.setAttribute('aria-label', btn.getAttribute('data-title') || 'Testimonio en vídeo');
        btn.replaceWith(v);
        v.play().catch(function () {});
        v.addEventListener('play', function () {
          $$('.voice video').forEach(function (o) { if (o !== v) o.pause(); });
        });
        return;
      }
      var id = btn.getAttribute('data-yt');
      var iframe = document.createElement('iframe');
      iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0';
      iframe.title = btn.getAttribute('data-title') || 'Vídeo de YouTube';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      iframe.loading = 'lazy';
      btn.replaceWith(iframe);
    });
  });

  /* ---------- FAQ: acordeón suave, uno abierto ---------- */
  var items = $$('.faq-item');
  items.forEach(function (d) {
    var summary = $('summary', d), body = $('.faq-body', d);
    summary.addEventListener('click', function (e) {
      if (reduceMotion || !body.animate) return;
      e.preventDefault();
      if (d.open) {
        var h = body.offsetHeight;
        body.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = function () { d.open = false; };
      } else {
        items.forEach(function (o) { if (o !== d && o.open) o.open = false; });
        d.open = true;
        var h2 = body.offsetHeight;
        body.animate([{ height: '0px', opacity: 0 }, { height: h2 + 'px', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.22,1,.36,1)' });
      }
    });
  });

  /* ---------- Botones magnéticos (solo ratón) ---------- */
  if (finePointer && !reduceMotion) {
    $$('.magnetic').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        var x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        b.style.transform = 'translate(' + (x * .18).toFixed(1) + 'px,' + (y * .28).toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }
})();
