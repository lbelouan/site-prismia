# Site Prismia

Site vitrine de Prismia et sa page carrière. C'est un site statique : des pages HTML, des feuilles de style, des scripts et des médias. Une seule partie tourne côté serveur, la fonction qui traite le formulaire de la page carrière.

## Contenu du dossier

| Chemin | Rôle |
|---|---|
| `index.html` | Accueil, écrit à la main (sauf l'en-tête et le pied de page) |
| `*.html`, `cas/*.html` | Les 34 sous-pages, **générées** : ne pas les modifier à la main |
| `carriere.html` | Page carrière, **générée** |
| `assets/` | Styles, scripts, polices, images et vidéos servis par le site |
| `api/liste-attente.js` | Fonction serveur du formulaire carrière (envoi de deux mails) |
| `tools/build.py` | Générateur des sous-pages, de la page carrière, de l'en-tête et du pied de page |
| `tools/source/` | Contenu de chaque sous-page |
| `tools/carriere-source.html` | Contenu de la page carrière |
| `tools/serveur.py` | Serveur local de prévisualisation |
| `tools/apercu-mail.mjs` | Aperçu du mail envoyé au candidat, sans rien envoyer |
| `tools/audit-responsive.html` | Contrôle des débordements à plusieurs largeurs d'écran |
| `package.json` | Déclare l'unique dépendance de la fonction (`nodemailer`) |
| `vercel.json`, `.vercelignore` | Réglages pour un hébergement sur Vercel |

## Prérequis

- **Python 3** pour générer les pages et lancer le serveur local. Aucun paquet à installer.
- **Node.js 20 ou plus récent**, seulement pour la fonction du formulaire.

## Voir le site en local

```bash
python3 tools/serveur.py
```

Le site est alors sur http://localhost:4173.

Ne pas utiliser `python3 -m http.server` : il ne répond pas aux demandes partielles, et Safari refuse alors de lire les vidéos.

## Modifier le site

| Pour changer | Modifier |
|---|---|
| Le contenu d'une sous-page | `tools/source/<page>.html` |
| Le contenu de la page carrière | `tools/carriere-source.html`, et les retouches listées dans `tools/build.py` |
| L'en-tête, le menu, le pied de page | `tools/build.py` (balisage), `assets/chrome.css`, `assets/chrome.js` |
| L'apparence des sous-pages | `assets/theme.css` (`assets/ds.css` est la base, à ne pas toucher) |
| L'accueil | `index.html`, `assets/styles.css`, `assets/main.js` |

Après une modification dans `tools/`, régénérer les pages :

```bash
python3 tools/build.py
```

Les pages générées sont versionnées avec le reste : l'hébergeur n'a aucune étape de construction à lancer.

## Mettre en ligne

### Sur Vercel

Le dossier se déploie tel quel. Dans un projet Vercel relié au dépôt, choisir le préréglage « Other », sans commande de construction, avec la racine du dépôt comme dossier publié. En ligne de commande :

```bash
vercel deploy --prod
```

Vercel installe `nodemailer` et publie `api/liste-attente.js` comme fonction. `.vercelignore` écarte `tools/` et ce fichier.

### Sur un autre hébergeur

- **Pages** : n'importe quel hébergement de fichiers statiques convient. Les liens internes portent l'extension `.html`, aucune règle de réécriture n'est nécessaire. Ne pas publier `tools/`, `node_modules/` ni ce fichier.
- **Formulaire carrière** : la page envoie le formulaire en `POST` sur `/api/liste-attente`. La fonction exporte `POST(request)` et travaille avec les objets standard `Request` et `Response` ; il faut la brancher sur cette adresse dans l'environnement Node de l'hébergeur. Sans elle, le site fonctionne, mais le formulaire affiche une erreur à l'envoi.

### Variables d'environnement de la fonction

| Variable | Rôle |
|---|---|
| `GMAIL_APP_PASSWORD` | Mot de passe d'application Google du compte expéditeur. Obligatoire pour l'envoi par Gmail |
| `GMAIL_USER` | Adresse du compte Gmail, si ce n'est pas celle inscrite dans la fonction |
| `RESEND_API_KEY` | Solution de rechange : clé d'un compte Resend où le domaine est vérifié |
| `MAIL_FROM` | Expéditeur affiché des deux mails |
| `MAIL_NOTIFY` | Destinataires de la notification, séparés par des virgules |
| `SITE_URL` | Adresse publique du site, d'où le mail charge le logo de la signature |
| `ACCES_URL`, `ACCES_IDENTIFIANT`, `ACCES_MOT_DE_PASSE` | Accès réduit à la plateforme de formation donné au candidat dans le mail, si ce n'est pas celui inscrit dans la fonction |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Pour un autre serveur SMTP que Gmail |
| `MAIL_SIMULATION` | `1` hors production : écrit les mails dans les journaux au lieu de les envoyer |

Sans `GMAIL_APP_PASSWORD` ni `RESEND_API_KEY`, la fonction répond 503 et le formulaire affiche une erreur.

Le domaine prismia.be refuse les mails qui ne viennent pas de ses propres services (règle DMARC `p=reject`). Seuls un compte Google Workspace du domaine ou un compte Resend où le domaine est vérifié peuvent envoyer en son nom.

Essayer le formulaire en local, sans envoyer de mail :

```bash
MAIL_SIMULATION=1 vercel dev --listen 4174
```

## À adapter en changeant d'adresse ou d'équipe

- **Adresse du site** : régler `SITE_URL`. La valeur par défaut, dans `api/liste-attente.js`, est l'ancienne adresse de test.
- **Mail au candidat** : l'expéditeur, les destinataires, le lien de réservation, le téléphone, la signature et l'accès à la plateforme de formation sont en tête de `api/liste-attente.js`.
- **Bouton « Connexion »** de la page carrière : il ouvre dans un nouvel onglet l'application de recrutement, un projet séparé. Son adresse est la constante `CONNEXION` de `tools/build.py`. La même application est citée dans l'écran de confirmation du formulaire (`tools/carriere-source.html`) et dans le mail au candidat.
- **Adresses canoniques** des pages : elles pointent déjà vers `https://www.prismia.be/`.

## Limites connues

- La page carrière envoie ses mesures d'audience à `/api/evenement`, qui n'existe pas dans ce dépôt. L'appel échoue sans effet visible pour le visiteur.
- Le site n'a ni `robots.txt` ni `sitemap.xml`.
