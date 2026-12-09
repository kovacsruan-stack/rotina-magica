import React, { useEffect, useState } from 'react';
import { Volume2, Sparkles, AlertCircle, Info } from 'lucide-react';
import { speechManager, SpeechDiagnosticInfo } from '../utils/speech.ts';

interface AudioDiagnosticBadgeProps {
  className?: string;
  alwaysVisible?: boolean;
}

export const AudioDiagnosticBadge: React.FC<AudioDiagnosticBadgeProps> = ({
  className = '',
  alwaysVisible = false
}) => {
  const [diag, setDiag] = useState<SpeechDiagnosticInfo>(speechManager.getDiagnosticInfo());
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let hideTimer: NodeJS.Timeout;

    const unsubscribe = speechManager.onDiagnosticChange((info) => {
      setDiag(info);
      if (info.state !== 'idle') {
        setVisible(true);
      } else {
        // Permanece visível por 4 segundos após o término para leitura do diagnóstico
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          setVisible(false);
        }, 4000);
      }
    });

    return () => {
      unsubscribe();
      clearTimeout(hideTimer);
    };
  }, []);

  if (!alwaysVisible && !visible && diag.state === 'idle') {
    return null;
  }

  if (diag.engine === 'kokoro') {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-sm animate-in fade-in duration-200 select-none ${className}`}
        title={`Voz neural Kokoro ativa (pf_dora/af_heart)${diag.audioSizeBytes ? ` • ${(diag.audioSizeBytes / 1024).toFixed(0)} KB` : ''}${diag.latencyMs ? ` • ${diag.latencyMs}ms` : ''}`}
      >
        <Sparkles className="w-3.5 h-3.5 text-emerald-600 animate-pulse shrink-0" />
        <span>Kokoro TTS — voz neural</span>
        {diag.audioSizeBytes && (
          <span className="text-[10px] font-normal text-emerald-600 border-l border-emerald-200 pl-1.5 ml-0.5">
            {(diag.audioSizeBytes / 1024).toFixed(0)} KB
          </span>
        )}
      </div>
    );
  }

  if (diag.engine === 'native') {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-300 shadow-sm animate-in fade-in duration-200 select-none ${className}`}
        title={diag.fallbackReason ? `Fallback: ${diag.fallbackReason}` : 'Web Speech API nativa em uso'}
      >
        <Volume2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>Web Speech API — voz alternativa</span>
      </div>
    );
  }

  if (diag.engine === 'error') {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-300 shadow-sm animate-in fade-in duration-200 select-none ${className}`}
        title={diag.fallbackReason || 'Falha na reprodução'}
      >
        <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
        <span>Erro de áudio — consultar diagnóstico</span>
      </div>
    );
  }

  if (alwaysVisible) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200 select-none ${className}`}
      >
        <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span>Áudio da Lumi pronto</span>
      </div>
    );
  }

  return null;
};
