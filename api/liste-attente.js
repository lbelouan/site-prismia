// Inscription à la liste d'attente (page carrière).
// Reçoit le formulaire, puis envoie deux mails :
//   1. une notification à l'équipe, avec la candidature et le CV en pièce jointe ;
//   2. un remerciement au candidat, avec la suite du parcours.
//
// L'envoi passe par le compte Gmail de l'expéditeur (SMTP), si GMAIL_APP_PASSWORD est définie ; les mails apparaissent
// alors dans son dossier « Envoyés ». À défaut, il passe par Resend si RESEND_API_KEY est définie.
//
// Variables d'environnement (Vercel > Settings > Environment Variables) :
//   GMAIL_APP_PASSWORD  mot de passe d'application Google du compte expéditeur (jamais son mot de passe habituel)
//   GMAIL_USER          facultatif, adresse du compte Gmail ; par défaut celle ci-dessous
//   RESEND_API_KEY      solution de rechange : clé du compte Resend où prismia.be est vérifié
//   MAIL_FROM           facultatif, expéditeur des deux mails (avec Gmail : le compte lui-même ou l'un de ses alias)
//   MAIL_NOTIFY         facultatif, destinataires de la notification, séparés par des virgules
//   MAIL_SIMULATION     « 1 » hors production : écrit les mails dans les journaux au lieu de les envoyer
//   ACCES_MOT_DE_PASSE  mot de passe de l'accès réduit à la plateforme de formation, donné au candidat dans le mail
//   ACCES_IDENTIFIANT, ACCES_URL  facultatifs, identifiant et adresse de cet accès ; par défaut ceux ci-dessous
//   SMTP_HOST, SMTP_PORT, SMTP_SECURE  facultatifs, pour un autre serveur SMTP que Gmail (ou pour les essais)

import nodemailer from 'nodemailer';

const GMAIL_USER = process.env.GMAIL_USER || 'elouan.lebizec@prismia.be';
const EXPEDITEUR = process.env.MAIL_FROM || 'Elouan Le Bizec <elouan.lebizec@prismia.be>';
// Adresse de l'expéditeur : celle où répond le candidat, et celle de la signature.
const EQUIPE = 'elouan.lebizec@prismia.be';
// Qui reçoit la notification d'une nouvelle candidature (avec le CV).
const DESTINATAIRES = (process.env.MAIL_NOTIFY || 'elouan.lebizec@prismia.be, timeo.lejeune@prismia.be')
  .split(',').map((a) => a.trim()).filter(Boolean);
// Mail de remerciement : page de réservation de la visio ice-breaker (Cal.com) et contacts de l'expéditeur.
const RESERVATION = 'https://cal.com/elouan-lebizec/ice-breaker';
const LINKEDIN = 'https://www.linkedin.com/in/elouan-le-bizec/';
const TELEPHONE = '+33 6 95 01 98 30';
// Accès réduit à la plateforme de formation, donné au candidat dans le mail de remerciement.
// Le mot de passe n'est jamais écrit dans ce fichier : il vient de la variable ACCES_MOT_DE_PASSE. Sans elle, le mail part
// sans ce bloc, et la notification envoyée à l'équipe le signale.
const ACCES = {
  url: process.env.ACCES_URL || 'https://prismia-bdr-management.vercel.app/',
  identifiant: process.env.ACCES_IDENTIFIANT || 'RecrutementBDR',
  motDePasse: (process.env.ACCES_MOT_DE_PASSE || '').trim(),
};
// Adresse publique du site : le logo de la signature y est hébergé (assets/mail/). À changer si le site change de domaine.
const SITE = (process.env.SITE_URL || 'https://site-prismia.vercel.app').replace(/\/$/, '');

