#!/usr/bin/env python3
"""Génère les sous-pages de prismia.be dans le design du site carrière.

    python3 tools/build.py

- tools/source/ contient l'instantané des pages d'origine (contenu de référence).
- Chaque sous-page garde son contenu et ses composants (assets/ds.css), en français
  seulement, sous l'en-tête et le pied de page communs ; assets/theme.css la rhabille.
- Les quatre pages « méthode » reçoivent en plus le défilé au scroll (écran collant).
- index.html est écrit à la main : seuls son en-tête et son pied de page, entre les
  marqueurs <!-- entete --> et <!-- pied -->, sont remis à jour ici.
- carriere.html reprend à l'identique la page carriere.prismia.be (instantané dans
  tools/carriere-source.html) : son contenu, ses styles et son script d'origine, sous
  l'en-tête et le pied de page du site.
"""
import os, re, html
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools', 'source')
CAL = 'https://cal.com/timeo-lejeune-prismia/decouverte-ia-solution-diag-ia'
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
# ancres de la page d'accueil d'origine -> ancres de la nouvelle
ANCRES = {'problematique': 'constat', 'industries': 'secteurs', 'temoignages': 'avis', 'bandeau': 'demo', 'hero': 'top'}

METHODE = [
    ('methode-entretiens.html', 'Mener les entretiens', "Note de cadrage, lien d'entretien nominatif par collaborateur, relevé des tâches et des blocages"),
    ('methode-comprendre.html', 'Comprendre votre fonctionnement', "Cartographie des processus, cartographie du système d'information, maturité des données"),
    ('methode-cible.html', 'Identifier les opportunités IA', "Portefeuille d'opportunités chiffrées, matrice impact/effort, feuille de route"),
    ('methode-agents.html', 'Créer et déployer vos agents IA', 'Cahier des charges, arbitrage build ou buy, agents en production'),
]
SECTEURS = [
    ('secteur-industrie-energie.html', 'Industrie, énergie et construction'),
    ('secteur-conseil-services.html', 'Conseil et services aux entreprises'),
    ('secteur-commerce-logistique.html', 'Commerce, distribution et logistique'),
    ('secteur-finance-assurance.html', 'Finance et assurance'),
    ('secteur-sante-formation.html', 'Santé, formation et économie sociale'),
    ('secteur-technologie.html', 'Technologie et logiciel'),
]
CHEVRON = '<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.500l5 5 5-5"/></svg>'


def esc(s):
    return html.escape(s, quote=True)


class Francais(HTMLParser):
    """Réémet le HTML en ne gardant que le français : retire .lang-en, déballe .lang-fr."""

    def __init__(self, prefix=''):
        super().__init__(convert_charrefs=False)
        self.out = []
        self.skip = 0          # profondeur dans un sous-arbre retiré
        self.stack = []        # True si la balise ouvrante a été émise
        self.prefix = prefix

    def attrs_txt(self, tag, attrs):
        parts = []
        for k, v in attrs:
            if v is None:
                parts.append(k)
                continue
            if k in ('title', 'aria-label') and ' / ' in v:
                v = v.split(' / ')[0]          # « Agent IA · 105 cas / AI agent · 105 cases »
            if k == 'href':
                v = self.lien(v)
            if tag == 'video' and k == 'autoplay':
                continue                        # la lecture est pilotée par le scroll (main.js)
            parts.append('%s="%s"' % (k, esc(html.unescape(v))))
        return (' ' + ' '.join(parts)) if parts else ''

    def lien(self, v):
        m = re.match(r'^((?:\.\./)?)index\.html(?:#(.*))?$', v)
        if m:
            anc = m.group(2)
            return m.group(1) + 'index.html' + ('#' + ANCRES.get(anc, anc) if anc else '')
        return v

    def handle_starttag(self, tag, attrs):
        cls = (dict(attrs).get('class') or '').split()
        if self.skip:
            if tag not in VOID:
                self.skip += 1
            return
        if 'lang-en' in cls or tag == 'script' or tag == 'noscript':
            if tag not in VOID:
                self.skip = 1
            return
        if 'lang-fr' in cls and len(cls) == 1 and tag == 'span':
            # on garde l'enveloppe (sans sa classe) : des listes en flex comptent sur elle
            # pour que texte et liens restent un seul bloc qui passe à la ligne
            self.out.append('<span>')
            self.stack.append(True)
            return
        if 'lang-fr' in cls:
            attrs = [(k, ' '.join(c for c in v.split() if c != 'lang-fr') if k == 'class' else v) for k, v in attrs]
        self.out.append('<%s%s>' % (tag, self.attrs_txt(tag, attrs)))
        if tag not in VOID:
            self.stack.append(True)

    def handle_startendtag(self, tag, attrs):
        if self.skip:
            return
        if 'lang-en' in (dict(attrs).get('class') or '').split():
            return
        self.out.append('<%s%s/>' % (tag, self.attrs_txt(tag, attrs)))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if self.skip:
            self.skip -= 1
            return
        if self.stack and self.stack.pop():
            self.out.append('</%s>' % tag)

    def handle_data(self, d):
        if not self.skip:
            self.out.append(d)

    def handle_entityref(self, n):
        if not self.skip:
            self.out.append('&%s;' % n)

    def handle_charref(self, n):
        if not self.skip:
            self.out.append('&#%s;' % n)


