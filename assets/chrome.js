/* Prismia : en-tête et navigation, communs à toutes les pages. */
(function(){
'use strict';
var $ = function(s, r){ return (r || document).querySelector(s); };
var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

/* ---------- barre du haut ---------- */
var topBar = $('#top');
function topUpdate(){ topBar.classList.toggle('scrolled', scrollY > 8); }
addEventListener('scroll', topUpdate, {passive:true}); topUpdate();

/* ---------- menus : survol et focus en CSS, clic et clavier ici ; feuille plein écran sur téléphone ---------- */
(function(){
  var nav = $('#nav'), burger = $('#burger');
  if (!nav) return;
  var btns = $$('button.nav-link', nav);
  function closeMenus(except){ btns.forEach(function(b){ if (b !== except) b.setAttribute('aria-expanded', 'false'); }); }
  btns.forEach(function(b){
    b.addEventListener('click', function(){
      var open = b.getAttribute('aria-expanded') === 'true';
      closeMenus(b); b.setAttribute('aria-expanded', open ? 'false' : 'true');
    });
  });
  document.addEventListener('click', function(e){ if (!e.target.closest || !e.target.closest('.nav-item')) closeMenus(); });
  function sheet(open){
    nav.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    document.documentElement.style.overflow = open ? 'hidden' : '';
  }
  if (burger) burger.addEventListener('click', function(){ sheet(!nav.classList.contains('open')); });
  nav.addEventListener('click', function(e){ if (e.target.closest && e.target.closest('a')) sheet(false); });
  document.addEventListener('keydown', function(e){
    if (e.key !== 'Escape') return;
    closeMenus();
    if (nav.classList.contains('open')) { sheet(false); burger.focus(); }
  });
  addEventListener('resize', function(){ if (innerWidth >= 1040 && nav.classList.contains('open')) sheet(false); });
  // page courante
  // page courante (avec ou sans .html : l'hébergeur sert des adresses sans extension)
  function page(chemin){ return (chemin.split('#')[0].split('?')[0].split('/').pop() || 'index').replace(/\.html$/, ''); }
  var ici = page(location.pathname);
  $$('a[href]', nav).forEach(function(a){
    if (a.classList.contains('nav-cta') || page(a.getAttribute('href')) !== ici) return;
    a.setAttribute('aria-current', 'page');
    var item = a.closest('.nav-item'); if (item) $('.nav-link', item).setAttribute('aria-current', 'true');
  });
})();
})();
