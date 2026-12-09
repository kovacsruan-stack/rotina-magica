import os
import glob
import numpy as np
import soundfile as sf

SAMPLE_DIR = os.path.join(os.path.dirname(__file__), "samples")

def estimate_pitch_and_brightness(audio: np.ndarray, sr: int = 24000):
    if len(audio.shape) > 1:
        audio = audio[:, 0]
    
    # 1. Spectral centroid (timbre brightness)
    magnitude = np.abs(np.fft.rfft(audio))
    freqs = np.fft.rfftfreq(len(audio), 1.0 / sr)
    centroid = np.sum(freqs * magnitude) / (np.sum(magnitude) + 1e-12)

    # 2. Estimate F0 (Fundamental frequency in Hz) via autocorrelation on voiced window
    # Focus on speech range 100 - 450 Hz
    min_lag = int(sr / 450)
    max_lag = int(sr / 100)
    
    frame_len = int(sr * 0.05)
    f0_estimates = []
    for i in range(0, len(audio) - frame_len, frame_len // 2):
        frame = audio[i:i + frame_len]
        energy = np.mean(frame ** 2)
        if energy < 1e-4:
            continue
        corr = np.correlate(frame, frame, mode='full')
        corr = corr[len(frame) - 1:]
        if max_lag < len(corr):
            peak_lag = min_lag + np.argmax(corr[min_lag:max_lag])
            if corr[peak_lag] > 0.4 * corr[0]:
                f0_estimates.append(sr / peak_lag)

    f0_median = float(np.median(f0_estimates)) if f0_estimates else 0.0
    return f0_median, centroid

def main():
    configs = [
        "01_baseline_dora",
        "02_blend_bella_std",
        "03_blend_bella_f0_112",
        "04_blend_xiaobei_std",
        "05_blend_xiaobei_f0_110",
        "06_blend_sky_std",
        "07_lumi_trio_magic"
    ]

    print("=" * 75)
    print(f"{'Configuração':<26} | {'F0 Médio (Hz)':<14} | {'Brilho Espectral':<16} | {'Avaliação Timbral'}")
    print("=" * 75)

    for cfg in configs:
        f0_list = []
        cent_list = []
        files = glob.glob(os.path.join(SAMPLE_DIR, f"{cfg}_*.wav"))
        for f in sorted(files):
            data, sr = sf.read(f)
            f0, cent = estimate_pitch_and_brightness(data, sr)
            if f0 > 0:
                f0_list.append(f0)
            cent_list.append(cent)
        
        avg_f0 = np.mean(f0_list) if f0_list else 0.0
        avg_cent = np.mean(cent_list) if cent_list else 0.0

        if cfg == "01_baseline_dora":
            tag = "Grave / Adulto (Voz antiga)"
        elif "bella" in cfg:
            tag = "Feminina Doce e Clara"
        elif "xiaobei" in cfg:
            tag = "Infantilizada / Fofa"
        elif "sky" in cfg:
            tag = "Suave / Delicada"
        elif "trio" in cfg:
            tag = "Doce + Infantilizada (Equilibrada)"
        else:
            tag = ""

        print(f"{cfg:<26} | {avg_f0:>10.1f} Hz | {avg_cent:>12.1f} Hz | {tag}")
    print("=" * 75)

if __name__ == "__main__":
    main()
