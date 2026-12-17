#!/usr/bin/env python3
"""
Voix off française pour la vidéo « La guerre de 1812 ».
  python3 voix.py            -> crée voix-off.m4a puis guerre-1812-voix.mp4
  python3 voix.py --voix fr-CA-AntoineNeural   (autre voix, ex. accent québécois)
Il faut : pip3 install edge-tts   et   ffmpeg (brew install ffmpeg)
"""
import asyncio, json, os, subprocess, sys, tempfile

import edge_tts

# Certificat personnalisé (facultatif) : variable EDGE_TTS_CA=/chemin/vers/ca.crt
if os.environ.get('EDGE_TTS_CA'):
    import ssl, edge_tts.communicate
    edge_tts.communicate.SSL_CTX = ssl.create_default_context(cafile=os.environ['EDGE_TTS_CA'])

ICI = os.path.dirname(os.path.abspath(__file__))
VOIX = sys.argv[sys.argv.index('--voix') + 1] if '--voix' in sys.argv else 'fr-FR-HenriNeural'
DUREE_VIDEO = 45.0

# (début en secondes, fin à ne pas dépasser, phrase) — calé sur les scènes de lib/anim.js
REPLIQUES = [
    (0.3, 4.1, "1812. Les États-Unis croient que ce sera facile."),
    (4.3, 9.1, "Leur plan ? Envahir le Canada… et le garder."),
    (9.4, 14.1, "Mais Brock et Tecumseh frappent fort. Détroit tombe !"),
    (14.3, 18.2, "Queenston Heights : les Américains reculent."),
    (18.5, 23.1, "En 1813, ils incendient York, l'actuelle Toronto."),
    (23.4, 28.2, "Mais devant Montréal… ils sont stoppés net."),
    (28.3, 34.2, "1814 : Washington brûle… même la Maison-Blanche !"),
    (34.4, 40.3, "Le traité de Gand met fin à la guerre. Et aucune frontière ne bouge !"),
    (40.6, 44.8, "Le Canada est resté… le Canada."),
]


def duree(f):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', f])
    return float(json.loads(out)['format']['duration'])


async def dire(texte, fichier, vitesse):
    await edge_tts.Communicate(texte, VOIX, rate=f'{vitesse:+d}%', pitch='-2Hz').save(fichier)


async def main():
    tmp = tempfile.mkdtemp()
    morceaux = []
    for i, (debut, fin, texte) in enumerate(REPLIQUES):
        f = os.path.join(tmp, f'{i}.mp3')
        vitesse = 0  # vitesse naturelle ; si une phrase dépasse, raccourcis-la plutôt que d'accélérer
        while True:
            await dire(texte, f, vitesse)
            d = duree(f)
            if debut + d <= fin or vitesse >= 6:
                break
            vitesse += 2
        if debut + d > fin:
            print(f'  ATTENTION : phrase trop longue de {debut + d - fin:.1f} s, raccourcis-la.')
        print(f'{debut:5.1f}s  {d:4.1f}s / {fin - debut:4.1f}s  ({vitesse:+d}%)  {texte}')
        morceaux.append((debut, f))

    # Assemble les répliques à leur place sur 45 s
    entrees, filtres = [], []
    for i, (debut, f) in enumerate(morceaux):
        entrees += ['-i', f]
        ms = int(debut * 1000)
        filtres.append(f'[{i}:a]aresample=48000,adelay={ms}|{ms}[a{i}]')
    mix = ''.join(f'[a{i}]' for i in range(len(morceaux)))
    filtres.append(f'{mix}amix=inputs={len(morceaux)}:normalize=0,apad,atrim=0:{DUREE_VIDEO},'
                   f'loudnorm=I=-16:TP=-1.5:LRA=11[out]')
    voix = os.path.join(ICI, 'voix-off.m4a')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *entrees, '-filter_complex', ';'.join(filtres),
                    '-map', '[out]', '-ac', '2', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', voix], check=True)
    print('Voix off :', voix)

    video = os.path.join(ICI, 'guerre-1812.mp4')
    sortie = os.path.join(ICI, 'guerre-1812-voix.mp4')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', video, '-i', voix, '-map', '0:v', '-map', '1:a',
                    '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', sortie], check=True)
    print('Vidéo avec voix :', sortie)


asyncio.run(main())