// Signature de l'expéditeur, reprise de sa signature Gmail (Gmail ne l'ajoute pas aux mails envoyés par SMTP).
const SIGNATURE_TEXTE = `Elouan LE BIZEC
Sales Leader · Prismia
${EQUIPE}
${TELEPHONE}`;
const SIGNATURE_HTML = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0">
<tr>
<td style="padding:0 22px 0 0;vertical-align:middle"><img src="${SITE}/assets/mail/signature-prismia.png" width="84" height="84" alt="Prismia" style="display:block;border:0;border-radius:50%"></td>
<td style="padding:4px 0 4px 22px;vertical-align:middle;border-left:1px solid #d9d9de;font-family:Helvetica,Arial,sans-serif;color:#1f2430">
<div style="font-size:18px;line-height:1.3;font-weight:700;color:#141a26">Elouan LE BIZEC</div>
<div style="font-size:15px;line-height:1.5">Sales Leader · <b style="color:#141a26">Prismia</b></div>
<div style="font-size:14px;line-height:1.55"><a href="mailto:${EQUIPE}" style="color:#1f2430;text-decoration:none">${EQUIPE}</a></div>
<div style="font-size:14px;line-height:1.55"><a href="tel:${TELEPHONE.replace(/\s/g, '')}" style="color:#1f2430;text-decoration:none">${TELEPHONE}</a></div>
</td>
</tr>
</table>`;
const CV_MAX = 4 * 1024 * 1024; // une requête Vercel est limitée à 4,5 Mo

const FORMATS = { freelance: 'Freelance au RDV', stage: 'Stage' };
const HEURES = { 'moins-5': 'moins de 5 h', '5-10': '5 à 10 h', '10-20': '10 à 20 h', 'plus-20': '20 h et plus' };
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const json = (corps, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Une ligne de texte saisie : sans retour à la ligne ni caractère de contrôle, bornée en longueur.
const ligne = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);

function mois(v) {
  const m = /^(\d{4})-(\d{2})$/.exec(v);
  return m && +m[2] >= 1 && +m[2] <= 12 ? `${MOIS[+m[2] - 1]} ${m[1]}` : '';
}

function lire(fd) {
  const prenom = ligne(fd.get('prenom'), 60);
  if (!prenom) return { erreur: 'prenom' };
  const telephone = ligne(fd.get('telephone'), 40).replace(/[\s.\-()]/g, '');
  if (!/^(\+|00)?\d{9,15}$/.test(telephone)) return { erreur: 'telephone' };
  const email = ligne(fd.get('email'), 254).toLowerCase();
  if (!/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/.test(email)) return { erreur: 'email' };

  const format = ligne(fd.get('format'), 40).split(',').map((f) => FORMATS[f]).filter(Boolean).join(', ');
  const heures = HEURES[ligne(fd.get('heures'), 20)] || '';
  const brutDebut = ligne(fd.get('debut'), 20);
  const debut = brutDebut === 'maintenant' ? 'dès maintenant' : mois(brutDebut);
  const fin = mois(ligne(fd.get('fin'), 20));
  const periode = debut ? (fin ? `${debut}, jusqu'à ${fin}` : `${debut}, sans date de fin`) : '';
  const ecole = ligne(fd.get('ecole_linkedin'), 200);
  const source = ligne(fd.get('source'), 40).replace(/[^a-z0-9_-]/gi, '') || 'direct';

  return { prenom, telephone, email, format, heures, periode, ecole, source };
}

async function lireCv(fd) {
  const f = fd.get('cv');
  if (!f || typeof f === 'string' || !f.size) return { statut: 'absent' };
  if (f.size > CV_MAX) return { statut: 'trop-lourd' };
  const octets = Buffer.from(await f.arrayBuffer());
  if (octets.subarray(0, 5).toString('latin1') !== '%PDF-') return { statut: 'refuse' };
  const nom = (ligne(f.name, 80).replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\.pdf$/i, '') || 'cv') + '.pdf';
  return { statut: 'ok', piece: { filename: nom, content: octets.toString('base64') } };
}

// Par où partent les mails : 'simulation', 'gmail', 'resend', ou null si rien n'est configuré.
function canal() {
  if (process.env.MAIL_SIMULATION === '1' && process.env.VERCEL_ENV !== 'production') return 'simulation';
  if (process.env.GMAIL_APP_PASSWORD) return 'gmail';
  if (process.env.RESEND_API_KEY) return 'resend';
  return null;
}

function transportGmail() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: (process.env.SMTP_SECURE || '1') !== '0',
    // Google affiche le mot de passe d'application par groupes de quatre lettres : les espaces n'en font pas partie.
    auth: { user: GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD.replace(/\s+/g, '') },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
}