def francais(fragment, prefix=''):
    p = Francais(prefix)
    p.feed(fragment)
    p.close()
    return ''.join(p.out)


def texte(fragment):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', fragment))).strip()


# ---------------------------------------------------------------- en-tête, pied

# Page de connexion de l'app BDR. L'app est un projet à part, hors de ce dossier : son dépôt (lbelouan/app-formation-prismia)
# et son projet Vercel (« app-formation-prismia ») ne dépendent pas du site. Le site ne la connaît que par cette adresse.
CONNEXION = 'https://app-formation-prismia.vercel.app/login'


def entete(p, action=None, connexion=None):
    """action : (libellé court, libellé long, lien) du bouton de l'en-tête ; par défaut la démonstration.
    connexion : adresse de la page de connexion ; ajoute un bouton « Connexion » à gauche du bouton d'action.
    L'app étant un autre site, le bouton l'ouvre dans un nouvel onglet."""
    bouton_c = '<a class="btn btn-sm btn-sec" href="%s" target="_blank" rel="noopener">Connexion</a>\n    ' % connexion if connexion else ''
    bouton_c_menu = '<a class="btn btn-sec nav-cta" href="%s" target="_blank" rel="noopener">Connexion</a>\n    ' % connexion if connexion else ''
    court, long_, lien = action or ('Démo', 'Obtenir une démonstration', CAL)
    cible = ' target="_blank" rel="noopener"' if lien.startswith('http') else ''
    menu_m = ''.join(
        '<a href="%s%s"><span class="k">0%d</span><span><b>%s</b><small>%s</small></span></a>' % (p, h, i + 1, esc(t), esc(d))
        for i, (h, t, d) in enumerate(METHODE))
    menu_s = ''.join('<a href="%s%s"><span><b>%s</b></span></a>' % (p, h, esc(t)) for h, t in SECTEURS)
    return f'''<header class="top" id="top">
  <a class="logo" href="{p}index.html" aria-label="Prismia, accueil"><img src="{p}assets/logos/logo-prismia.svg" alt="Prismia" width="109" height="23"></a>
  <nav class="nav" id="nav" aria-label="Navigation principale">
    <div class="nav-item">
      <button type="button" class="nav-link" aria-expanded="false" aria-controls="menu-methode">Méthode{CHEVRON}</button>
      <div class="menu" id="menu-methode">{menu_m}</div>
    </div>
    <a class="nav-link" href="{p}cas-usage.html">Cas d'usage</a>
    <div class="nav-item">
      <button type="button" class="nav-link" aria-expanded="false" aria-controls="menu-secteurs">Secteurs{CHEVRON}</button>
      <div class="menu menu-simple" id="menu-secteurs">{menu_s}</div>
    </div>
    <a class="nav-link" href="{p}cas-clients.html">Cas clients</a>
    <a class="nav-link" href="{p}offre.html">Offre</a>
    <a class="nav-link" href="{p}carriere.html">Carrière</a>
    {bouton_c_menu}<a class="btn nav-cta" href="{lien}"{cible}>{long_}</a>
  </nav>
  <div class="top-actions">
    {bouton_c}<a class="btn btn-sm" href="{lien}"{cible}>{court}</a>
    <button type="button" class="burger" id="burger" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="nav"><i></i><i></i></button>
  </div>
</header>'''


