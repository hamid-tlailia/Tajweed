# muaalem-oracle (measurement workshop only, not app code)

Decision (Dec 15 2026): not a permanent pass. Kept here for occasional audits when a new rule family is added; never part of the pipeline. Inherited licence constraints: docs/INHERITED-CONSTRAINTS.md.

An independent second witness for the engine's judgements. Nothing here is used by the app,
and the model is never to be added to the app or exported to ONNX for it.

- Model: obadx/muaalem-model-v3_2, commit 5e1a7220bb4ff2f2db9072f4053cf2894c4255d3,
  model.safetensors sha256 6b6a2e85303d17ff0f3af5e1fc79ac83daecee409c756ddf27f0ced59393bb41.
- Licence: QML v1.0 (Apache 2.0 with extra conditions), read the model's LICENSE and NOTICE.
- Loading: quran-muaalem 0.4.5 (installed --no-deps) with transformers 4.57.6 and torch 2.15.
- The witness heads are read raw (per-frame softmax), never decoded against the reference text.

Scripts (paths are always arguments; keep the model, recordings and outputs outside the repo):
- `run_muaalem.py MODEL_DIR WAV OUT_JSON`: per-frame probabilities of all 11 heads.
- `engine_run.mts`: offline engine on main (env ORT_DIR, APP, ROWS, OUT); ORT must match ORT_VERSION in public/tajweed-worker.js.
- `window.py WITNESS_JSON T0_MS T1_MS`: head summary over a time window.
- `peek.py WITNESS_JSON ENGINE_JSON NAME T0_MS T1_MS`: witness spikes next to engine letters.
- `compare.py ENGINE_JSON WITNESS_DIR OUT_JSON [ANSWER_KEY_JSON]`: sorts every engine site into the four boxes
  (ghunna and izhar from the phoneme head, qalqala from qalqla, raa and lam from tafkheem_or_taqeeq).
- `tables.py CMP_JSON LISTEN_MD`: per-rule table (stdout) and the boxes 3 and 4 listening list.
- `subsets.py CMP_JSON`: agreement on the first 15 recordings, the held-out 10 and the strict 5.

Outputs of the runs (no recordings, no model files): docs/validation/muaalem-oracle/.

Report: docs/MUAALEM-ORACLE.md. Listening list: docs/validation/muaalem-oracle-listen.md.

## AI notice (QML v1.0, section 2.1)

These scripts run an AI model. Its outputs are machine estimates of recitation, can be wrong,
and are no substitute for a qualified Quran teacher.

هذه الأدوات تشغّل نموذجَ ذكاءٍ اصطناعيّ. مخرجاته تقديراتٌ آليّة للتلاوة قد تخطئ، ولا تُغني عن معلّمٍ متقنٍ للقرآن.
