"""Run obadx/muaalem-model-v3_2 on one WAV and save the RAW per-frame output of
every head (softmax over each head's vocabulary), with no reference text.

Usage: python -I run_muaalem.py MODEL_DIR WAV_PATH OUT_JSON
Measurement only. Not app code.
"""
import json, sys, time
import numpy as np
import soundfile as sf
import torch
from transformers import AutoFeatureExtractor
from quran_muaalem.modeling.modeling_multi_level_ctc import Wav2Vec2BertForMultilevelCTC
from quran_muaalem.modeling.multi_level_tokenizer import MultiLevelTokenizer


def load_wav16k(path):
    wav, sr = sf.read(path, dtype="float32", always_2d=True)
    wav = wav.mean(axis=1)
    if sr != 16000:
        # linear resample (only used if a file is not 16 kHz)
        n = int(round(len(wav) * 16000 / sr))
        wav = np.interp(np.linspace(0, len(wav) - 1, n), np.arange(len(wav)), wav).astype("float32")
    return wav, sr


def main(model_dir, wav_path, out_path):
    t0 = time.time()
    model = Wav2Vec2BertForMultilevelCTC.from_pretrained(model_dir).eval().to(torch.float32)
    tok = MultiLevelTokenizer(model_dir)
    proc = AutoFeatureExtractor.from_pretrained(model_dir)
    t_load = time.time() - t0
    wav, sr = load_wav16k(wav_path)
    feats = proc([wav], sampling_rate=16000, return_tensors="pt")
    with torch.no_grad():
        logits = model(**feats, return_dict=False)[0]
    dur = len(wav) / 16000
    heads = {}
    for level, lg in logits.items():
        p = torch.softmax(lg[0].float(), dim=-1).numpy()
        heads[level] = {
            "vocab": {int(k): v for k, v in tok.id_to_vocab[level].items()},
            "probs": np.round(p, 4).tolist(),
        }
    n = next(iter(logits.values())).shape[1]
    out = {
        "wav": wav_path, "orig_sr": sr, "duration_s": dur, "frames": n,
        "frame_s": dur / n, "load_s": round(t_load, 1),
        "run_s": round(time.time() - t0 - t_load, 1), "heads": heads,
    }
    json.dump(out, open(out_path, "w"), ensure_ascii=False)
    print(f"loaded in {t_load:.1f}s, {n} frames, {dur/n*1000:.1f} ms/frame, run {out['run_s']}s")


if __name__ == "__main__":
    main(*sys.argv[1:4])
