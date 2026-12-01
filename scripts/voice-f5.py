# Génère la voix de Gégé avec F5-TTS (modèle français RASPIAUDIO/F5-French-MixedSpeakers-reduced, licence CC BY-NC 4.0)
# à partir d'un court échantillon de ta voix. Tout tourne en local sur la carte graphique.
#
#   C:\Users\benja\f5-voix\Scripts\python.exe scripts\voice-f5.py --ref voix-reference.wav --ref-text "le texte exact de l'échantillon"
#   options : --limit 5 (essai sur quelques phrases)   --speed 1.05   --nfe 32 (qualité, 16 = plus rapide)
#
# Lit public/voice/jobs.json (produit par « node scripts/voice-f5.js export »), saute les fichiers déjà présents :
# on peut interrompre et relancer sans rien perdre. Ensuite : « node scripts/voice-f5.js manifest ».
import argparse, json, os, sys, time
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("--ref", required=True, help="échantillon de ta voix (wav, mp3, m4a)")
ap.add_argument("--ref-text", default="", help="texte exact prononcé dans l'échantillon (vide = transcription automatique, qui télécharge Whisper)")
ap.add_argument("--limit", type=int, default=0)
ap.add_argument("--speed", type=float, default=1.0)
ap.add_argument("--nfe", type=int, default=32)
ap.add_argument("--jobs", default=os.path.join(os.path.dirname(__file__), "..", "public", "voice", "jobs.json"))
a = ap.parse_args()

from huggingface_hub import hf_hub_download
from f5_tts.api import F5TTS
import lameenc

REPO = "RASPIAUDIO/F5-French-MixedSpeakers-reduced"
ckpt = hf_hub_download(REPO, "model_last_reduced.pt")
vocab = hf_hub_download(REPO, "vocab.txt")
tts = F5TTS(model="F5TTS_Base", ckpt_file=ckpt, vocab_file=vocab, device="cuda")

def save_mp3(path, wav, sr):
    pcm = (np.clip(np.asarray(wav, dtype=np.float32), -1, 1) * 32767).astype(np.int16).tobytes()
    enc = lameenc.Encoder(); enc.set_bit_rate(64); enc.set_in_sample_rate(sr); enc.set_channels(1); enc.set_quality(2)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f: f.write(enc.encode(pcm) + enc.flush())

jobs = [j for j in json.load(open(a.jobs, encoding="utf-8")) if not os.path.exists(j["file"])]
if a.limit: jobs = jobs[: a.limit]
print(f"{len(jobs)} phrases à générer", flush=True)
t0 = time.time()
for n, j in enumerate(jobs, 1):
    wav, sr, _ = tts.infer(ref_file=a.ref, ref_text=a.ref_text, gen_text=j["text"], speed=a.speed, nfe_step=a.nfe, remove_silence=True)
    save_mp3(j["file"], wav, sr)
    el = time.time() - t0
    print(f"{n}/{len(jobs)}  ({el / n:.1f} s/phrase, reste ~{(len(jobs) - n) * el / n / 60:.0f} min)  {j['text'][:70]}", flush=True)
print("Terminé.")
