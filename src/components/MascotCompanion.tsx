import React from 'react';

export type MascotMood = 'happy' | 'encourage' | 'celebrate';

export function MascotCompanion({
  mood = 'happy',
  className = ''
}: {
  mood?: MascotMood;
  className?: string;
}) {
  const label = mood === 'celebrate'
    ? 'Lumi, a raposinha comemorando'
    : mood === 'encourage'
    ? 'Lumi, a raposinha incentivando'
    : 'Lumi, a raposinha amiga';

  return (
    <svg
      viewBox="0 0 128 144"
      role="img"
      aria-label={label}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="lumi-fur" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
        <linearGradient id="lumi-shirt" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
      </defs>

      <ellipse cx="64" cy="135" rx="34" ry="5" fill="#F59E0B" opacity=".16" />

      {/* Little sparkles give the guide a recognizable magical identity. */}
      <path d="M17 34 L20 25 L23 34 L32 37 L23 40 L20 49 L17 40 L8 37 Z" fill="#FBBF24" />
      <path d="M101 19 L103 13 L105 19 L111 21 L105 23 L103 29 L101 23 L95 21 Z" fill="#F59E0B" />
      <circle cx="108" cy="53" r="3" fill="#FCD34D" />

      {/* Tail behind the body. */}
      <path d="M89 95 C112 91 120 108 107 117 C100 122 91 117 95 111 C98 106 105 110 105 112 C112 103 100 98 88 106 Z" fill="#EA580C" />
      <path d="M99 108 C103 106 107 110 105 113 C103 116 100 114 99 112 Z" fill="#FFF7ED" />

      {/* Body and paws. */}
      <path d="M43 91 C44 78 53 71 64 71 C78 71 87 82 88 96 L91 121 C91 126 86 129 81 126 L76 121 L51 121 L47 127 C42 130 37 126 38 121 Z" fill="url(#lumi-fur)" />
      <path d="M51 92 C54 83 60 80 65 80 C72 80 78 85 80 94 L77 116 L52 116 Z" fill="#FFF7ED" />
      <path d="M44 104 C36 106 34 113 38 118 C42 121 47 118 49 114" fill="#FDBA74" />
      <path d="M84 104 C92 106 94 113 90 118 C86 121 81 118 79 114" fill="#FDBA74" />

      {/* Scarf with a star badge. */}
      <path d="M45 77 C54 84 76 84 84 77 L80 88 C71 94 56 94 48 88 Z" fill="url(#lumi-shirt)" />
      <path d="M69 88 L77 90 L75 101 L67 96 Z" fill="#F59E0B" />
      <path d="M64 82 L66 86 L70 86 L67 89 L68 93 L64 91 L60 93 L61 89 L58 86 L62 86 Z" fill="#92400E" />

      {/* Oversized ears. */}
      <path d="M31 42 L26 9 Q25 4 30 8 L51 31 Z" fill="#EA580C" stroke="#C2410C" strokeWidth="2" strokeLinejoin="round" />
      <path d="M38 30 L33 15 L45 29 Z" fill="#FDBA74" />
      <path d="M77 31 L98 8 Q103 4 102 10 L97 43 Z" fill="#EA580C" stroke="#C2410C" strokeWidth="2" strokeLinejoin="round" />
      <path d="M83 30 L96 15 L92 35 Z" fill="#FDBA74" />

      {/* Face: expression changes with the child's daily progress. */}
      <path d="M27 44 C29 26 44 23 64 24 C84 23 99 31 101 49 C104 70 85 83 64 83 C43 83 24 68 27 44 Z" fill="url(#lumi-fur)" stroke="#C2410C" strokeWidth="2" />

      {mood === 'celebrate' ? (
        <>
          <path d="M42 49 Q47 42 53 49" stroke="#7C2D12" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <path d="M75 49 Q81 42 86 49" stroke="#7C2D12" strokeWidth="3.2" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="48" cy="48" rx="5.5" ry="7" fill="#7C2D12" />
          <ellipse cx="79" cy="48" rx="5.5" ry="7" fill="#7C2D12" />
          <circle cx="49.5" cy="45.5" r="1.8" fill="#FFFFFF" />
          <circle cx="80.5" cy="45.5" r="1.8" fill="#FFFFFF" />
        </>
      )}

      <ellipse cx="38" cy="58" rx="6" ry="3.5" fill="#FB7185" opacity=".66" />
      <ellipse cx="89" cy="58" rx="6" ry="3.5" fill="#FB7185" opacity=".66" />

      <path d="M44 57 C49 52 58 53 64 59 C70 53 80 52 85 57 C82 69 73 75 64 75 C55 75 47 69 44 57 Z" fill="#FFF7ED" />
      {mood === 'encourage' ? (
        <path d="M54 64 Q64 71 74 64" stroke="#7C2D12" strokeWidth="3" fill="none" strokeLinecap="round" />
      ) : (
        <path d="M53 62 Q64 75 75 62" stroke="#7C2D12" strokeWidth="3" fill="none" strokeLinecap="round" />
      )}
      <path d="M60 57 L68 57 L64 62 Z" fill="#7C2D12" />

      {mood === 'celebrate' && (
        <>
          <path d="M16 65 L19 59 L22 65 L28 68 L22 71 L19 77 L16 71 L10 68 Z" fill="#FBBF24" />
          <path d="M103 78 L106 72 L109 78 L115 81 L109 84 L106 90 L103 84 L97 81 Z" fill="#FBBF24" />
          <circle cx="31" cy="16" r="3" fill="#F472B6" />
          <circle cx="93" cy="12" r="3" fill="#38BDF8" />
        </>
      )}
    </svg>
  );
}