def pied(p, bouton_fixe=True):
    def col(titre, liens):
        return '<div><h4>%s</h4><ul>%s</ul></div>' % (titre, ''.join('<li><a href="%s">%s</a></li>' % (h if h.startswith('http') else p + h, t) for h, t in liens))
    cols = col('Méthode', [(h, t) for h, t, _ in METHODE] + [('cas-usage.html', "Cas d'usage par industrie"), ('offre.html', 'Offre')])
    cols += col('Entreprise', [('cas-clients.html', 'Cas clients'), ('faq.html', 'Questions fréquentes'), ('glossaire.html', 'Glossaire'), ('partenariats.html', 'Partenariats'), ('presse.html', 'Presse'), ('contact.html', 'Contact'), ('carriere.html', 'Carrière')])
    cols += col('Confiance et légal', [('conformite-rgpd.html', 'Conformité RGPD'), ('conformite-ai-act.html', 'Conformité AI Act'), ('conformite-souverainete.html', 'Souveraineté des données'), ('mentions-legales.html', 'Mentions légales'), ('confidentialite.html', 'Politique de confidentialité'), ('cookies.html', 'Politique cookies'), ('conditions-intervention.html', "Conditions d'intervention")])
    return f'''<footer class="foot">
  <div class="foot-in">
    <div class="foot-brand">
      <a href="{p}index.html" aria-label="Prismia, accueil"><img src="{p}assets/logos/logo-prismia.svg" alt="Prismia" width="104" height="22"></a>
      <p>Prismia SRL, cabinet de conseil en IA établi en Belgique : nous cartographions les processus d'une entreprise, puis nous construisons les agents qui les prennent en charge.</p>
      <p>Esplanade Simone Veil 1, 4000 Liège, Belgique<br>BCE et TVA BE 1037.102.719</p>
      <p class="contact"><a href="mailto:timeo.lejeune@prismia.be">timeo.lejeune@prismia.be</a><a href="https://www.linkedin.com/company/prismia-ia" target="_blank" rel="noopener">Prismia sur LinkedIn</a></p>
    </div>
    <nav class="foot-cols" aria-label="Pied de page">{cols}</nav>
    <div class="foot-base"><span>© 2026 Prismia SRL. Tous droits réservés.</span><span>Accord de sous-traitance article&nbsp;28</span><span>Information des personnes, article&nbsp;50</span><span>Données de mission stockées dans l'Union européenne</span></div>
  </div>
</footer>''' + (f'''

<div class="dock" id="dock"><a class="btn" href="{CAL}" target="_blank" rel="noopener">Obtenir une démonstration</a></div>''' if bouton_fixe else '')


# ---------------------------------------------------------------- pages méthode : le défilé

