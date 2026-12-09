import os
import time
from typing import Optional
import numpy as np
import soundfile as sf
import torch
from kokoro import KPipeline

SAMPLE_DIR = os.path.join(os.path.dirname(__file__), "samples")
os.makedirs(SAMPLE_DIR, exist_ok=True)

PHRASES = [
    ("frase1", "Oi, amiguinho! Vamos começar nossa rotina?"),
    ("frase2", "Muito bem! Você conseguiu completar sua missão!"),
    ("frase3", "Está quase na hora de dormir. Vamos nos preparar?"),
    ("frase4", "Uau! Você ganhou mais estrelinhas!")
]

def synthesize_with_params(
    pipeline: KPipeline,
    text: str,
    voice_spec: str,
    speed: float = 1.0,
    f0_scale: float = 1.0,
    blend_weights: Optional[list[float]] = None
) -> np.ndarray:
    """
    Sintetiza texto em português utilizando KPipeline(lang_code='p')
    com suporte a vozes simples, blends ponderados e escala sutil de F0.
    """
    voices = [v.strip() for v in voice_spec.split(",")]
    loaded_packs = [pipeline.load_single_voice(v).to(pipeline.model.device) for v in voices]

    if len(loaded_packs) == 1:
        pack = loaded_packs[0]
    elif blend_weights and len(blend_weights) == len(loaded_packs):
        pack = sum(float(w) * p for w, p in zip(blend_weights, loaded_packs))
    else:
        pack = torch.mean(torch.stack(loaded_packs), dim=0)

    g2p_res = pipeline.g2p(text)
    phonemes = g2p_res[0] if isinstance(g2p_res, tuple) else g2p_res
    if len(phonemes) > 500:
        phonemes = phonemes[:500]

    model = pipeline.model
    # Executa a geração com controle opcional de f0_scale no forward do KModel
    ref_s = pack[len(phonemes) - 1].to(model.device)

    # Passagem do modelo com escalonamento de F0 quando solicitado
    if abs(f0_scale - 1.0) < 1e-3:
        out = model(phonemes, ref_s, speed, return_output=True)
        arr = out.audio.numpy() if hasattr(out.audio, "numpy") else np.asarray(out.audio, dtype=np.float32)
        return arr

    # Custom forward com f0_scale
    input_ids = list(filter(lambda i: i is not None, map(lambda p: model.vocab.get(p), phonemes)))
    input_ids = torch.LongTensor([[0, *input_ids, 0]]).to(model.device)
    input_lengths = torch.LongTensor([input_ids.shape[-1]]).to(model.device)
    text_mask = torch.arange(input_lengths.max()).unsqueeze(0).expand(input_lengths.shape[0], -1).type_as(input_lengths)
    text_mask = torch.gt(text_mask + 1, input_lengths.unsqueeze(1)).to(model.device)

    bert_dur = model.bert(input_ids, attention_mask=(~text_mask).int())
    d_en = model.bert_encoder(bert_dur).transpose(-1, -2)
    s = ref_s[:, 128:]
    d = model.predictor.text_encoder(d_en, s, input_lengths, text_mask)
    x, _ = model.predictor.lstm(d)
    duration = model.predictor.duration_proj(x)
    duration = torch.sigmoid(duration).sum(axis=-1) / speed
    pred_dur = torch.round(duration).clamp(min=1).long().squeeze()

    indices = torch.repeat_interleave(torch.arange(input_ids.shape[1], device=model.device), pred_dur)
    pred_aln_trg = torch.zeros((input_ids.shape[1], indices.shape[0]), device=model.device)
    pred_aln_trg[indices, torch.arange(indices.shape[0])] = 1
    pred_aln_trg = pred_aln_trg.unsqueeze(0).to(model.device)

    en = d.transpose(-1, -2) @ pred_aln_trg
    F0_pred, N_pred = model.predictor.F0Ntrain(en, s)

    # Escala sutil da curva de F0 (altura fundamental)
    F0_scaled = F0_pred * f0_scale

    t_en = model.text_encoder(input_ids, input_lengths, text_mask)
    asr = t_en @ pred_aln_trg
    audio = model.decoder(asr, F0_scaled, N_pred, ref_s[:, :128]).squeeze().cpu()
    return audio.numpy() if hasattr(audio, "numpy") else np.asarray(audio, dtype=np.float32)

def main():
    print("Inicializando pipeline de língua portuguesa (lang_code='p')...")
    p = KPipeline(lang_code="p")

    configs = [
        # (id_config, nome, voice_spec, speed, f0_scale, blend_weights)
        ("A_baseline", "Config A: Baseline (pf_dora, speed=1.0)", "pf_dora", 1.0, 1.0, None),
        ("B_dora_faster", "Config B: pf_dora com speed=1.08", "pf_dora", 1.08, 1.0, None),
        ("C_blend_bella", "Config C: Blend 60% pf_dora + 40% af_bella", "pf_dora,af_bella", 1.04, 1.0, [0.60, 0.40]),
        ("D_blend_xiaobei", "Config D: Blend 65% pf_dora + 35% zf_xiaobei", "pf_dora,zf_xiaobei", 1.04, 1.0, [0.65, 0.35]),
        ("E_blend_sky", "Config E: Blend 60% pf_dora + 40% af_sky", "pf_dora,af_sky", 1.04, 1.0, [0.60, 0.40]),
        ("F_dora_f0", "Config F: pf_dora com F0 +14%", "pf_dora", 1.04, 1.14, None),
        ("G_optimal_lumi", "Config G: Lumi Infantil (pf_dora 50% + af_bella 50%, F0 +10%, speed=1.05)", "pf_dora,af_bella", 1.05, 1.10, [0.50, 0.50])
    ]

    print(f"\n--- Gerando amostras comparativas ({len(configs)} configs x {len(PHRASES)} frases) ---")
    results = []

    for cfg_id, cfg_name, voice_spec, speed, f0_scale, weights in configs:
        print(f"\n>> Executando {cfg_name}...")
        cfg_durations = []
        cfg_latencies = []

        for p_id, p_text in PHRASES:
            t0 = time.perf_counter()
            audio_arr = synthesize_with_params(
                p, p_text, voice_spec, speed=speed, f0_scale=f0_scale, blend_weights=weights
            )
            lat = time.perf_counter() - t0
            duration = len(audio_arr) / 24000.0

            filename = f"{cfg_id}_{p_id}.wav"
            filepath = os.path.join(SAMPLE_DIR, filename)
            sf.write(filepath, audio_arr, 24000, format="WAV", subtype="PCM_16")

            cfg_durations.append(duration)
            cfg_latencies.append(lat)
            print(f"   [OK] {filename} ({duration:.2f}s, inferência {lat:.2f}s)")

        results.append({
            "id": cfg_id,
            "name": cfg_name,
            "avg_duration": np.mean(cfg_durations),
            "avg_latency": np.mean(cfg_latencies)
        })

    print("\n=== RESUMO DAS GERAÇÕES ===")
    for r in results:
        print(f"- {r['name']}: Duração média = {r['avg_duration']:.2f}s | Latência média = {r['avg_latency']:.2f}s")
    print(f"\nTodos os arquivos WAV foram salvos em: {SAMPLE_DIR}")

if __name__ == "__main__":
    main()
