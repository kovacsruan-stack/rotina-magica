"""Local Kokoro TTS neural synthesis service for Rotina Mágica.

Lumi Voice Profile:
- Portuguese (pt-BR): Brighter cartoon-like character blend
  (20% pf_dora [Brazilian Portuguese articulation] + 50% af_bella [bright feminine tone] + 30% zf_xiaobei [playful character color], F0 +20%, speed 1.04)
- English (en-US): Bright, playful character blend
  (60% af_bella + 40% zf_xiaobei, F0 +18%, speed 1.04)
Audio output: 24kHz PCM_16 WAV
"""
from functools import lru_cache
from io import BytesIO
import logging
import re
from threading import Lock
import time
from typing import Literal

import numpy as np
import soundfile as sf
import torch
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from kokoro import KPipeline

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("kokoro-service")

app = FastAPI(title="Rotina Mágica - Kokoro TTS", docs_url=None, redoc_url=None)
pipeline_lock = Lock()

class SpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    lang: Literal["pt-BR", "en-US"]

@lru_cache(maxsize=2)
def get_pipeline(lang_code: str) -> KPipeline:
    logger.info("Initializing Kokoro KPipeline for lang_code: %s", lang_code)
    return KPipeline(lang_code=lang_code)

# Cache em memória para vetores de estilo (voice packs) combinados da Lumi
cached_voice_packs: dict[str, torch.Tensor] = {}

def get_lumi_voice_pack(pipeline: KPipeline, lang: str) -> torch.Tensor:
    """Retorna o tensor de estilo residente em memória para a voz doce e infantil da Lumi."""
    if lang in cached_voice_packs:
        return cached_voice_packs[lang]

    logger.info("Construindo e cacheando o pacote de estilo Lumi para lang=%s...", lang)
    if lang == "pt-BR":
        # 30% Dora (português nativo) + 40% Bella (doçura e clareza melódica) + 30% Xiaobei (timbre jovem e infantil)
        voice_weights = [("pf_dora", 0.20), ("af_bella", 0.50), ("zf_xiaobei", 0.30)]
    else:
        # 60% Bella + 40% Xiaobei
        voice_weights = [("af_bella", 0.60), ("zf_xiaobei", 0.40)]

    packs = []
    weights = []
    for voice_name, weight in voice_weights:
        try:
            p = pipeline.load_single_voice(voice_name)
        except Exception:
            p = pipeline.load_voice(voice_name)
        packs.append(p.to(pipeline.model.device))
        weights.append(weight)

    total_w = sum(weights)
    norm_w = [w / total_w for w in weights]
    blended = sum(w * p for w, p in zip(norm_w, packs))
    cached_voice_packs[lang] = blended
    return blended

# Cache em memória para áudios recentemente sintetizados (máximo 150 itens)
audio_cache: dict[tuple[str, str, str], tuple[bytes, float]] = {}
AUDIO_CACHE_MAX_SIZE = 150

def smart_sentence_chunks(text: str, max_chars: int = 280) -> list[str]:
    """Agrupa sentenças em blocos naturais de até max_chars para respeitar a cadência e expressividade."""
    clean = text.strip()
    if len(clean) <= max_chars:
        return [clean]
    
    parts = re.split(r'(?<=[.?!;\n])\s+', clean)
    chunks = []
    current = ""
    for p in parts:
        s = p.strip()
        if not s:
            continue
        if len(current) + len(s) + 1 <= max_chars:
            current = f"{current} {s}".strip() if current else s
        else:
            if current:
                chunks.append(current)
            current = s
    if current:
        chunks.append(current)
    return chunks or [clean]

@torch.inference_mode()
def synthesize_lumi_chunk(
    pipeline: KPipeline,
    chunk: str,
    pack: torch.Tensor,
    speed: float = 1.06,
    f0_scale: float = 1.12
) -> np.ndarray:
    """Sintetiza um bloco de texto com a escala F0 nativa no preditor, elevando o timbre de forma suave e doce."""
    g2p_res = pipeline.g2p(chunk)
    phonemes = g2p_res[0] if isinstance(g2p_res, tuple) else g2p_res
    if not phonemes or not isinstance(phonemes, str):
        return np.array([], dtype=np.float32)
    if len(phonemes) > 500:
        phonemes = phonemes[:500]

    model = pipeline.model
    ref_s = pack[len(phonemes) - 1].to(model.device)

    # Se F0 for 1.0, chamada direta ao modelo
    if abs(f0_scale - 1.0) < 1e-3:
        out = model(phonemes, ref_s, speed, return_output=True)
        if out is not None and out.audio is not None:
            return out.audio.detach().cpu().numpy()
        return np.array([], dtype=np.float32)

    # Predição nativa com elevação controlada da curva de F0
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

    # Elevação de F0 (+12%) diretamente no vocoder neural
    F0_scaled = F0_pred * f0_scale

    t_en = model.text_encoder(input_ids, input_lengths, text_mask)
    asr = t_en @ pred_aln_trg
    audio = model.decoder(asr, F0_scaled, N_pred, ref_s[:, :128]).squeeze().detach().cpu()
    return audio.numpy() if hasattr(audio, "numpy") else np.asarray(audio, dtype=np.float32)

