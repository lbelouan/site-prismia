#!/usr/bin/env python3
"""Serveur local du site, pour la prévisualisation.

    python3 tools/serveur.py [port]        (4173 par défaut ; à lancer depuis le dossier du projet)

Deux différences avec « python3 -m http.server » :
- il répond aux demandes partielles (en-tête Range, réponse 206). Safari en a besoin pour lire une vidéo :
  sans elles, les vidéos restent figées sur leur affiche ;
- il demande au navigateur de ne rien garder en cache, pour qu'un simple rechargement montre la dernière version.
"""
import os, re, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Requete(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    plage = None

    def send_head(self):
        self.plage = None
        demande = self.headers.get('Range')
        chemin = self.translate_path(self.path)
        m = re.match(r'bytes=(\d*)-(\d*)$', demande.strip()) if demande else None
        if not m or os.path.isdir(chemin) or not os.path.isfile(chemin):
            return super().send_head()
        taille = os.path.getsize(chemin)
        debut, fin = m.group(1), m.group(2)
        if debut == '' and fin == '':
            return super().send_head()
        if debut == '':                       # « les N derniers octets »
            debut, fin = max(0, taille - int(fin)), taille - 1
        else:
            debut, fin = int(debut), min(int(fin) if fin else taille - 1, taille - 1)
        if debut >= taille or debut > fin:
            self.send_response(416)
            self.send_header('Content-Range', 'bytes */%d' % taille)
            self.send_header('Content-Length', '0')
            self.end_headers()
            return None
        fichier = open(chemin, 'rb')
        fichier.seek(debut)
        self.plage = (debut, fin)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(chemin))
        self.send_header('Content-Range', 'bytes %d-%d/%d' % (debut, fin, taille))
        self.send_header('Content-Length', str(fin - debut + 1))
        self.send_header('Last-Modified', self.date_time_string(os.path.getmtime(chemin)))
        self.end_headers()
        return fichier

    def copyfile(self, source, sortie):
        if not self.plage:
            return super().copyfile(source, sortie)
        reste = self.plage[1] - self.plage[0] + 1
        while reste > 0:
            bloc = source.read(min(65536, reste))
            if not bloc:
                break
            sortie.write(bloc)
            reste -= len(bloc)

    def end_headers(self):
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass          # le navigateur a coupé la lecture : rien à signaler

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 4173
    os.chdir(RACINE)
    serveur = ThreadingHTTPServer(('127.0.0.1', port), Requete)
    serveur.daemon_threads = True
    print('Site servi sur http://localhost:%d  (Ctrl + C pour arrêter)' % port, flush=True)
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        pass