def defile(main, p, nom_court=''):
    """Remplace la suite de blocs texte + vidéo par un écran collant piloté par le scroll."""
    blocs = list(re.finditer(r'<article class="ps-etape-bloc[^"]*"[^>]*>(.*?)</article>', main, re.S))
    if not blocs:
        return main

    def champ(a, motif):
        m = re.search(motif, a, re.S)
        return m.group(1).strip() if m else ''

    ecrans, etapes = [], []
    for i, b in enumerate(blocs, 1):
        a = b.group(1)
        rang = texte(champ(a, r'ps-etape-bloc__rang">(.*?)</p>'))
        titre = champ(a, r'ps-etape-bloc__titre">(.*?)</h3>')
        phrase = champ(a, r'ps-etape-bloc__phrase">(.*?)</p>')
        notes = champ(a, r'<p class="ps-etape-bloc__notes">(.*?)</p>')
        legende = champ(a, r'ps-etape-bloc__legende">(.*?)</p>')
        cadre = champ(a, r'<div class="ps-etape-bloc__cadre[^"]*">(.*?)</div>')
        v = re.search(r'<video([^>]*)>(.*?)</video>', cadre, re.S)
        if v:
            attrs = dict(re.findall(r'([a-z-]+)="([^"]*)"', v.group(1)))
            sources = ''.join(re.findall(r'<source[^>]*>', v.group(2)))
            media = '<video muted playsinline loop preload="%s" poster="%s" width="%s" height="%s" aria-label="%s">%s</video>' % (
                'metadata' if i == 1 else 'none', attrs.get('poster', ''), attrs.get('width', '1240'), attrs.get('height', '698'), attrs.get('aria-label', ''), sources)
        else:
            img = re.search(r'<img[^>]*>', cadre)
            media = re.sub(r'\sclass="[^"]*"', '', img.group(0)) if img else ''
            media = media.replace('<img', '<img loading="lazy" decoding="async"', 1) if 'loading=' not in media else media
        ecrans.append('<div class="scr%s">%s</div>' % (' on' if i == 1 else '', media))
        etapes.append(
            '<li class="step%s" data-s="%d" data-label="%s">' % (' on' if i == 1 else '', i, esc(texte(legende) or texte(titre)))
            + '<span class="n">%s</span><h3>%s</h3><p>%s</p>' % (esc(rang), titre, phrase)
            + ('<p class="also">%s</p>' % notes if notes else '')
            + '</li>')
    n = len(blocs)
    premier = esc(texte(champ(blocs[0].group(1), r'ps-etape-bloc__legende">(.*?)</p>')))
    court = esc(nom_court)
    story = f'''<div class="story-body">
      <div class="stage">
        <div class="device" data-state="1">
          <div class="dev-top"><span class="live">{court}</span><span class="dev-count" id="devCount">Temps 1 / {n}</span></div>
          <div class="screen">{''.join(ecrans)}</div>
          <p class="dev-cap" id="devLabel">{premier}</p>
          <div class="dev-bar" aria-hidden="true">{'<i></i>' * n}</div>
        </div>
      </div>
      <ol class="steps" data-mot="Temps">{''.join(etapes)}</ol>
    </div>'''
    return main[:blocs[0].start()] + story + main[blocs[-1].end():]


# ---------------------------------------------------------------- assemblage

def page(rel):
    src = open(os.path.join(SRC, rel), encoding='utf-8').read()
    p = '../' * rel.count('/')
    head = src[:src.find('</head>')]
    titre = html.unescape(re.search(r'<title>(.*?)</title>', head, re.S).group(1)).strip()
    d = re.search(r'<meta name="description" content="([^"]*)"', head)
    desc = html.unescape(d.group(1)) if d else ''
    c = re.search(r'<link rel="canonical" href="([^"]*)"', head)
    canon = c.group(1) if c else 'https://www.prismia.be/' + rel
    styles = '\n'.join(re.findall(r'<style[^>]*>.*?</style>', src, re.S))
    ld = '\n'.join(re.findall(r'<script type="application/ld\+json">.*?</script>', head, re.S))
    m = re.search(r'<main[^>]*>(.*)</main>', src, re.S)
    main = francais(re.sub(r'<style[^>]*>.*?</style>', '', m.group(1), flags=re.S), p)
    nom = os.path.splitext(os.path.basename(rel))[0]
    genre = 'methode' if nom.startswith('methode-') else 'secteur' if nom.startswith('secteur-') else 'cas' if '/' in rel else nom
    if genre == 'methode':
        main = defile(main, p, dict((h, t) for h, t, _ in METHODE).get(rel, ''))
    return f'''<!doctype html>
<html lang="fr" data-lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(titre)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="{canon}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Prismia">
<meta property="og:title" content="{esc(titre)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{canon}">
<link rel="icon" href="{p}assets/favicon/icon.svg" type="image/svg+xml">
<link rel="icon" href="{p}favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="{p}assets/favicon/apple-touch-icon.png">
<link rel="preload" href="{p}assets/fonts/mona-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{p}assets/ds.css">
{styles}
<link rel="stylesheet" href="{p}assets/styles.css">
<link rel="stylesheet" href="{p}assets/chrome.css">
<link rel="stylesheet" href="{p}assets/theme.css">
{ld}
</head>
<body class="sub page-{genre}">
<script>document.documentElement.classList.add('js')</script>
<a class="skip" href="#contenu">Aller au contenu</a>

{entete(p)}

<main id="contenu">{main}</main>

{pied(p)}

<script src="{p}assets/base.js" defer></script>
<script src="{p}assets/chrome.js" defer></script>
<script src="{p}assets/main.js" defer></script>
</body>
</html>
'''


