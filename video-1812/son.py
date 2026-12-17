#!/usr/bin/env python3
"""
Son de la vidéo « La guerre de 1812 » : voix off française + effets sonores.
  python3 son.py             -> crée voix-off.m4a, effets-sonores.m4a, son-complet.m4a et guerre-1812-voix.mp4
  python3 son.py --voix fr-CA-AntoineNeural   (autre voix, ex. accent québécois)
Il faut : pip3 install edge-tts numpy   et   ffmpeg (brew install ffmpeg)
Les moments des effets viennent de events.json (créé par « npm run export »).
"""
import asyncio, hashlib, json, os, subprocess, sys, tempfile, wave

import numpy as np

import edge_tts

# Certificat personnalisé (facultatif) : variable EDGE_TTS_CA=/chemin/vers/ca.crt
if os.environ.get('EDGE_TTS_CA'):
    import ssl, edge_tts.communicate
    edge_tts.communicate.SSL_CTX = ssl.create_default_context(cafile=os.environ['EDGE_TTS_CA'])

ICI = os.path.dirname(os.path.abspath(__file__))
VOIX = sys.argv[sys.argv.index('--voix') + 1] if '--voix' in sys.argv else 'fr-FR-HenriNeural'

# (début en secondes, fin à ne pas dépasser, phrase) — calé sur les scènes de lib/anim.js
REPLIQUES = [
    (0.15, 3.35, "Et si le Canada était devenu américain ?"),
    (3.38, 5.4, "Juin 1812."),
    (5.4, 9.1, "Pour les Américains, ce sera facile."),
    (9.3, 12.0, "Le plan : envahir le Canada."),
    (12.1, 15.1, "Ils sont quatorze fois plus nombreux !"),
    (16.0, 21.1, "Détroit tombe : deux mille cinq cents Américains se rendent !"),
    (21.05, 24.5, "À Queenston Heights, les Américains sont repoussés…"),
    (24.6, 27.0, "mais Brock y laisse la vie."),
    (27.4, 33.0, "En 1813, les Américains incendient York, l'actuelle Toronto."),
    (33.3, 39.0, "Cap sur Montréal… mais à Châteauguay, ils sont stoppés net !"),
    (39.3, 45.0, "1814 : Washington brûle… même la Maison-Blanche !"),
    (45.2, 49.0, "Le lendemain, une tornade éteint l'incendie !"),
    (49.3, 54.2, "Baltimore résiste aux bombes… et l'hymne américain est né !"),
    (54.4, 60.1, "Traité de Gand. Résultat : aucune frontière ne bouge !"),
    (60.3, 64.4, "Bonus : une grande bataille… après la paix !"),
    (64.8, 69.8, "Bref… le Canada est resté le Canada."),
]


def duree(f):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', f])
    return float(json.loads(out)['format']['duration'])


async def dire(texte, fichier, vitesse):
    await edge_tts.Communicate(texte, VOIX, rate=f'{vitesse:+d}%', pitch='-2Hz').save(fichier)


# ---------------------------------------------------------------------------
# Effets sonores fabriqués par calcul (aucun fichier externe, libres de droits)
# ---------------------------------------------------------------------------
SR = 48000
RNG = np.random.default_rng(1812)


def env(n, attack, release):
    e = np.ones(n)
    a = max(1, int(attack * SR)); r = max(1, int(release * SR))
    e[:a] = np.linspace(0, 1, a)
    e[-r:] *= np.linspace(1, 0, r)
    return e


def lowpass(x, cutoff):
    """Filtre passe-bas à 1 pôle ; cutoff peut varier dans le temps (tableau)."""
    cutoff = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    a = 1 - np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc); y[i] = acc
    return y


def whoosh(d, pitch=1.0):
    n = int(d * SR)
    ph = np.linspace(0, 1, n)
    shape = np.sin(np.pi * ph) ** 2
    cut = (300 + 3500 * shape) * pitch
    x = lowpass(lowpass(RNG.standard_normal(n), cut), cut) * shape * 2.2
    pan = 0.5 + 0.4 * np.sin(np.pi * (ph - 0.5))
    return np.stack([x * (1 - pan), x * pan], 1)


def boom():
    d = 1.6; n = int(d * SR); tt = np.arange(n) / SR
    f = 32 + 70 * np.exp(-tt * 9)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 3.2)
    nz = lowpass(RNG.standard_normal(n), 900) * np.exp(-tt * 9) * 1.4
    crack = RNG.standard_normal(n) * np.exp(-tt * 60) * 0.5
    x = np.tanh((sub * 1.3 + nz + crack) * 1.6)
    return np.stack([x, x], 1)


