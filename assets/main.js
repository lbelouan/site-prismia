/* Prismia : comportements communs à l'accueil et aux sous-pages. Chaque bloc s'efface si son élément est absent. */
(function(){
'use strict';
var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
var $ = function(s, r){ return (r || document).querySelector(s); };
var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
var hasIO = 'IntersectionObserver' in window;
var clamp = function(v){ return v < 0 ? 0 : v > 1 ? 1 : v; };

/* ---------- bouton fixe sur téléphone ---------- */
(function(){
  var dock = $('#dock'); if (!dock || !hasIO) return;
  var heroCta = $('#heroCta'), fin = $('#demo') || $('#bandeau'), heroVisible = true, finVisible = false;
  function update(){ dock.classList.toggle('on', !heroVisible && !finVisible); }
  if (heroCta) new IntersectionObserver(function(es){ heroVisible = es[0].isIntersecting; update(); }).observe(heroCta);
  else addEventListener('scroll', function(){ var v = scrollY < innerHeight * .6; if (v !== heroVisible) { heroVisible = v; update(); } }, {passive:true});
  if (fin) new IntersectionObserver(function(es){ finVisible = es[0].isIntersecting; update(); }, {rootMargin:'0px 0px -20% 0px'}).observe(fin);
})();

/* ---------- compteurs à rouleaux ---------- */
function measureDigits(el){
  var probe = document.createElement('span'), cs = getComputedStyle(el), w = [];
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-family:' + cs.fontFamily + ';font-weight:' + cs.fontWeight + ';font-stretch:' + cs.fontStretch + ';font-size:100px;letter-spacing:0';
  document.body.appendChild(probe);
  for (var d = 0; d < 10; d++) { probe.textContent = String(d); w.push(probe.getBoundingClientRect().width / 100); }
  document.body.removeChild(probe);
  w.ls = (parseFloat(cs.letterSpacing) || 0) / parseFloat(cs.fontSize); return w; // en em
}
// cols : nombre de colonnes fixes (les colonnes vides se replient), sinon une colonne par chiffre
function Odo(el, cols){
  this.el = el; this.n = cols || 0; this.w = measureDigits(el);
  var txt = el.getAttribute('data-value') || el.textContent;
  el.classList.add('odo'); el.setAttribute('role', 'img'); el.setAttribute('aria-label', txt);
  this.build(txt);
}
Odo.prototype.pad = function(txt){ var c = txt.split(''); if (this.n) while (c.length < this.n) c.unshift(' '); return c; };
Odo.prototype.build = function(txt){
  var el = this.el, chars = this.pad(txt); el.textContent = ''; this.cols = [];
  for (var i = 0; i < chars.length; i++) {
    var ch = chars[i];
    if (/[0-9]/.test(ch) || (this.n && ch === ' ')) {
      var c = document.createElement('span'); c.className = 'oc'; c.setAttribute('aria-hidden', 'true');
      var s = document.createElement('span'); s.className = 'os';
      var html = '<span> </span>'; for (var d = 0; d < 10; d++) html += '<span>' + d + '</span>';
      s.innerHTML = html; c.appendChild(s); el.appendChild(c);
      this.cols.push({c:c, s:s});
      this.set(this.cols.length - 1, ch === ' ' ? -1 : 0, true);
    } else {
      var t = document.createElement('span'); t.textContent = ch === ' ' ? '' : ch; t.setAttribute('aria-hidden', 'true');
      if (ch === '+' || ch === '%') t.className = 'sfx'; if (ch === ' ') t.className = 'sp';
      el.appendChild(t); this.cols.push(null);
    }
  }
};
Odo.prototype.set = function(i, d, instant){
  var col = this.cols[i]; if (!col) return;
  if (instant) { col.s.style.transition = 'none'; col.c.style.transition = 'none'; }
  col.s.style.transform = 'translateY(' + (-(d + 1)) + 'em)';
  col.c.style.width = (d < 0 ? 0 : this.w[d]) + 'em'; col.c.style.marginRight = (d < 0 ? 0 : this.w.ls) + 'em';
  if (instant) { void col.s.offsetWidth; col.s.style.transition = ''; col.c.style.transition = ''; }
};
Odo.prototype.show = function(txt, stagger){
  var chars = this.pad(txt), self = this, k = 0;
  chars.forEach(function(ch, i){
    var col = self.cols[i]; if (!col) return;
    col.s.style.transitionDelay = (stagger ? k++ * stagger : 0) + 'ms';
    self.set(i, ch === ' ' ? -1 : +ch);
  });
  this.el.setAttribute('aria-label', txt.trim());
};
// lance fn quand el entre dans l'écran (tout de suite si les animations sont réduites)
function onEnter(el, fn, threshold){
  if (reduce || !hasIO) { fn(); return; }
  var io = new IntersectionObserver(function(es){ if (es[0].isIntersecting) { io.disconnect(); setTimeout(fn, 100); } }, {threshold: threshold || .5});
  io.observe(el);
}

/* ---------- le héros : les opportunités qui tombent ---------- */
(function(){
  var feed = $('.feed'); if (!feed) return;
  var inner = $('.feed-in', feed), list = $('.cards', feed), totalEl = $('#total');
  // exemples illustratifs : tâche relevée en entretien, service concerné, temps récupérable par mois
  var OPP = [
    ['Rapprochement des factures prestataires', 'Comptabilité · 6 entretiens', 32],
    ['Tri des demandes entrantes', 'Service client · 9 entretiens', 46],
    ['Saisie des bons de commande', 'Administration des ventes · 4 entretiens', 18],
    ['Relances de paiement', 'Finance · 5 entretiens', 24],
    ['Préparation des plannings', 'Exploitation · 7 entretiens', 28],
    ['Réponses aux appels d\'offres', 'Commerce · 3 entretiens', 36],
    ['Mise à jour des fiches articles', 'Achats · 4 entretiens', 14]
  ];
  var ICON = '<svg viewBox="0 0 25.4 22"><path d="M9.02858 8.92877L7.55377 6.3809L1.01565 17.6978L3.96279 17.7028L9.02858 8.92877Z"/><path d="M9.9569 10.5358L4.80377 19.4521H0L1.46733 21.995L6.2711 21.9925L7.61116 19.6717L7.73593 19.4546L11.4217 13.0687L9.9569 10.5358Z"/><path d="M10.3063 19.4446L8.83643 21.995L21.9052 21.9975L20.4353 19.4446H10.3063Z"/><path d="M12.6944 15.3022L11.2321 17.8376L21.5309 17.8401L23.934 22L25.4013 19.4596L22.9982 15.3022H12.6944Z"/><path d="M18.7734 13.0787L21.718 13.0762L15.1849 1.75681L13.7076 4.30717L18.7734 13.0787Z"/><path d="M16.9167 13.0812L11.7711 4.15994L14.1742 0H11.2371L8.83893 4.15994L13.9921 13.0837L16.9167 13.0812Z"/></svg>';
  var i = 0, sum = 0, odo = null, timer = 0, inView = true;
  function make(d){
    var c = document.createElement('div'); c.className = 'card';
    c.innerHTML = '<span class="ic">' + ICON + '</span><div class="ct"><b>' + d[0] + '</b><span>' + d[1] + '</span><small>Opportunité IA identifiée</small></div><span class="amt">+' + d[2] + ' h</span>';
    return c;
  }
  function place(){
    var VISIBLE = innerWidth < 860 ? 3 : 4;   // 3 cartes sur téléphone, 4 sur ordinateur
    $$('.card', list).forEach(function(c, k){
      c.style.setProperty('--k', k);
      if (k >= VISIBLE) { c.classList.add('out'); setTimeout(function(){ if (c.parentNode) c.parentNode.removeChild(c); }, 900); }
    });
  }
  function add(animate){
    var d = OPP[i % OPP.length]; i++;
    var c = make(d);
    if (animate) c.classList.add('in');
    list.insertBefore(c, list.firstChild);
    if (animate) { c.getBoundingClientRect(); requestAnimationFrame(function(){ c.classList.remove('in'); }); }
    place();
    sum = (sum + d[2] > 999) ? d[2] : sum + d[2];
    if (odo) odo.show(String(sum), animate ? 90 : 0);
  }
  // trois opportunités déjà là au chargement, de la plus ancienne à la plus récente
  for (var n = 0; n < 3; n++) add(false);
  fontsReady.then(function(){ totalEl.setAttribute('data-value', String(sum)); odo = new Odo(totalEl, 3); odo.show(String(sum), 0); });
  function loop(){ clearTimeout(timer); if (reduce || !inView || document.hidden) return; timer = setTimeout(function(){ add(true); loop(); }, 2600); }
  if (hasIO) new IntersectionObserver(function(es){ inView = es[0].isIntersecting; loop(); }).observe(feed);
  document.addEventListener('visibilitychange', loop);
  loop();
  // sur ordinateur, la pile s'incline légèrement vers le pointeur
  var hero = $('.hero');
  hero.addEventListener('pointermove', function(e){
    if (reduce || innerWidth < 860) return;
    var r = feed.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    inner.style.transform = 'perspective(1400px) rotateY(' + (x * 7).toFixed(2) + 'deg) rotateX(' + (-y * 5).toFixed(2) + 'deg)';
  });
  hero.addEventListener('pointerleave', function(){ inner.style.transform = ''; });
})();

/* ---------- la séquence produit : trois vidéos qui s'enchaînent ---------- */
(function(){
  var seq = $('#seq'); if (!seq) return;
  var vids = $$('.seq-screen video', seq), tabs = $$('.seq-tabs [role=tab]', seq), stop = $('#seqStop');
  var cur = 0, inView = false, stopped = reduce, raf = 0;
  function fill(k, p){ $('i', tabs[k]).style.setProperty('--p', p); }
  function run(){
    var v = vids[cur];
    if (inView && !stopped) {
      var p = v.play(); if (p && p.catch) p.catch(function(){});
      if (!raf) raf = requestAnimationFrame(tick);
    } else { v.pause(); cancelAnimationFrame(raf); raf = 0; }
  }
  function tick(){
    var v = vids[cur];
    if (v.duration) fill(cur, clamp(v.currentTime / v.duration).toFixed(3));
    raf = requestAnimationFrame(tick);
  }
  function show(i){
    cur = i;
    vids.forEach(function(v, k){ v.classList.toggle('on', k === i); if (k !== i) v.pause(); });
    tabs.forEach(function(b, k){ b.classList.toggle('on', k === i); b.setAttribute('aria-selected', k === i ? 'true' : 'false'); fill(k, k < i ? 1 : 0); });
    try { if (vids[i].readyState) vids[i].currentTime = 0; } catch (e) {}
    run();
  }
  vids.forEach(function(v, i){ v.addEventListener('ended', function(){ if (i === cur && !stopped) show((i + 1) % vids.length); }); });
  tabs.forEach(function(b, i){ b.addEventListener('click', function(){ show(i); }); });
  function label(){ stop.textContent = stopped ? 'Relancer la séquence' : 'Arrêter la séquence'; stop.setAttribute('aria-pressed', stopped ? 'true' : 'false'); }
  stop.addEventListener('click', function(){ stopped = !stopped; label(); run(); });
  label();
  if (hasIO) new IntersectionObserver(function(es){ inView = es[0].isIntersecting; run(); }, {threshold:.35}).observe(seq);
  else { inView = true; run(); }
})();

/* ---------- le défilé : un écran collant piloté par le scroll ---------- */
(function(){
  var dev = $('.device'); if (!dev) return;
  var list = $('.steps'), steps = $$('.step', list), heads = steps.map(function(el){ return $('h3', el); });
  var label = $('#devLabel'), count = $('#devCount'), bars = $$('.dev-bar i', dev), scrs = $$('.scr', dev);
  var vids = scrs.map(function(s){ return $('video', s); }), mot = list.getAttribute('data-mot') || 'Étape';
  var state = 1, inView = false, raf = 0;
  function play(){
    vids.forEach(function(v, i){
      if (!v) return;
      if (i === state - 1 && inView && !reduce) { var p = v.play(); if (p && p.catch) p.catch(function(){}); }
      else v.pause();
    });
  }
  function setState(s){
    if (s === state) return; state = s; dev.setAttribute('data-state', s);
    steps.forEach(function(el, i){ el.classList.toggle('on', i === s - 1); });
    scrs.forEach(function(el, i){ el.classList.toggle('on', i === s - 1); });
    label.textContent = steps[s - 1].getAttribute('data-label');
    count.textContent = mot + ' ' + s + ' / ' + steps.length;
    var v = vids[s - 1]; try { if (v && v.readyState) v.currentTime = 0; } catch (e) {}
    play();
  }
  function update(){
    raf = 0;
    var mid = innerHeight * (innerWidth < 860 ? .72 : .75), s = 1;
    var tops = heads.map(function(h){ return h.getBoundingClientRect().top; });
    var end = steps[steps.length - 1].getBoundingClientRect().bottom;
    tops.forEach(function(t, i){
      if (i && t < mid) s = i + 1;
      // la barre du bas suit le scroll : chaque segment se remplit pendant son étape
      var next = i + 1 < tops.length ? tops[i + 1] : end;
      if (bars[i]) bars[i].style.setProperty('--p', clamp((mid - t) / (next - t)).toFixed(3));
    });
    setState(s);
  }
  function onScroll(){ if (!raf) raf = requestAnimationFrame(update); }
  addEventListener('scroll', onScroll, {passive:true});
  addEventListener('resize', onScroll);
  if (hasIO) new IntersectionObserver(function(es){ inView = es[0].isIntersecting; play(); }, {threshold:.25}).observe(dev);
  else { inView = true; play(); }
  fontsReady.then(update);
  update();
})();

/* ---------- les chiffres : rouleaux et barres qui se remplissent à l'arrivée ---------- */
fontsReady.then(function(){
  $$('.rec').forEach(function(row){
    var el = $('.rec-n', row), val = el.getAttribute('data-value'), o = new Odo(el);
    onEnter(el, function(){ o.show(val, reduce ? 0 : 110); row.classList.add('on'); }, .6);
  });
  $$('.stat-n').forEach(function(el, i){
    var val = el.getAttribute('data-value'), o = new Odo(el);
    onEnter(el, function(){ setTimeout(function(){ o.show(val, reduce ? 0 : 90); }, reduce ? 0 : i * 120); }, .6);
  });
});
$$('.chart, .sec-list').forEach(function(el){ onEnter(el, function(){ el.classList.add('on'); }, .3); });

/* ---------- les bandes qui défilent : logos et avis ---------- */
function marquee(mq, tr, opt){
  var clone = tr.innerHTML.replace(/<figure class="quote/g, '<figure aria-hidden="true" class="quote').replace(/<img /g, '<img aria-hidden="true" ');
  tr.innerHTML += clone;
  var x = 0, speed = opt.speed, half = 0, drag = null, hover = false, vis = false, last = 0, raf = 0, vel = 0;
  function measure(){ half = tr.scrollWidth / 2; }
  measure(); addEventListener('resize', measure); addEventListener('load', measure); fontsReady.then(measure);
  function frame(now){
    var dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    if (!drag) { if (!hover && !reduce) x -= speed * dt; x += vel * dt; vel *= Math.exp(-dt * 4); }
    if (half) { while (x <= -half) x += half; while (x > 0) x -= half; }
    tr.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
    raf = vis ? requestAnimationFrame(frame) : 0;
  }
  function go(){ if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  if (hasIO) new IntersectionObserver(function(es){ vis = es[0].isIntersecting; if (vis) go(); }).observe(mq); else { vis = true; go(); }
  if (!opt.drag) return;
  mq.addEventListener('mouseenter', function(){ hover = true; });
  mq.addEventListener('mouseleave', function(){ hover = false; });
  mq.addEventListener('pointerdown', function(e){ drag = {x:e.clientX, x0:x, t:performance.now(), lx:e.clientX}; vel = 0; if (mq.setPointerCapture) mq.setPointerCapture(e.pointerId); });
  mq.addEventListener('pointermove', function(e){ if (!drag) return; var now = performance.now(); x = drag.x0 + (e.clientX - drag.x); vel = (e.clientX - drag.lx) / Math.max(.008, (now - drag.t) / 1000); drag.lx = e.clientX; drag.t = now; });
  function up(){ drag = null; vel = Math.max(-1800, Math.min(1800, vel)); }
  mq.addEventListener('pointerup', up); mq.addEventListener('pointercancel', up);
  mq.addEventListener('keydown', function(e){ if (e.key === 'ArrowRight') { x -= 340; e.preventDefault(); } if (e.key === 'ArrowLeft') { x += 340; e.preventDefault(); } });
}
if ($('#logos')) marquee($('#logos'), $('#logosTrack'), {speed: innerWidth < 860 ? 26 : 38, drag:false});
// les avis : défilement natif au doigt sur téléphone, bande continue sur ordinateur
if ($('#marquee') && innerWidth >= 860) marquee($('#marquee'), $('#track'), {speed:32, drag:true});

/* ---------- la lumière violette de la démonstration ---------- */
(function(){
  var join = $('#demo'); if (!join) return;
  if (!hasIO) { join.classList.add('flash'); return; }
  new IntersectionObserver(function(es){ join.classList.toggle('flash', es[0].isIntersecting); }, {threshold:.3}).observe(join);
})();
})();