def retouche(texte, avant, apres, fois=1):
    """Remplace un passage de la page carrière ; échoue si la copie d'origine a changé."""
    assert texte.count(avant) == fois, 'page carrière : passage introuvable (%d fois) : %s' % (texte.count(avant), avant[:60])
    return texte.replace(avant, apres)


def formulaire_avec_email(main, script):
    """Ajoute l'e-mail au formulaire : il sert au mail de remerciement envoyé par api/liste-attente.js.
    Le CV passe de 5 à 4 Mo, une requête Vercel étant limitée à 4,5 Mo."""
    main = retouche(main, 'placeholder="06 12 34 56 78" required></div>', 'placeholder="06 12 34 56 78" required></div>\n'
                    '          <div class="field"><label for="email">E-mail</label><input type="email" id="email" name="email" inputmode="email" '
                    'autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="ton@email.com" maxlength="254" required></div>')
    main = retouche(main, 'Ton prénom et ton numéro suffisent.', 'Ton prénom, ton numéro et ton e-mail suffisent.')
    main = retouche(main, 'Seuls ton prénom et ton numéro sont obligatoires.', 'Seuls ton prénom, ton numéro et ton e-mail sont obligatoires.')
    main = retouche(main, '5 Mo max<', '4 Mo max<')
    script = retouche(script, 'MAXCV = 5 * 1024 * 1024', 'MAXCV = 4 * 1024 * 1024')
    script = retouche(script, '5 Mo maximum', '4 Mo maximum', 2)
    script = retouche(script, "telephone: 'Ce numéro ne semble pas complet. Vérifie-le.'",
                      "telephone: 'Ce numéro ne semble pas complet. Vérifie-le.',\n"
                      "    email: 'Cette adresse e-mail ne semble pas complète. Vérifie-la.'")
    script = retouche(script, "return bad(f.telephone, MSG.telephone);\n    if (fin.value",
                      "return bad(f.telephone, MSG.telephone);\n"
                      "    var email = f.email.value.trim();\n"
                      "    if (!/^[^\\s@]+@[^\\s@]+\\.[a-z]{2,}$/i.test(email)) return bad(f.email, MSG.email);\n"
                      "    if (fin.value")
    script = retouche(script, "fd.append('telephone', tel);", "fd.append('telephone', tel); fd.append('email', email);")
    script = retouche(script, "if (x && x.why === 'telephone') return bad(f.telephone, MSG.telephone);",
                      "if (x && x.why === 'telephone') return bad(f.telephone, MSG.telephone);\n"
                      "        if (x && x.why === 'email') return bad(f.email, MSG.email);")
    return main, script