// mail : { from, to: [adresse], reply_to?, subject, text, html?, attachments?: [{ filename, content (base64) }] }
async function envoyer(mail) {
  const par = canal();
  if (par === 'simulation') {
    console.log('[simulation] mail non envoyé :', JSON.stringify({ ...mail, attachments: (mail.attachments || []).map((a) => a.filename) }, null, 1));
    return;
  }
  if (par === 'gmail') {
    const transport = transportGmail();
    try {
      await transport.sendMail({
        from: mail.from,
        to: mail.to,
        replyTo: mail.reply_to,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        attachments: (mail.attachments || []).map((a) => ({ filename: a.filename, content: a.content, encoding: 'base64', contentType: 'application/pdf' })),
      });
    } finally {
      transport.close();
    }
    return;
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(mail),
  });
  if (!r.ok) throw new Error(`Resend ${r.status} : ${(await r.text()).slice(0, 300)}`);
}

function notification(c, cv) {
  const etatCv = { ok: 'en pièce jointe', absent: 'non fourni', refuse: 'fourni mais illisible (pas un PDF)', 'trop-lourd': 'fourni mais trop lourd' }[cv.statut];
  const lignes = [
    ['Prénom', c.prenom],
    ['Téléphone', c.telephone],
    ['E-mail', c.email],
    ['Format', c.format || 'non précisé'],
    ['Disponibilité par semaine', c.heures || 'non précisée'],
    ['Période', c.periode || 'non précisée'],
    ['École ou LinkedIn', c.ecole || 'non précisé'],
    ['CV', etatCv],
    ['Provenance', c.source],
    ...(ACCES.motDePasse ? [] : [['Accès formation', 'non envoyé au candidat : la variable ACCES_MOT_DE_PASSE est absente']]),
  ];
  return {
    from: EXPEDITEUR,
    to: DESTINATAIRES,
    reply_to: c.email,
    subject: `Nouvelle candidature BDR : ${c.prenom}`,
    text: `Nouvelle candidature reçue sur la page carrière.\n\n${lignes.map(([k, v]) => `${k} : ${v}`).join('\n')}\n\nRépondre à ce mail écrit directement à ${c.prenom}.`,
    html: `<div style="font:15px/1.5 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
<p style="margin:0 0 14px"><b>Nouvelle candidature</b> reçue sur la page carrière.</p>
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse">${lignes
      .map(([k, v]) => `<tr><td style="padding:6px 18px 6px 0;color:#6b6b74;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`)
      .join('')}</table>
<p style="margin:16px 0 0;color:#6b6b74">Répondre à ce mail écrit directement à ${esc(c.prenom)}.</p>
</div>`,
    ...(cv.piece ? { attachments: [cv.piece] } : {}),
  };
}

function remerciement(c) {
  const rounds = [
    ['Round 1 : la visio ice-breaker', "On fait connaissance. À l'issue de ce round, tu as un accès complet à notre formation de recrutement : techniques et exemples de cold-call, IA, data et méthode commerciale."],
    ['Round 2 : la mise en pratique', 'Une fois la formation terminée, on fait des simulations de cold-call en visio, toi et moi.'],
    ['Round 3 : en conditions réelles', "On te réserve une matinée ou une après-midi pour utiliser nos outils, avec des numéros de clients qu'on te fournit. On fait le point ensemble et tu as notre retour dans les 24 h."],
  ];
  const acces = ACCES.motDePasse
    ? {
        texte: `\nEn attendant notre échange, voici un accès réduit à notre plateforme de formation.\n${ACCES.url}\nIdentifiant : ${ACCES.identifiant}\nMot de passe : ${ACCES.motDePasse}\n`,
        html: `<p style="margin:0 0 8px">En attendant notre échange, voici un accès réduit à notre <a href="${esc(ACCES.url)}" style="color:#6D29D9">plateforme de formation</a>.</p>
<p style="margin:0 0 22px;padding:12px 16px;background:#f5f5f2;border-radius:10px;display:inline-block;line-height:1.7">Identifiant : <b>${esc(ACCES.identifiant)}</b><br>Mot de passe : <b>${esc(ACCES.motDePasse)}</b></p>\n`,
      }
    : { texte: '', html: '' };
  return {
    from: EXPEDITEUR,
    to: [c.email],
    reply_to: EQUIPE,
    subject: `Ta candidature chez Prismia est bien arrivée, ${c.prenom}`,
    text: `Bonjour ${c.prenom},

Merci pour ta candidature au poste de BDR chez Prismia. Je l'ai bien reçue.

Pour continuer, tu dois prendre rendez-vous avec moi : réserve ton créneau de 30 minutes pour notre visio ice-breaker avec ce lien.
${RESERVATION}
Tu n'as rien à préparer.
${acces.texte}
Comment se passe le recrutement :
${rounds.map(([t, d], i) => `${i + 1}. ${t}. ${d}`).join('\n')}

Un process complet dure en moyenne 10 jours.

Une question ? Réponds simplement à ce mail, ou écris-moi par WhatsApp ou SMS au numéro ci-dessous.
Je suis aussi sur LinkedIn : ${LINKEDIN}

---
${SIGNATURE_TEXTE}`,
    html: `<div style="font:16px/1.55 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
<p style="margin:0 0 16px">Bonjour ${esc(c.prenom)},</p>
<p style="margin:0 0 16px">Merci pour ta candidature au poste de BDR chez Prismia. Je l'ai bien reçue.</p>
<p style="margin:0 0 14px">Pour continuer, tu dois prendre rendez-vous avec moi : réserve ton créneau de 30 minutes pour notre visio ice-breaker avec le bouton ci-dessous.</p>
<p style="margin:0 0 14px"><a href="${RESERVATION}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;font-weight:600;font-size:14px;line-height:1.2;padding:9px 18px;border-radius:999px">Réserver mon créneau</a></p>
<p style="margin:0 0 22px">Tu n'as rien à préparer.</p>
${acces.html}<p style="margin:0 0 8px"><b>Comment se passe le recrutement</b></p>
<ol style="margin:0 0 16px;padding-left:22px">${rounds.map(([t, d]) => `<li style="margin:0 0 10px"><b>${esc(t)}.</b> ${esc(d)}</li>`).join('')}</ol>
<p style="margin:0 0 22px">Un process complet dure en moyenne 10 jours.</p>
<p style="margin:0 0 18px">Une question ? Réponds simplement à ce mail, ou écris-moi par WhatsApp ou SMS au numéro ci-dessous. Je suis aussi sur <a href="${LINKEDIN}" style="color:#6D29D9">LinkedIn</a>.</p>
<p style="margin:0 0 14px;color:#8b8b93">---</p>
${SIGNATURE_HTML}
</div>`,
  };
}

export async function POST(request) {
  // Le formulaire n'est accepté que depuis le site lui-même.
  const origine = request.headers.get('origin');
  if (origine) {
    let hote = '';
    try { hote = new URL(origine).host; } catch {}
    const ici = [request.headers.get('host'), request.headers.get('x-forwarded-host')];
    try { ici.push(new URL(request.url).host); } catch {}
    if (!ici.includes(hote)) return json({ erreur: 'origine' }, 403);
  }
  if (Number(request.headers.get('content-length') || 0) > 4.5 * 1024 * 1024) return json({ erreur: 'cv' }, 413);

  if (!canal()) {
    console.error('Ni GMAIL_APP_PASSWORD ni RESEND_API_KEY : aucune candidature ne peut être transmise.');
    return json({ erreur: 'configuration' }, 503);
  }

  let fd;
  try { fd = await request.formData(); } catch { return json({ erreur: 'formulaire' }, 400); }

  const c = lire(fd);
  if (c.erreur) return json({ erreur: c.erreur }, 400);
  const cv = await lireCv(fd);

  // La notification d'abord : sans elle la candidature serait perdue, donc le candidat doit pouvoir réessayer.
  try {
    await envoyer(notification(c, cv));
  } catch (e) {
    console.error('Notification non envoyée :', e.message);
    return json({ erreur: 'envoi' }, 502);
  }

  // Le remerciement ensuite ; s'il échoue (adresse erronée, par exemple), l'équipe est prévenue.
  let merci = 'ok';
  try {
    await envoyer(remerciement(c));
  } catch (e) {
    merci = 'echec';
    console.error('Remerciement non envoyé :', e.message);
    try {
      await envoyer({
        from: EXPEDITEUR,
        to: DESTINATAIRES,
        subject: `Mail de remerciement non parti : ${c.prenom}`,
        text: `Le mail de remerciement destiné à ${c.prenom} (${c.email}) n'a pas pu être envoyé. Sa candidature, elle, vous est bien parvenue. Vérifiez l'adresse avant de lui écrire.`,
      });
    } catch {}
  }

  return json({ ok: true, merci, ...(cv.statut === 'absent' ? {} : { cv: cv.statut }) });
}

export function GET() {
  return json({ erreur: 'methode' }, 405);
}