def synthesize_lumi(pipeline: KPipeline, text: str, lang: str) -> np.ndarray:
    """Orquestra a síntese da raposinha Lumi com a voz refinada, doce e feminina."""
    pack = get_lumi_voice_pack(pipeline, lang)
    chunks = smart_sentence_chunks(text, max_chars=280)
    audio_chunks = []

    for chunk in chunks:
        if not chunk.strip():
            continue
        arr = synthesize_lumi_chunk(
            pipeline, chunk, pack,
            speed=1.04 if lang == "pt-BR" else 1.04,
            f0_scale=1.20 if lang == "pt-BR" else 1.18
        )
        if len(arr):
            audio_chunks.append(arr)
            # Pausa natural suave de 80ms entre orações longas
            silence = np.zeros(int(24000 * 0.08), dtype=np.float32)
            audio_chunks.append(silence)

    if not audio_chunks:
        raise RuntimeError("No audio chunks generated for Lumi speech")
    return np.concatenate(audio_chunks)

@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "engine": "kokoro",
        "version": "0.7.16",
        "languages": ["pt-BR", "en-US"],
        "voices": {
            "pt-BR": "lumi_cartoon_child (20% pf_dora + 50% af_bella + 30% zf_xiaobei, F0 +20%, speed 1.04)",
            "en-US": "lumi_cartoon_heroine (60% af_bella + 40% zf_xiaobei, F0 +18%, speed 1.04)"
        },
        "voice_profile": "LumiRaposinhaMagica_cartoon_v3",
        "f0_target_hz": 240,
        "cache_entries": len(audio_cache)
    }

@app.post("/synthesize")
def synthesize(payload: SpeechRequest) -> Response:
    start_time = time.perf_counter()
    clean_text = payload.text.strip()
    lang = payload.lang
    voice_key = "lumi_cartoon_v3"
    cache_key = (lang, voice_key, clean_text)

    # 1. Verifica cache em memória
    if cache_key in audio_cache:
        cached_wav, duration_sec = audio_cache[cache_key]
        elapsed_sec = time.perf_counter() - start_time
        logger.info(
            "Cache HIT [%s] voice=%s chars=%d audio_duration=%.2fs latency=%.4fs",
            lang, voice_key, len(clean_text), duration_sec, elapsed_sec
        )
        return Response(
            content=cached_wav,
            media_type="audio/wav",
            headers={
                "Cache-Control": "no-store",
                "X-Audio-Duration": f"{duration_sec:.2f}",
                "X-TTS-Engine": "kokoro-0.7.16-lumi-v2",
                "X-Audio-Cache": "HIT"
            }
        )

    try:
        with pipeline_lock:
            lang_code = "p" if lang == "pt-BR" else "a"
            pipeline = get_pipeline(lang_code)

            audio_data = synthesize_lumi(pipeline, clean_text, lang)

            output = BytesIO()
            sf.write(output, audio_data, 24000, format="WAV", subtype="PCM_16")
            wav_bytes = output.getvalue()

            duration_sec = len(audio_data) / 24000.0
            elapsed_sec = time.perf_counter() - start_time
            logger.info(
                "Synthesized [%s] voice=%s chars=%d audio_duration=%.2fs latency=%.2fs",
                lang, voice_key, len(clean_text), duration_sec, elapsed_sec
            )

            # Salva no cache com rotação simples
            if len(audio_cache) >= AUDIO_CACHE_MAX_SIZE:
                oldest_key = next(iter(audio_cache))
                audio_cache.pop(oldest_key, None)
            audio_cache[cache_key] = (wav_bytes, duration_sec)

            return Response(
                content=wav_bytes,
                media_type="audio/wav",
                headers={
                    "Cache-Control": "no-store",
                    "X-Audio-Duration": f"{duration_sec:.2f}",
                    "X-TTS-Engine": "kokoro-0.7.16-lumi-v2",
                    "X-Audio-Cache": "MISS"
                }
            )
    except Exception as exc:
        logger.error("Synthesis failed for lang %s: %s", lang, exc)
        raise HTTPException(status_code=503, detail="Neural speech synthesis failed") from exc
