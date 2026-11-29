
(function () {
  "use strict";
  if (window.__prismiaBase) { return; }
  window.__prismiaBase = true;

  var doc = document;
  var racine = doc.documentElement;

  function tous(sel, dans) {
    return Array.prototype.slice.call((dans || doc).querySelectorAll(sel));
  }

  

  var chemin = "assets/pictos.svg";
  if (doc.currentScript && doc.currentScript.src) {
    chemin = doc.currentScript.src.replace(/base\.js.*$/, "pictos.svg");
  }

  function relier(dans) {
    tous('use[href*="pictos.svg#"]', dans).forEach(function (u) {
      u.setAttribute("href", "#" + u.getAttribute("href").split("#")[1]);
    });
  }
  window.prismiaPictos = relier;

  (function poserSprite() {
    if (doc.getElementById("ps-pictos")) { relier(doc); return; }
    fetch(chemin)
      .then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); })
      .then(function (t) {
        var boite = doc.createElement("div");
        boite.id = "ps-pictos";
        boite.setAttribute("aria-hidden", "true");
        boite.innerHTML = t;
        doc.body.insertBefore(boite, doc.body.firstChild);
        relier(doc);
        try {
          doc.dispatchEvent(new CustomEvent("prismia:pictos"));
        } catch (e) {}
      })
      .catch(function () {  });
  })();

  

  var LIBELLE = { fr: "Switch to English", en: "Passer en français" };

  function langue() {
    return racine.getAttribute("data-lang") === "en" ? "en" : "fr";
  }

  function poserLangue(l) {
    racine.setAttribute("data-lang", l);
    racine.setAttribute("lang", l);
    tous(".ps-langue").forEach(function (b) {
      b.setAttribute("aria-label", LIBELLE[l] || LIBELLE.fr);
      var v = b.querySelector("[data-langue-valeur]");
      if (v) { v.textContent = l === "fr" ? "EN" : "FR"; }
    });
    
    try {
      doc.dispatchEvent(new CustomEvent("prismia:langue", { detail: { langue: l } }));
    } catch (e) {  }
  }

  function basculerLangue() {
    var suivante = langue() === "en" ? "fr" : "en";
    try { localStorage.setItem("prismia-lang", suivante); } catch (e) {}
    poserLangue(suivante);
  }

  tous(".ps-langue").forEach(function (b) {
    b.addEventListener("click", basculerLangue);
  });
  poserLangue(langue());

  

  var nav = doc.querySelector(".ps-nav");
  if (nav) {
    var enAttente = false;
    var appliquer = function () {
      nav.classList.toggle("est-defilee", window.pageYOffset > 8);
      enAttente = false;
    };
    appliquer();
    window.addEventListener("scroll", function () {
      if (!enAttente) { enAttente = true; requestAnimationFrame(appliquer); }
    }, { passive: true });
  }

  
  var menus = tous(".ps-nav__item[data-menu]").map(function (item) {
    var bouton = item.querySelector("[aria-expanded]");
    var panneau = item.querySelector(".ps-menu");
    if (!bouton || !panneau) { return null; }
    var entrees = tous('a, button', panneau);

    function ouvrir(v) {
      bouton.setAttribute("aria-expanded", v ? "true" : "false");
      panneau.hidden = !v;
    }
    function viser(i) {
      if (!entrees.length) { return; }
      entrees[(i + entrees.length) % entrees.length].focus();
    }
    ouvrir(false);

    bouton.addEventListener("click", function (e) {
      e.preventDefault();
      var etait = bouton.getAttribute("aria-expanded") === "true";
      fermerTous();
      if (!etait) { ouvrir(true); }
    });
    bouton.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault(); fermerTous(); ouvrir(true); viser(0);
      } else if (e.key === "ArrowUp") {
        e.preventDefault(); fermerTous(); ouvrir(true); viser(entrees.length - 1);
      }
    });
    panneau.addEventListener("keydown", function (e) {
      var i = entrees.indexOf(doc.activeElement);
      if (e.key === "Escape") { e.preventDefault(); ouvrir(false); bouton.focus(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); viser(i + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); viser(i - 1); }
      else if (e.key === "Home") { e.preventDefault(); viser(0); }
      else if (e.key === "End") { e.preventDefault(); viser(entrees.length - 1); }
      else if (e.key === "Tab") { ouvrir(false); }
    });
    
    var minuterie = null;
    var pointeurFin = window.matchMedia && window.matchMedia("(hover:hover) and (pointer:fine)").matches;
    if (pointeurFin) {
      item.addEventListener("pointerenter", function () {
        if (minuterie) { clearTimeout(minuterie); minuterie = null; }
        fermerTous(); ouvrir(true);
      });
      item.addEventListener("pointerleave", function () {
        if (minuterie) { clearTimeout(minuterie); }
        minuterie = setTimeout(function () { ouvrir(false); minuterie = null; }, 140);
      });
    }

    return { item: item, ouvrir: ouvrir };
  }).filter(Boolean);

  function fermerTous() {
    menus.forEach(function (m) { m.ouvrir(false); });
  }

  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && menus.length) { fermerTous(); }
  });

  doc.addEventListener("click", function (e) {
    if (!menus.length) { return; }
    var dedans = menus.some(function (m) { return m.item.contains(e.target); });
    if (!dedans) { fermerTous(); }
  });

  
  var burger = doc.querySelector("[data-burger]");
  var liens = doc.querySelector(".ps-nav__liens");
  if (burger && liens) {
    burger.setAttribute("aria-expanded", "false");
    burger.addEventListener("click", function () {
      var ouvert = liens.classList.toggle("est-ouvert");
      burger.setAttribute("aria-expanded", ouvert ? "true" : "false");
    });
  }

  doc.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") { return; }
    fermerTous();
    if (liens && liens.classList.contains("est-ouvert")) {
      liens.classList.remove("est-ouvert");
      if (burger) { burger.setAttribute("aria-expanded", "false"); burger.focus(); }
    }
  });

  
  (function () {
    
    function segment(chemin) {
      return chemin.split("?")[0].split("#")[0].split("/").pop()
        .replace(/index\.html$/, "").replace(/\.html$/, "") || "/";
    }
    var ici = segment(location.pathname);
    tous(".ps-nav__lien[href], .ps-menu__item[href]").forEach(function (a) {
      if (segment(a.getAttribute("href")) === ici) {
        a.setAttribute("aria-current", "page");
        var groupe = a.closest ? a.closest(".ps-nav__item") : null;
        var bouton = groupe ? groupe.querySelector(".ps-nav__lien") : null;
        if (bouton) { bouton.setAttribute("aria-current", "true"); }
      }
    });
  })();

  

  tous("[data-fermer-bandeau]").forEach(function (croix) {
    croix.addEventListener("click", function () {
      try { localStorage.setItem("prismia-annonce", "fermee"); } catch (e) {}
      racine.setAttribute("data-annonce", "fermee");
      var repli = doc.querySelector(".ps-nav__interieur a, .ps-nav a");
      if (repli) { repli.focus(); }
    });
  });

  

  tous(".ps-accordeon").forEach(function (bloc) {
    var exclusif = bloc.hasAttribute("data-exclusif");
    var tetes = tous(".ps-accordeon__tete", bloc);
    tetes.forEach(function (tete) {
      var corps = doc.getElementById(tete.getAttribute("aria-controls"));
      if (!corps) { return; }
      var ouvert = tete.getAttribute("aria-expanded") === "true";
      corps.setAttribute("data-ouvert", ouvert ? "oui" : "non");
      tete.addEventListener("click", function () {
        var etait = tete.getAttribute("aria-expanded") === "true";
        if (exclusif) {
          tetes.forEach(function (t) {
            var c = doc.getElementById(t.getAttribute("aria-controls"));
            t.setAttribute("aria-expanded", "false");
            if (c) { c.setAttribute("data-ouvert", "non"); }
          });
        }
        tete.setAttribute("aria-expanded", etait ? "false" : "true");
        corps.setAttribute("data-ouvert", etait ? "non" : "oui");
      });
    });
  });

  

  tous(".ps-carrousel").forEach(function (bloc) {
    var piste = bloc.querySelector(".ps-carrousel__piste");
    var precedent = bloc.querySelector("[data-carrousel='precedent']");
    var suivant = bloc.querySelector("[data-carrousel='suivant']");
    if (!piste) { return; }

    function pas() {
      var premier = piste.firstElementChild;
      if (!premier) { return piste.clientWidth; }
      var ecart = parseFloat(getComputedStyle(piste).columnGap) || 0;
      return premier.getBoundingClientRect().width + ecart;
    }
    function majEtat() {
      var max = piste.scrollWidth - piste.clientWidth - 2;
      
      var defilable = max > 0;
      bloc.setAttribute("data-defilable", defilable ? "oui" : "non");
      piste.setAttribute("tabindex", defilable ? "0" : "-1");
      if (precedent) { precedent.disabled = piste.scrollLeft <= 2; }
      if (suivant) { suivant.disabled = piste.scrollLeft >= max; }
    }
    function glisser(sens) {
      piste.scrollBy({ left: sens * pas(), behavior: "smooth" });
    }

    if (precedent) { precedent.addEventListener("click", function () { glisser(-1); }); }
    if (suivant) { suivant.addEventListener("click", function () { glisser(1); }); }
    piste.addEventListener("scroll", function () {
      requestAnimationFrame(majEtat);
    }, { passive: true });
    piste.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); glisser(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); glisser(-1); }
    });
    majEtat();
    window.addEventListener("resize", majEtat, { passive: true });
  });

  

  var cadres = tous(".sec-matrice-cadre, .ps-tableau-cadre");
  if (cadres.length) {
    var majCadres = function () {
      cadres.forEach(function (cadre) {
        cadre.setAttribute("data-defilable",
          cadre.scrollWidth - cadre.clientWidth > 2 ? "oui" : "non");
      });
    };
    majCadres();
    window.addEventListener("resize", majCadres, { passive: true });
  }

  

  var peuDeMouvement = window.matchMedia
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  tous(".ps-defilante__piste").forEach(function (piste) {
    if (peuDeMouvement || piste.hasAttribute("data-dupliquee")) { return; }
    piste.setAttribute("data-dupliquee", "oui");
    var copie = piste.cloneNode(true);
    copie.removeAttribute("data-dupliquee");
    tous("img", copie).forEach(function (i) { i.setAttribute("aria-hidden", "true"); i.alt = ""; });
    Array.prototype.slice.call(copie.children).forEach(function (n) { piste.appendChild(n); });
  });
})();