def punch(big=False):
    d = 0.5; n = int(d * SR); tt = np.arange(n) / SR
    f = 50 + (160 if big else 110) * np.exp(-tt * 30)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * (6 if big else 10))
    snap = (RNG.standard_normal(n) - lowpass(RNG.standard_normal(n), 2500)) * np.exp(-tt * 70) * 0.35
    x = np.tanh((body + snap) * 1.5) * (1.0 if big else 0.7)
    return np.stack([x, x], 1)


def tick():
    d = 0.25; n = int(d * SR); tt = np.arange(n) / SR
    x = (np.sin(2 * np.pi * 1600 * tt) * 0.5 + np.sin(2 * np.pi * 2400 * tt) * 0.3) * np.exp(-tt * 28)
    return np.stack([x, x], 1) * 0.5


def fire(d, big=False):
    n = int(d * SR); tt = np.arange(n) / SR
    roar = lowpass(RNG.standard_normal(n), 380) * (2.4 if big else 1.6)
    roar *= 0.75 + 0.25 * np.sin(2 * np.pi * 0.7 * tt + 1)
    cr = np.zeros(n)
    k = int(d * (38 if big else 26))
    for pos in RNG.integers(0, n - 2000, k):
        L = int(RNG.uniform(0.002, 0.012) * SR)
        cr[pos:pos + L] += RNG.standard_normal(L) * np.exp(-np.arange(L) / (L / 4)) * RNG.uniform(0.2, 1.0)
    x = (roar + cr * 0.9) * env(n, 0.25, 0.6)
    return np.stack([x * 0.95, x * 1.05], 1)


def chime():
    d = 2.6; n = int(d * SR); tt = np.arange(n) / SR
    x = np.zeros(n)
    for f, a, dec in [(523.25, 1, 1.4), (659.25, .8, 1.6), (783.99, .7, 1.8), (1046.5, .5, 2.2), (1567.98, .25, 3)]:
        x += a * np.sin(2 * np.pi * f * tt * (1 + 0.002 * np.sin(2 * np.pi * 5 * tt))) * np.exp(-tt * dec)
    x *= env(n, 0.01, 0.3) * 0.35
    return np.stack([x, np.roll(x, 300)], 1)


def riser(d):
    n = int(d * SR); tt = np.arange(n) / SR; ph = tt / d
    x = lowpass(RNG.standard_normal(n), 200 + 5000 * ph ** 2) * ph ** 2 * 1.5
    x += np.sin(2 * np.pi * np.cumsum(80 + 300 * ph ** 2) / SR) * ph ** 3 * 0.5
    return np.stack([x, x], 1)


def bruit_long(d, cut, amp, fin=0.5):
    n = int(d * SR)
    x = lowpass(RNG.standard_normal(n), cut) * amp * env(n, min(0.8, d / 3), min(fin, d / 3))
    return np.stack([x, np.roll(x, 400)], 1)


def pluie(d):
    n = int(d * SR)
    w = RNG.standard_normal(n)
    x = (w - lowpass(w, 1500)) * 0.5 * env(n, 0.8, 0.8)
    return np.stack([x, np.roll(x, 900)], 1)


def tonnerre():
    d = 3.0; n = int(d * SR); tt = np.arange(n) / SR
    crack = (RNG.standard_normal(n) - lowpass(RNG.standard_normal(n), 3000)) * np.exp(-tt * 25) * 0.8
    rumble = lowpass(lowpass(RNG.standard_normal(n), 120), 120) * 9 * np.exp(-tt * 1.2) * (1 - np.exp(-tt * 20))
    x = np.tanh(crack + rumble)
    return np.stack([x, x], 1)


def sifflement():
    d = 0.85; n = int(d * SR); tt = np.arange(n) / SR
    f = 2200 - 1400 * tt / d
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25 * env(n, 0.05, 0.1)
    x += (RNG.standard_normal(n) - lowpass(RNG.standard_normal(n), 2000)) * 0.08
    return np.stack([x * 0.8, x], 1)


def frappe():
    d = 0.05; n = int(d * SR); tt = np.arange(n) / SR
    x = (RNG.standard_normal(n) - lowpass(RNG.standard_normal(n), 2500)) * np.exp(-tt * 140) * 0.9
    x += np.sin(2 * np.pi * 1800 * tt) * np.exp(-tt * 200) * 0.3
    return np.stack([x, x], 1)


