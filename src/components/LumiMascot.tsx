import React from 'react';

export type LumiExpression =
  | 'happy'
  | 'encouraging'
  | 'celebrating'
  | 'all-done'
  | 'guiding'
  | 'idle';

export type LumiSize = 'sm' | 'md' | 'lg' | 'xl' | 'hero';

interface LumiMascotProps {
  expression?: LumiExpression;
  size?: LumiSize;
  speechBubble?: string;
  className?: string;
  onClick?: () => void;
  interactive?: boolean;
  lang?: 'pt-BR' | 'en-US';
}

export const LumiMascot: React.FC<LumiMascotProps> = ({
  expression = 'happy',
  size = 'md',
  speechBubble,
  className = '',
  onClick,
  interactive = false,
  lang = 'pt-BR'
}) => {
  const sizeMap: Record<LumiSize, { box: number; cls: string }> = {
    sm: { box: 36, cls: 'w-9 h-9' },
    md: { box: 56, cls: 'w-14 h-14' },
    lg: { box: 80, cls: 'w-20 h-20' },
    xl: { box: 110, cls: 'w-28 h-28' },
    hero: { box: 140, cls: 'w-36 h-36' }
  };

  const currentSize = sizeMap[size];

  return (
    <div className={`relative inline-flex items-center gap-3 select-none ${className}`}>
      {/* Speech bubble if provided */}
      {speechBubble && (
        <div
          role="status"
          className="relative max-w-xs rounded-2xl bg-white px-4 py-2.5 text-xs font-medium text-slate-800 shadow-md border border-amber-200 animate-in fade-in slide-in-from-bottom-2 duration-300"
        >
          <div className="text-[11px] font-bold text-amber-600 uppercase tracking-wider mb-0.5 flex items-center gap-1">
            <span>{lang === 'en-US' ? '✨ Lumi says:' : '✨ Lumi diz:'}</span>
          </div>
          <p className="leading-snug">{speechBubble}</p>
          {/* Arrow pointing to Lumi */}
          <div className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 bg-white border-l border-b border-amber-200 rotate-45" />
        </div>
      )}

      {/* Lumi Vector Mascot */}
      <div
        onClick={onClick}
        className={`relative ${currentSize.cls} shrink-0 transition-transform ${
          interactive ? 'cursor-pointer hover:scale-105 active:scale-95' : ''
        }`}
        style={{
          filter: expression === 'celebrating' || expression === 'all-done'
            ? 'drop-shadow(0 4px 12px rgba(245, 158, 11, 0.45))'
            : 'drop-shadow(0 2px 6px rgba(0, 0, 0, 0.08))'
        }}
      >
        <svg
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full overflow-visible"
        >
          {/* Background Magical Star Radiance for celebrations */}
          {(expression === 'celebrating' || expression === 'all-done') && (
            <g className="animate-spin-slow origin-center opacity-80">
              <path
                d="M50 8L53 22L67 22L56 31L60 45L50 36L40 45L44 31L33 22L47 22Z"
                fill="#FDE68A"
                opacity="0.7"
              />
              <circle cx="20" cy="25" r="2.5" fill="#F59E0B" />
              <circle cx="80" cy="25" r="2.5" fill="#F59E0B" />
              <circle cx="85" cy="65" r="2" fill="#FBBF24" />
              <circle cx="15" cy="65" r="2" fill="#FBBF24" />
            </g>
          )}

          {/* Ears */}
          <g>
            {/* Left Ear */}
            <path
              d="M26 42C21 28 22 14 36 18C44 21 44 32 42 42Z"
              fill="url(#foxEarGrad)"
            />
            {/* Left Ear Fluff */}
            <path
              d="M28 36C26 26 27 20 35 22C40 24 39 30 38 36Z"
              fill="#FEF3C7"
            />
            {/* Right Ear */}
            <path
              d="M74 42C79 28 78 14 64 18C56 21 56 32 58 42Z"
              fill="url(#foxEarGrad)"
            />
            {/* Right Ear Fluff */}
            <path
              d="M72 36C74 26 73 20 65 22C60 24 61 30 62 36Z"
              fill="#FEF3C7"
            />
          </g>

          {/* Magical Star Tiara / Halo on Head (all-done) */}
          {expression === 'all-done' && (
            <g transform="translate(50, 16) scale(0.9)">
              <polygon
                points="0,-10 3,-3 10,-3 4,2 6,9 0,5 -6,9 -4,2 -10,-3 -3,-3"
                fill="#F59E0B"
                stroke="#B45309"
                strokeWidth="0.8"
              />
              <circle cx="0" cy="-1" r="1.5" fill="#FEF3C7" />
            </g>
          )}

          {/* Fluffy Tail in background */}
          <path
            d="M70 65C84 62 92 72 88 84C82 92 68 88 64 80Z"
            fill="url(#foxBodyGrad)"
          />
          {/* White Tail Tip */}
          <path
            d="M84 74C88 78 88 83 85 86C81 89 74 88 72 84C77 82 81 78 84 74Z"
            fill="#FFFFFF"
          />

          {/* Fox Body */}
          <path
            d="M32 56C32 52 40 48 50 48C60 48 68 52 68 56C72 68 70 82 65 88C60 91 40 91 35 88C30 82 28 68 32 56Z"
            fill="url(#foxBodyGrad)"
          />

          {/* White Chest Fluff */}
          <path
            d="M42 54C45 62 44 74 50 78C56 74 55 62 58 54C54 52 46 52 42 54Z"
            fill="#FFFFFF"
          />

          {/* Fox Head Shape */}
          <path
            d="M20 44C20 34 32 28 50 28C68 28 80 34 80 44C82 56 74 68 50 72C26 68 18 56 20 44Z"
            fill="url(#foxHeadGrad)"
          />

          {/* White Cheeks Mask */}
          <path
            d="M23 48C28 44 38 46 44 54C47 58 50 64 50 64C50 64 53 58 56 54C62 46 72 44 77 48C80 56 72 68 50 71C28 68 20 56 23 48Z"
            fill="#FFFFFF"
          />

          {/* Magical Star Forehead Mark */}
          <g transform="translate(50, 36) scale(0.6)">
            <path
              d="M0 -6L1.5 -1.5L6 0L1.5 1.5L0 6L-1.5 1.5L-6 0L-1.5 -1.5Z"
              fill="#F59E0B"
            />
          </g>

          {/* EYES according to expression */}
          {expression === 'celebrating' || expression === 'all-done' ? (
            /* Joyful Closed Curved Eyes */
            <g stroke="#78350F" strokeWidth="2.5" strokeLinecap="round">
              <path d="M34 46Q39 40 44 46" fill="none" />
              <path d="M56 46Q61 40 66 46" fill="none" />
            </g>
          ) : expression === 'encouraging' ? (
            /* One Winking Eye, One Big Sparkling Eye */
            <g>
              {/* Left Wink */}
              <path
                d="M34 46Q39 42 44 46"
                stroke="#78350F"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
              {/* Right Open Eye */}
              <circle cx="61" cy="45" r="4.5" fill="#78350F" />
              <circle cx="62.5" cy="43.5" r="1.8" fill="#FFFFFF" />
              <circle cx="59.5" cy="46.5" r="0.9" fill="#FFFFFF" />
            </g>
          ) : expression === 'guiding' ? (
            /* Attentive Soft Eyes */
            <g>
              <ellipse cx="39" cy="45" rx="4" ry="4.5" fill="#78350F" />
              <circle cx="40.5" cy="43.5" r="1.6" fill="#FFFFFF" />
              <ellipse cx="61" cy="45" rx="4" ry="4.5" fill="#78350F" />
              <circle cx="62.5" cy="43.5" r="1.6" fill="#FFFFFF" />
            </g>
          ) : (
            /* Happy / Idle Standard Sparkling Eyes */
            <g>
              <ellipse cx="39" cy="45" rx="4.2" ry="4.8" fill="#78350F" />
              <circle cx="40.5" cy="43" r="1.8" fill="#FFFFFF" />
              <circle cx="37.5" cy="46.5" r="0.9" fill="#FFFFFF" />
              <ellipse cx="61" cy="45" rx="4.2" ry="4.8" fill="#78350F" />
              <circle cx="62.5" cy="43" r="1.8" fill="#FFFFFF" />
              <circle cx="59.5" cy="46.5" r="0.9" fill="#FFFFFF" />
            </g>
          )}

          {/* Cute Rosy Cheeks */}
          <ellipse cx="28" cy="52" rx="4" ry="2.2" fill="#FCA5A5" opacity="0.65" />
          <ellipse cx="72" cy="52" rx="4" ry="2.2" fill="#FCA5A5" opacity="0.65" />

          {/* Fox Snout & Smile */}
          <g>
            {/* Little rounded black nose */}
            <path
              d="M47 52C47 51 48.5 50 50 50C51.5 50 53 51 53 52C53 53.5 51 54.5 50 54.5C49 54.5 47 53.5 47 52Z"
              fill="#451A03"
            />
            {/* Smile Curve */}
            {expression === 'celebrating' || expression === 'all-done' ? (
              /* Big Open Happy Smile */
              <path
                d="M46 56Q50 63 54 56"
                stroke="#78350F"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="#EF4444"
              />
            ) : (
              /* Sweet Fox Smile */
              <path
                d="M47 56Q50 58.5 53 56"
                stroke="#78350F"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
            )}
          </g>

          {/* Star Necklace / Magic Pendant */}
          <g transform="translate(50, 68)">
            <circle cx="0" cy="0" r="3.2" fill="#F59E0B" stroke="#D97706" strokeWidth="0.8" />
            <polygon
              points="0,-2.2 0.7,-0.7 2.2,-0.7 1,0.3 1.4,1.8 0,0.9 -1.4,1.8 -1,0.3 -2.2,-0.7 -0.7,-0.7"
              fill="#FEF3C7"
            />
          </g>

          {/* Little Front Paws */}
          <ellipse cx="43" cy="84" rx="4.5" ry="3.5" fill="#F97316" />
          <ellipse cx="57" cy="84" rx="4.5" ry="3.5" fill="#F97316" />

          {/* Gradients */}
          <defs>
            <linearGradient id="foxHeadGrad" x1="50" y1="28" x2="50" y2="72" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FB923C" />
              <stop offset="1" stopColor="#EA580C" />
            </linearGradient>
            <linearGradient id="foxBodyGrad" x1="50" y1="48" x2="50" y2="88" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F97316" />
              <stop offset="1" stopColor="#C2410C" />
            </linearGradient>
            <linearGradient id="foxEarGrad" x1="50" y1="14" x2="50" y2="42" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FB923C" />
              <stop offset="1" stopColor="#EA580C" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    </div>
  );
};
