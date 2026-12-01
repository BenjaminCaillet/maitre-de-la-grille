# Génère la voix de Gégé avec Chatterbox Multilingual (Resemble AI, licence MIT) en clonant un court extrait de ta voix.
# Pas besoin du texte de l'extrait. Tout tourne en local sur la carte graphique.
#
#   C:\Users\benja\chatterbox-voix\Scripts\python.exe scripts\voice-chatterbox.py --ref dubs\ref-02.wav --limit 5
#   options : --exaggeration 0.6 (plus expressif)  --cfg 0.5 (plus bas = plus lent et posé)  --temperature 0.8
#
# Lit public/voice/jobs.json (produit par « node scripts/voice-f5.js export »), saute les fichiers déjà présents.
# Ensuite : « node scripts/voice-f5.js manifest ».
import argparse, json, os, time
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("--ref", required=True)
ap.add_argument("--limit", type=int, default=0)
ap.add_argument("--exaggeration", type=float, default=0.6)
ap.add_argument("--cfg", type=float, default=0.5)
ap.add_argument("--temperature", type=float, default=0.8)
ap.add_argument("--jobs", default=os.path.join(os.path.dirname(__file__), "..", "public", "voice", "jobs.json"))
a = ap.parse_args()

import torch, lameenc
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
model = ChatterboxMultilingualTTS.from_pretrained(device="cuda" if torch.cuda.is_available() else "cpu")

def save_mp3(path, wav, sr):
    x = wav.squeeze().detach().cpu().numpy().astype(np.float32)
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes()
    enc = lameenc.Encoder(); enc.set_bit_rate(64); enc.set_in_sample_rate(sr); enc.set_channels(1); enc.set_quality(2)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f: f.write(enc.encode(pcm) + enc.flush())

jobs = [j for j in json.load(open(a.jobs, encoding="utf-8")) if not os.path.exists(j["file"])]
if a.limit: jobs = jobs[: a.limit]
print(f"{len(jobs)} phrases à générer", flush=True)
t0 = time.time()
for n, j in enumerate(jobs, 1):
    wav = model.generate(j["text"], language_id="fr", audio_prompt_path=a.ref, exaggeration=a.exaggeration, cfg_weight=a.cfg, temperature=a.temperature)
    save_mp3(j["file"], wav, model.sr)
    el = time.time() - t0
    print(f"{n}/{len(jobs)}  ({el / n:.1f} s/phrase, reste ~{(len(jobs) - n) * el / n / 60:.0f} min)  {j['text'][:70]}", flush=True)
print("Terminé.")
