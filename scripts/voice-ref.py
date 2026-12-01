# Découpe un long enregistrement (dubs/Benjamin.mp3) en courts extraits dont on connaît le texte exact, comme F5-TTS les aime.
# Méthode : on estime où commence chaque paragraphe du texte (dubs/Benjamin.txt) d'après sa longueur, puis on se cale
# sur la pause la plus proche dans l'audio.
#
#   C:\Users\benja\f5-voix\Scripts\python.exe scripts\voice-ref.py dubs\Benjamin.mp3 dubs\Benjamin.txt
# Écrit dubs/ref-01.wav, ref-02.wav… et dubs/refs.json ([fichier, texte, durée]).
import json, os, sys
import numpy as np, librosa, soundfile as sf

audio, txt = sys.argv[1], sys.argv[2]
y, sr = librosa.load(audio, sr=24000, mono=True)
paras = [p.strip() for p in open(txt, encoding="utf-8").read().split("\n\n") if p.strip()]
speech = librosa.effects.split(y, top_db=35, frame_length=1024, hop_length=256)
t0, t1 = speech[0][0] / sr, speech[-1][1] / sr
# pauses (début, fin, milieu, durée) entre deux zones parlées
pauses = [(speech[i][1] / sr, speech[i + 1][0] / sr) for i in range(len(speech) - 1)]
pauses = [(a, b, (a + b) / 2, b - a) for a, b in pauses if b - a >= 0.25]
print(f"{len(y) / sr:.1f} s d'audio, parole de {t0:.1f} à {t1:.1f} s, {len(pauses)} pauses, {len(paras)} paragraphes")

# position attendue de chaque coupure, au prorata du nombre de caractères (en tenant compte des points de suspension, plus lents)
w = np.array([len(p) + 25 * p.count("...") + 10 for p in paras], dtype=float)
expected = t0 + (t1 - t0) * np.cumsum(w)[:-1] / w.sum()
cuts, used = [], set()
for e in expected:
    cand = [(abs(p[2] - e) - 0.4 * p[3], i) for i, p in enumerate(pauses) if i not in used and (not cuts or p[2] > cuts[-1] + 0.5)]
    if not cand: print("pas assez de pauses"); sys.exit(1)
    _, i = min(cand); used.add(i); cuts.append(pauses[i][2])
bounds = [t0 - 0.15] + cuts + [t1 + 0.15]

out = os.path.dirname(audio); refs = []
for i, p in enumerate(paras):
    a, b = max(0, bounds[i]), min(len(y) / sr, bounds[i + 1])
    clip = y[int(a * sr): int(b * sr)]
    clip, _ = librosa.effects.trim(clip, top_db=35)
    clip = np.concatenate([np.zeros(int(0.1 * sr)), clip, np.zeros(int(0.15 * sr))])
    f = os.path.join(out, f"ref-{i + 1:02d}.wav"); sf.write(f, clip, sr)
    rate = len(p) / max(0.1, len(clip) / sr)
    refs.append([f, p, round(len(clip) / sr, 1)])
    print(f"ref-{i + 1:02d}  {len(clip) / sr:5.1f} s  {rate:4.1f} car/s  {p[:70]}")
json.dump(refs, open(os.path.join(out, "refs.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