def effets(events, total):
    out = np.zeros((int(total * SR) + SR, 2))
    gain = {'whoosh': 0.55, 'swoosh': 0.35, 'boom': 0.9, 'punch': 0.45, 'tick': 0.5, 'fire': 0.35, 'chime': 0.6,
            'riser': 0.5, 'waves': 0.35, 'whistle': 0.35, 'burst': 0.45, 'rain': 0.35, 'wind': 0.5, 'thunder': 0.8, 'type': 0.25}
    for e in events:
        typ = e['type']
        if typ == 'whoosh': snd = whoosh(max(0.6, min(e['d'], 3.0)))
        elif typ == 'swoosh': snd = whoosh(max(0.4, min(e['d'], 1.6)), pitch=1.8)
        elif typ == 'boom': snd = boom()
        elif typ == 'punch': snd = punch(e.get('big'))
        elif typ == 'tick': snd = tick()
        elif typ == 'fire': snd = fire(e['d'], e.get('big'))
        elif typ == 'chime': snd = chime()[: int(SR * (1.2 if e.get('short') else 2.6))]
        elif typ == 'riser': snd = riser(e['d'])
        elif typ == 'waves': snd = bruit_long(e['d'], 500, 1.2)
        elif typ == 'wind': snd = bruit_long(e['d'], 300, 2.2, fin=1.0)
        elif typ == 'rain': snd = pluie(e['d'])
        elif typ == 'thunder': snd = tonnerre()
        elif typ == 'whistle': snd = sifflement()
        elif typ == 'burst': snd = boom() * 0.6
        elif typ == 'type': snd = frappe()
        else: continue
        if e.get('soft'): snd = snd * 0.5
        i = int(e['t'] * SR)
        snd = snd[: max(0, len(out) - i)]
        out[i:i + len(snd)] += snd * gain[typ]
    out = out[: int(total * SR)]
    out /= max(1e-9, np.abs(out).max()) / 0.9
    return out


def ecrire_wav(fichier, data):
    pcm = (np.clip(data, -1, 1) * 32767).astype('<i2')
    with wave.open(fichier, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())


async def voix_off(voix):
    """Crée voix-off.m4a ; réutilise le fichier si les phrases et la voix n'ont pas changé."""
    empreinte = hashlib.md5(json.dumps([VOIX, REPLIQUES]).encode()).hexdigest()
    memo = os.path.join(ICI, '.voix-off.md5')
    if os.path.exists(voix) and os.path.exists(memo) and open(memo).read() == empreinte:
        print('Voix off inchangée, réutilisée :', voix)
        return
    tmp = tempfile.mkdtemp()
    morceaux = []
    for i, (debut, fin, texte) in enumerate(REPLIQUES):
        f = os.path.join(tmp, f'{i}.mp3')
        vitesse = 0  # vitesse naturelle ; si une phrase dépasse, raccourcis-la plutôt que d'accélérer
        while True:
            await dire(texte, f, vitesse)
            d = duree(f)
            if debut + d <= fin or vitesse >= 12:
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
    filtres.append(f'{mix}amix=inputs={len(morceaux)}:normalize=0,apad,atrim=0:{duree(os.path.join(ICI, "guerre-1812.mp4"))},'
                   f'loudnorm=I=-16:TP=-1.5:LRA=11[out]')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *entrees, '-filter_complex', ';'.join(filtres),
                    '-map', '[out]', '-ac', '2', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', voix], check=True)
    open(memo, 'w').write(empreinte)
    print('Voix off :', voix)


async def main():
    voix = os.path.join(ICI, 'voix-off.m4a')
    await voix_off(voix)

    # Effets sonores
    ev_file = os.path.join(ICI, 'events.json')
    if not os.path.exists(ev_file):
        sys.exit("events.json introuvable : lance d'abord « npm run export ».")
    events = json.load(open(ev_file))
    duree_video = duree(os.path.join(ICI, 'guerre-1812.mp4'))
    tmp = tempfile.mkdtemp()
    wav = os.path.join(tmp, 'sfx.wav')
    ecrire_wav(wav, effets(events, duree_video))
    sfx = os.path.join(ICI, 'effets-sonores.m4a')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'aac', '-b:a', '192k', sfx], check=True)
    print('Effets sonores :', sfx, f'({len(events)} effets)')

    # Mixage final : voix au premier plan, effets en dessous (la voix "baisse" les effets quand elle parle)
    video = os.path.join(ICI, 'guerre-1812.mp4')
    sortie = os.path.join(ICI, 'guerre-1812-voix.mp4')
    filtre = ('[1:a]asplit=2[v1][v2];'
              '[2:a]volume=0.55[fx];'
              '[fx][v1]sidechaincompress=threshold=0.05:ratio=4:attack=20:release=300[fxd];'
              '[v2][fxd]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=11[a]')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', video, '-i', voix, '-i', sfx,
                    '-filter_complex', filtre, '-map', '0:v', '-map', '[a]', '-c:v', 'copy',
                    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', sortie], check=True)
    print('Vidéo finale (voix + effets) :', sortie)
    # piste son complète seule (utilisée par la page de prévisualisation)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', sortie, '-vn', '-c:a', 'copy',
                    os.path.join(ICI, 'son-complet.m4a')], check=True)


asyncio.run(main())