def carriere():
    """La page carriere.prismia.be, reprise telle quelle sous l'en-tête et le pied du site."""
    src = open(os.path.join(ROOT, 'tools', 'carriere-source.html'), encoding='utf-8').read()
    head = src[:src.find('</head>')]
    titre = re.search(r'<title>(.*?)</title>', head, re.S).group(1)
    metas = '\n'.join(re.findall(r'<meta (?:name="description"|property="og:[^"]*"|name="twitter:[^"]*")[^>]*>', head))
    css = re.search(r'<style>(.*?)</style>', src, re.S).group(1)
    # l'en-tête et le pied d'origine sont remplacés par ceux du site : leurs règles s'en vont avec eux
    css = re.sub(r'\n[ \t]*\.(?:top|logo|foot)\b[^{}\n]*\{[^{}]*\}', '', css)
    # retouche locale : étapes du défilé resserrées, au même écart que le défilé de l'accueil
    css += '''
/* retouche du site : étapes du défilé rapprochées */
.step{min-height:35svh}
.step:last-child{min-height:32svh}
@media (min-width:860px){
  .step{min-height:56svh}
  /* Le téléphone est centré dans l'écran (.stage fait 100svh). Le premier texte est centré à 50svh sous le haut
     du défilé et le dernier à 50svh au-dessus du bas : chacun s'aligne ainsi sur le centre du téléphone
     quand celui-ci se fige, puis quand il se libère. */
  .step:first-child{min-height:80svh;justify-content:center;padding-top:20svh}
  .step:last-child{min-height:78svh;padding-bottom:22svh}
}
/* retouche du site : sur téléphone, les cartes « Exemple de semaine » passent sous le bouton et sa mention,
   avant la ligne des portraits ; le titre remonte donc sous l'en-tête */
@media (max-width:859px){
  .hero{padding-top:92px}
  .feed{order:1;margin:28px calc(-1 * var(--g)) 0;padding:0 var(--g)}
  .feed:after{top:0}
  .hero .proof{order:2}
}
/* retouche du site : la fiche d'inscription passe sous le texte, sur toute la largeur.
   Le formulaire est une grille de 6 colonnes : 2 champs par ligne ; quand l'écran est assez large, les trois champs
   obligatoires tiennent sur la première ligne. Les deux listes de la période gardent une demi-largeur, sinon
   « Septembre 2027 » y serait tronqué. */
@media (min-width:860px){
  .join .wrap{grid-template-columns:minmax(0,1fr);gap:36px}
  .box{padding:40px}
  form{grid-template-columns:repeat(6,minmax(0,1fr));gap:20px 18px;align-items:start}
  form>.field,form>fieldset{grid-column:span 3}
  form>.field:nth-child(3),form>.sep,form>.err,form>#cvBox,form>.submit,form>.legal{grid-column:1/-1}
  select{padding:0 32px 0 12px}
  .done.on{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 48px;align-items:start}
  .done.on>.ticket,.done.on>.cv-note{grid-column:1/-1}
  .rounds{margin:0}
}
@media (min-width:860px) and (max-width:959px){
  select{font-size:15px}
}
@media (min-width:1100px){
  form>.field:nth-child(-n+3){grid-column:span 2}
  form>.submit{grid-column:span 2;margin-top:0}
  form>.legal{grid-column:span 4;align-self:center;margin:0}
}
'''
    main = re.search(r'<main>.*?</main>', src, re.S).group(0).replace('<main>', '<main id="contenu">', 1)
    fixe = re.search(r'<div class="dock" id="dock">.*?</div>', src, re.S).group(0)
    script = re.findall(r'<script>(.*?)</script>', src, re.S)[-1]
    main, script = formulaire_avec_email(main, script)
    action = ('Rejoindre', "Rejoindre la liste d'attente", '#f')
    html_ = f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{titre}</title>
{metas}
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="https://carriere.prismia.be/">
<link rel="icon" href="assets/favicon/icon.svg" type="image/svg+xml">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="assets/favicon/apple-touch-icon.png">
<link rel="preload" href="assets/fonts/mona-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>{css}</style>
<link rel="stylesheet" href="assets/chrome.css">
</head>
<body class="page-carriere">
<script>document.documentElement.classList.add('js')</script>
<a class="skip" href="#contenu">Aller au contenu</a>

{entete('', action, connexion=CONNEXION)}

{main}

{pied('', bouton_fixe=False)}

{fixe}

<script src="assets/chrome.js" defer></script>
<script>{script}</script>
</body>
</html>
'''
    open(os.path.join(ROOT, 'carriere.html'), 'w', encoding='utf-8').write(html_)


def accueil():
    chemin = os.path.join(ROOT, 'index.html')
    t = open(chemin, encoding='utf-8').read()
    t, a = re.subn(r'<!-- entete -->.*?<!-- /entete -->', lambda _: '<!-- entete -->\n' + entete('') + '\n<!-- /entete -->', t, flags=re.S)
    t, b = re.subn(r'<!-- pied -->.*?<!-- /pied -->', lambda _: '<!-- pied -->\n' + pied('') + '\n<!-- /pied -->', t, flags=re.S)
    open(chemin, 'w', encoding='utf-8').write(t)
    return a and b


def main():
    pages = []
    for dossier, _, fichiers in os.walk(SRC):
        for f in sorted(fichiers):
            rel = os.path.relpath(os.path.join(dossier, f), SRC)
            if f.endswith('.html') and rel != 'index.html':
                pages.append(rel)
    for rel in sorted(pages):
        cible = os.path.join(ROOT, rel)
        os.makedirs(os.path.dirname(cible), exist_ok=True)
        open(cible, 'w', encoding='utf-8').write(page(rel))
    print('%d sous-pages générées' % len(pages))
    carriere()
    print('carriere.html générée')
    print('accueil : en-tête et pied mis à jour' if accueil() else 'accueil : marqueurs <!-- entete --> / <!-- pied --> introuvables')


if __name__ == '__main__':
    main()
