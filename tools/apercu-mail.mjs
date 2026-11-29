// Aperçu du mail de remerciement, sans rien envoyer : node tools/apercu-mail.mjs [prénom]
// Écrit tools/apercu-mail.html (dossier non publié), à ouvrir sur http://localhost:4173/tools/apercu-mail.html
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.env.RESEND_API_KEY = 'apercu';
process.env.SITE_URL = 'http://localhost:4173'; // le logo de la signature est lu en local
delete process.env.GMAIL_APP_PASSWORD;
process.env.ACCES_MOT_DE_PASSE ||= 'mot-de-passe-exemple'; // valeur d'aperçu, jamais la vraie
const mails = [];
globalThis.fetch = async (_url, init) => { mails.push(JSON.parse(init.body)); return new Response('{}', { status: 200 }); };

const { POST } = await import(new URL('../api/liste-attente.js', import.meta.url));
const fd = new FormData();
for (const [k, v] of Object.entries({ prenom: process.argv[2] || 'Camille', telephone: '0612345678', email: 'camille@exemple.test' })) fd.append(k, v);
await POST(new Request('https://site.test/api/liste-attente', { method: 'POST', body: fd, headers: { origin: 'https://site.test', host: 'site.test' } }));

const merci = mails[1];
const page = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Aperçu du mail</title>
<body style="margin:0;background:#f1f1f3;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif">
<div style="max-width:1100px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.12)">
<div style="padding:16px 24px;border-bottom:1px solid #e6e6ea;font-size:14px;color:#55555e">
<div><b style="color:#111">${merci.subject}</b></div><div>De : ${merci.from.replace(/</g, '&lt;')}</div><div>À : ${merci.to[0]}</div></div>
<div style="padding:24px">${merci.html}</div></div></body></html>`;
writeFileSync(fileURLToPath(new URL('./apercu-mail.html', import.meta.url)), page);
console.log('aperçu écrit : tools/apercu-mail.html');
