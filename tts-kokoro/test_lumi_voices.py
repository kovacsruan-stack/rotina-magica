import os
import sys
import time
import numpy as np
import soundfile as sf
import torch
from kokoro import KPipeline

SAMPLE_DIR = os.path.join(os.path.dirname(__file__), "samples")
os.makedirs(SAMPLE_DIR, exist_ok=True)

TEST_PHRASES = [
    ("lara_missao", "Oi, Lara! Vamos cumprir uma missão mágica hoje?"),
    ("estrelas", "Muito bem! Você ganhou mais estrelas!"),
    ("escovar_dentes", "Vamos escovar os dentes e deixar esse sorriso brilhando!")
]

def load_blended_pack(pipeline: KPipeline, voice_names: list[str], weights: list[float] = None) -> torch.Tensor:
    packs = []
    for name in voice_names:
        try:
            pack = pipeline.load_single_voice(name)
        except Exception:
            pack = pipeline.load_voice(name)
        packs.append(pack.to(pipeline.model.device))
    
    if len(packs) == 1:
        return packs[0]
    
    if weights is None or len(weights) != len(packs):
        w = [1.0 / len(packs)] * len(packs)
    else:
        total = sum(weights)
        w = [float(x) / total for x in weights]
    
    blended = sum(weight * p for weight, p in zip(w, packs))
    return blended

@torch.inference_mode()
def synthesize_custom(
    pipeline: KPipeline,
    text: str,
    pack: torch.Tensor,
    speed: float = 1.0,
    f0_scale: float = 1.0
) -> np.ndarray:
    g2p_res = pipeline.g2p(text)
    phonemes = g2p_res[0] if isinstance(g2p_res, tuple) else g2p_res
    if len(phonemes) > 500:
        phonemes = phonemes[:500]

    model = pipeline.model
    ref_s = pack[len(phonemes) - 1].to(model.device)

    if abs(f0_scale - 1.0) < 1e-3:
        out = model(phonemes, ref_s, speed, return_output=True)
        arr = out.audio.detach().cpu().numpy() if hasattr(out.audio, "detach") else np.asarray(out.audio, dtype=np.float32)
        return arr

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

    # Scale F0 fundamental pitch curve natively in generator
    F0_scaled = F0_pred * f0_scale

    t_en = model.text_encoder(input_ids, input_lengths, text_mask)
    asr = t_en @ pred_aln_trg
    audio = model.decoder(asr, F0_scaled, N_pred, ref_s[:, :128]).squeeze().detach().cpu()
    return audio.numpy() if hasattr(audio, "numpy") else np.asarray(audio, dtype=np.float32)

def main():
    print("--- INICIANDO TESTE E COMPARACAO DE VOZES DA LUMI ---", flush=True)
    p = KPipeline(lang_code="p")

    configs = [
        ("01_baseline_dora", ["pf_dora"], [1.0], 1.0, 1.0, "Voz Atual (pf_dora 100%, speed 1.0, f0 1.0 - Adulto/Grave)"),
        ("02_blend_bella_std", ["pf_dora", "af_bella"], [0.35, 0.65], 1.06, 1.0, "Blend Dora 35% + Bella 65% (Sem F0 mod, speed 1.06)"),
        ("03_blend_bella_f0_112", ["pf_dora", "af_bella"], [0.35, 0.65], 1.06, 1.12, "Blend Dora 35% + Bella 65% (F0 +12%, speed 1.06)"),
        ("04_blend_xiaobei_std", ["pf_dora", "zf_xiaobei"], [0.40, 0.60], 1.06, 1.0, "Blend Dora 40% + Xiaobei 60% (Infantil, speed 1.06)"),
        ("05_blend_xiaobei_f0_110", ["pf_dora", "zf_xiaobei"], [0.40, 0.60], 1.06, 1.10, "Blend Dora 40% + Xiaobei 60% (Infantil Doce, F0 +10%)"),
        ("06_blend_sky_std", ["pf_dora", "af_sky"], [0.35, 0.65], 1.06, 1.0, "Blend Dora 35% + Sky 65% (Suave/Acolhedora)"),
        ("07_lumi_trio_magic", ["pf_dora", "af_bella", "zf_xiaobei"], [0.30, 0.40, 0.30], 1.06, 1.12, "Trio Mágico: Dora 30% + Bella 40% + Xiaobei 30% (F0 +12%)")
    ]

    for cfg_id, voices, weights, speed, f0, desc in configs:
        print(f"\n>> Processando {cfg_id}: {desc}...", flush=True)
        try:
            pack = load_blended_pack(p, voices, weights)
            for phrase_id, phrase_text in TEST_PHRASES:
                t0 = time.perf_counter()
                audio = synthesize_custom(p, phrase_text, pack, speed=speed, f0_scale=f0)
                dur = len(audio) / 24000.0
                elapsed = time.perf_counter() - t0
                filename = f"{cfg_id}_{phrase_id}.wav"
                out_path = os.path.join(SAMPLE_DIR, filename)
                sf.write(out_path, audio, 24000, format="WAV", subtype="PCM_16")
                print(f"   [OK] {filename} (dur: {dur:.2f}s, inferencia: {elapsed:.2f}s)", flush=True)
        except Exception as e:
            print(f"   [ERRO] Falha na configuracao {cfg_id}: {e}", flush=True)

    print("\n--- TESTE CONCLUÍDO COM SUCESSO ---", flush=True)

if __name__ == "__main__":
    main()
