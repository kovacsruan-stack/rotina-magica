import React, { useState, useEffect } from 'react';
import { AudioDiagnosticBadge } from './AudioDiagnosticBadge.tsx';

export type LumiExpression =
  | 'happy'
  | 'surprised'
  | 'curious'
  | 'encouraging'
  | 'celebrating'
  | 'gentle-sad'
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
  const [isTapped, setIsTapped] = useState(false);
  const [isWaving, setIsWaving] = useState(false);

  useEffect(() => {
    // Friendly entrance paw-wave when character mounts
    setIsWaving(true);
    const timer = setTimeout(() => setIsWaving(false), 1900);
    return () => clearTimeout(timer);
  }, []);

  const sizeMap: Record<LumiSize, { box: number; cls: string }> = {
    sm: { box: 36, cls: 'w-9 h-9' },
    md: { box: 56, cls: 'w-14 h-14' },
    lg: { box: 80, cls: 'w-20 h-20' },
    xl: { box: 110, cls: 'w-28 h-28' },
    hero: {
      box: 340,
      cls: 'w-48 h-48 sm:w-56 sm:h-56 md:w-68 md:h-68 lg:w-[310px] lg:h-[310px] xl:w-[330px] xl:h-[330px]'
    }
  };

  const currentSize = sizeMap[size];

  const handleClick = () => {
    if (!interactive) return;
    setIsTapped(true);
    setTimeout(() => setIsTapped(false), 450);
    if (onClick) onClick();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!interactive) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  const isBlinkingAllowed =
    expression !== 'celebrating' &&
    expression !== 'all-done' &&
    expression !== 'encouraging';

  return (
    <div className={`relative inline-flex flex-wrap sm:flex-nowrap items-center justify-center gap-3 select-none ${className}`}>
      {/* Speech bubble if provided */}
      {speechBubble && (
        <div
          role="status"
          aria-live="polite"
          className="relative max-w-[260px] sm:max-w-xs rounded-2xl bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 shadow-md border border-amber-200 animate-in fade-in slide-in-from-bottom-2 duration-300 text-left pointer-events-auto"
        >
          <div className="text-[11px] font-bold text-amber-600 uppercase tracking-wider mb-0.5 flex items-center justify-between gap-1">
            <span>{lang === 'en-US' ? '✨ Lumi says:' : '✨ Lumi diz:'}</span>
            {import.meta.env.DEV && <AudioDiagnosticBadge />}
          </div>
          <p className="leading-snug break-words">{speechBubble}</p>
        </div>
      )}

      {/* Lumi 2D Vector Character */}
      <div
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        role={interactive ? 'button' : 'img'}
        tabIndex={interactive ? 0 : undefined}
        aria-label={
          lang === 'en-US'
            ? `Lumi the magical fox mascot (${expression})`
            : `Raposinha mágica Lumi (${expression})`
        }
        className={`relative ${currentSize.cls} shrink-0 lumi-float transition-all duration-200 ${
          isTapped ? 'scale-105 rotate-2' : ''
        } ${interactive ? 'cursor-pointer hover:scale-[1.03] active:scale-[0.97] rounded-3xl' : ''}`}
        style={{
          filter:
            expression === 'celebrating' || expression === 'all-done'
              ? 'drop-shadow(0 6px 14px rgba(245, 158, 11, 0.40))'
              : 'drop-shadow(0 4px 10px rgba(124, 45, 18, 0.12))'
        }}
      >
        <svg
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`w-full h-full overflow-visible ${expression === 'curious' ? 'lumi-curious-tilt' : ''}`}
        >
          {/* Background Magical Star Radiance for celebrations */}
          {(expression === 'celebrating' || expression === 'all-done') && (
            <g className="origin-center opacity-85">
              <path
                d="M50 4L53 19L68 19L56 28L61 43L50 34L39 43L44 28L32 19L47 19Z"
                fill="#FDE68A"
                opacity="0.75"
              />
              <circle cx="16" cy="22" r="3" fill="#F59E0B" />
              <circle cx="84" cy="22" r="3" fill="#F59E0B" />
              <circle cx="89" cy="62" r="2.5" fill="#FBBF24" />
              <circle cx="11" cy="62" r="2.5" fill="#FBBF24" />
            </g>
          )}

          {/* Sparkle burst on tap */}
          {isTapped && (
            <g className="animate-ping opacity-75">
              <polygon points="50,2 53,14 65,14 55,21 59,32 50,25 41,32 45,21 35,14 47,14" fill="#F59E0B" />
            </g>
          )}

          {/* Animated Fluffy Tail in background */}
          <g className="lumi-tail-animated">
            <path
              d="M68 64C83 60 94 70 91 83C86 92 70 89 64 80Z"
              fill="url(#foxBodyGrad)"
            />
            {/* Cloud-like Fluffy White Tail Tip */}
            <path
              d="M84 72C89 76 90 82 86 86C82 89 75 88 72 84C74 84 77 82 78 79C79 81 82 80 84 77C85 78 86 76 84 72Z"
              fill="#FFFFFF"
            />
          </g>

          {/* Ears with dark chocolate tips and soft creamy fluff */}
          <g>
            {/* Left Ear */}
            <path
              d={
                expression === 'gentle-sad'
                  ? 'M26 44C19 32 18 20 32 22C40 25 42 34 40 44Z'
                  : 'M26 42C20 28 20 14 36 17C44 20 44 32 42 42Z'
              }
              fill="url(#foxEarGrad)"
            />
            {/* Left Ear Dark Chocolate Tip */}
            <path
              d="M26 26C24 21 26 16 36 17C33 22 30 25 26 26Z"
              fill="#5C2607"
            />
            {/* Left Inner Ear Cream Fluff */}
            <path
              d={
                expression === 'gentle-sad'
                  ? 'M28 38C24 28 24 22 32 24C37 26 38 32 37 38Z'
                  : 'M28 36C25 26 26 20 34 21C39 23 38 29 37 36Z'
              }
              fill="#FFFBEB"
            />
            <path
              d="M29 33C27 27 28 23 33 24C35 26 35 30 34 33Z"
              fill="#FDE68A"
              opacity="0.6"
            />

            {/* Right Ear */}
            <path
              d={
                expression === 'gentle-sad'
                  ? 'M74 44C81 32 82 20 68 22C60 25 58 34 60 44Z'
                  : expression === 'curious'
                  ? 'M74 40C80 26 79 12 65 15C57 18 57 30 59 40Z'
                  : 'M74 42C80 28 80 14 64 17C56 20 56 32 58 42Z'
              }
              fill="url(#foxEarGrad)"
            />
            {/* Right Ear Dark Chocolate Tip */}
            <path
              d="M74 26C76 21 74 16 64 17C67 22 70 25 74 26Z"
              fill="#5C2607"
            />
            {/* Right Inner Ear Cream Fluff */}
            <path
              d={
                expression === 'gentle-sad'
                  ? 'M72 38C76 28 76 22 68 24C63 26 62 32 63 38Z'
                  : 'M72 36C75 26 74 20 66 21C61 23 62 29 63 36Z'
              }
              fill="#FFFBEB"
            />
            <path
              d="M71 33C73 27 72 23 67 24C65 26 65 30 66 33Z"
              fill="#FDE68A"
              opacity="0.6"
            />
          </g>

          {/* Magical Star Tiara / Halo on Head (all-done) */}
          {expression === 'all-done' && (
            <g transform="translate(50, 16) scale(0.95)">
              <polygon
                points="0,-11 3,-3 11,-3 4,2 7,10 0,5 -7,10 -4,2 -11,-3 -3,-3"
                fill="#F59E0B"
                stroke="#B45309"
                strokeWidth="0.8"
              />
              <circle cx="0" cy="-1" r="1.8" fill="#FEF3C7" />
            </g>
          )}

          {/* Fox Body */}
          <path
            d="M32 56C32 52 40 48 50 48C60 48 68 52 68 56C72 68 70 82 65 88C60 91 40 91 35 88C30 82 28 68 32 56Z"
            fill="url(#foxBodyGrad)"
          />

          {/* White Chest Fluff with Layered Tuft Details */}
          <path
            d="M40 56C43 64 42 74 50 79C58 74 57 64 60 56C55 54 45 54 40 56Z"
            fill="#FFFFFF"
          />
          <path
            d="M45 58C46 64 48 70 50 73C52 70 54 64 55 58C53 57 47 57 45 58Z"
            fill="#FFFBEB"
            opacity="0.8"
          />

          {/* Fox Head Shape with Cuddly Cheek Fur Tufts */}
          <path
            d="M22 42C17 46 14 51 18 55C15 57 14 62 20 65C28 70 38 72 50 72C62 72 72 70 80 65C86 62 85 57 82 55C86 51 83 46 78 42C74 34 64 28 50 28C36 28 26 34 22 42Z"
            fill="url(#foxHeadGrad)"
          />

          {/* White Cheeks Mask hugging cheek tufts */}
          <path
            d="M21 53C24 47 34 47 43 53C47 56 50 62 50 62C50 62 53 56 57 53C66 47 76 47 79 53C83 58 79 66 68 70C58 72 50 72 50 72C50 72 42 72 32 70C21 66 17 58 21 53Z"
            fill="#FFFFFF"
          />

          {/* Forehead Magical Star Talisman */}
          <g transform="translate(50, 35) scale(0.7)">
            <circle cx="0" cy="0" r="4.5" fill="#FEF3C7" opacity="0.45" />
            <path
              d="M0 -7L1.6 -1.8L7 0L1.6 1.8L0 7L-1.6 1.8L-7 0L-1.6 -1.8Z"
              fill="#F59E0B"
            />
            <circle cx="0" cy="0" r="1.2" fill="#FEF3C7" />
          </g>

          {/* EYES & BROWS according to distinct expressions */}
          {expression === 'celebrating' || expression === 'all-done' ? (
            /* Joyful laughing crescent eyes with eyelashes */
            <g stroke="#5C2607" strokeWidth="2.4" strokeLinecap="round">
              <path d="M33 46Q39 37 45 46" fill="none" />
              <path d="M34 42L32 40" />
              <path d="M55 46Q61 37 67 46" fill="none" />
              <path d="M66 42L68 40" />
            </g>
          ) : expression === 'encouraging' ? (
            /* Encouraging confident wink on left, wide starry eye on right */
            <g>
              {/* Left wink with cute curved lash */}
              <path
                d="M33 46Q39 40 45 46"
                stroke="#5C2607"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
              <path d="M44 44L46 42" stroke="#5C2607" strokeWidth="2" strokeLinecap="round" />
              {/* Right enthusiastic starry eye */}
              <path d="M56 36Q61 33 66 36" stroke="#5C2607" strokeWidth="1.6" strokeLinecap="round" fill="none" />
              <g className={isBlinkingAllowed ? 'lumi-blink-eyes' : ''}>
                <circle cx="61" cy="45" r="4.8" fill="#3B1705" />
                <circle cx="62.5" cy="43.2" r="1.8" fill="#FFFFFF" />
                <circle cx="59.5" cy="46.5" r="0.9" fill="#FFFFFF" />
              </g>
            </g>
          ) : expression === 'surprised' ? (
            /* Wide starry surprise */
            <g className={isBlinkingAllowed ? 'lumi-blink-eyes' : ''}>
              <path d="M35 36Q39 33 43 36" stroke="#5C2607" strokeWidth="1.6" strokeLinecap="round" fill="none" />
              <path d="M57 36Q61 33 65 36" stroke="#5C2607" strokeWidth="1.6" strokeLinecap="round" fill="none" />
              <circle cx="39" cy="45" r="5.2" fill="#3B1705" />
              <circle cx="40.5" cy="43" r="2" fill="#FFFFFF" />
              <circle cx="37.5" cy="46.5" r="1" fill="#FFFFFF" />
              <circle cx="61" cy="45" r="5.2" fill="#3B1705" />
              <circle cx="62.5" cy="43" r="2" fill="#FFFFFF" />
              <circle cx="59.5" cy="46.5" r="1" fill="#FFFFFF" />
            </g>
          ) : expression === 'curious' ? (
            /* Inquisitive raised eyebrow with questioning gaze */
            <g className={isBlinkingAllowed ? 'lumi-blink-eyes' : ''}>
              <path d="M34 35Q38 31 43 35" stroke="#5C2607" strokeWidth="1.8" strokeLinecap="round" fill="none" />
              <path d="M57 38Q61 36 65 39" stroke="#5C2607" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <ellipse cx="39" cy="45" rx="4.5" ry="4.9" fill="#3B1705" />
              <circle cx="40.5" cy="43" r="1.9" fill="#FFFFFF" />
              <ellipse cx="61" cy="45" rx="4.2" ry="4.6" fill="#3B1705" />
              <circle cx="62.5" cy="43.5" r="1.6" fill="#FFFFFF" />
            </g>
          ) : expression === 'guiding' ? (
            /* Attentive talking gaze */
            <g className={isBlinkingAllowed ? 'lumi-blink-eyes' : ''}>
              <path d="M35 37Q39 35 43 37" stroke="#5C2607" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <path d="M57 37Q61 35 65 37" stroke="#5C2607" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <ellipse cx="39" cy="45" rx="4.3" ry="4.8" fill="#3B1705" />
              <circle cx="40.5" cy="43" r="1.8" fill="#FFFFFF" />
              <circle cx="37.5" cy="46.5" r="0.9" fill="#FFFFFF" />
              <ellipse cx="61" cy="45" rx="4.3" ry="4.8" fill="#3B1705" />
              <circle cx="62.5" cy="43" r="1.8" fill="#FFFFFF" />
              <circle cx="59.5" cy="46.5" r="0.9" fill="#FFFFFF" />
            </g>
          ) : expression === 'gentle-sad' ? (
            /* Empathetic curved brows */
            <g className={isBlinkingAllowed ? 'lumi-blink-eyes' : ''}>
              <path d="M35 39Q39 42 43 39" stroke="#5C2607" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <path d="M57 39Q61 42 65 39" stroke="#5C2607" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <ellipse cx="39" cy="46" rx="4.1" ry="4.3" fill="#3B1705" />
              <circle cx="40.5" cy="44.5" r="1.6" fill="#FFFFFF" />
              <ellipse cx="61" cy="46" rx="4.1" ry="4.3" fill="#3B1705" />
              <circle cx="62.5" cy="44.5" r="1.6" fill="#FFFFFF" />
            </g>
          ) : (
            /* happy / idle resting gaze */
            <g className={isBlinkingAllowed ? 'lumi-blink-eyes' : ''}>
              <path d="M35 37Q39 35 43 37" stroke="#5C2607" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <path d="M57 37Q61 35 65 37" stroke="#5C2607" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <ellipse cx="39" cy="45" rx="4.3" ry="4.8" fill="#3B1705" />
              <circle cx="40.5" cy="43" r="1.8" fill="#FFFFFF" />
              <circle cx="37.5" cy="46.5" r="0.9" fill="#FFFFFF" />
              <ellipse cx="61" cy="45" rx="4.3" ry="4.8" fill="#3B1705" />
              <circle cx="62.5" cy="43" r="1.8" fill="#FFFFFF" />
              <circle cx="59.5" cy="46.5" r="0.9" fill="#FFFFFF" />
            </g>
          )}

          {/* Cute Rosy Cheeks */}
          <ellipse cx="27" cy="53" rx="4.5" ry="2.4" fill="#FDA4AF" opacity="0.65" />
          <ellipse cx="73" cy="53" rx="4.5" ry="2.4" fill="#FDA4AF" opacity="0.65" />

          {/* Fox Snout with subtle white highlight */}
          <path
            d="M47 51.5C47 50.5 48.5 49.5 50 49.5C51.5 49.5 53 50.5 53 51.5C53 53 51 54 50 54C49 54 47 53 47 51.5Z"
            fill="#3B1705"
          />
          <circle cx="50" cy="50.6" r="0.6" fill="#FFFFFF" opacity="0.75" />

          {/* Mouth according to expression */}
          {expression === 'celebrating' || expression === 'all-done' ? (
            /* Big open joyful smile with tongue */
            <path
              d="M45 56Q50 64 55 56"
              stroke="#5C2607"
              strokeWidth="1.8"
              strokeLinecap="round"
              fill="#EF4444"
            />
          ) : expression === 'happy' ? (
            /* Joyful open smile */
            <path
              d="M46 56Q50 62 54 56"
              stroke="#5C2607"
              strokeWidth="1.8"
              strokeLinecap="round"
              fill="#EF4444"
            />
          ) : expression === 'surprised' ? (
            <ellipse cx="50" cy="58" rx="2.5" ry="3.2" fill="#5C2607" />
          ) : expression === 'gentle-sad' ? (
            <path
              d="M47 59Q50 56.5 53 59"
              stroke="#5C2607"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
          ) : expression === 'guiding' ? (
            /* Talking mouth animated with speech cavity */
            <g className="lumi-talking-mouth">
              <path
                d="M46 56Q50 62 54 56"
                stroke="#5C2607"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="#EF4444"
              />
              <path d="M48 56.5Q50 57.5 52 56.5" stroke="#FFFFFF" strokeWidth="0.8" fill="none" />
            </g>
          ) : (
            /* Sweet gentle resting smile */
            <path
              d="M47 56Q50 58.5 53 56"
              stroke="#5C2607"
              strokeWidth="1.8"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {/* Star Necklace / Magic Pendant */}
          <g transform="translate(50, 68)">
            <path d="M-7 -3Q0 1 7 -3" stroke="#D97706" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            <circle cx="0" cy="0" r="3.4" fill="#F59E0B" stroke="#B45309" strokeWidth="0.8" />
            <polygon
              points="0,-2.3 0.7,-0.7 2.4,-0.7 1,0.4 1.5,2 0,1 -1.5,2 -1,0.4 -2.4,-0.7 -0.7,-0.7"
              fill="#FEF3C7"
            />
          </g>

          {/* Front Paws with light toe pads */}
          <g>
            <ellipse cx="43" cy="84" rx="4.5" ry="3.5" fill="#F97316" />
            <ellipse cx="43" cy="85" rx="3.2" ry="2" fill="#FED7AA" />
            <line x1="43" y1="83" x2="43" y2="86" stroke="#EA580C" strokeWidth="0.6" strokeLinecap="round" />
          </g>
          <g className={isWaving || isTapped || expression === 'encouraging' ? 'lumi-paw-wave' : ''}>
            <ellipse cx="57" cy="84" rx="4.5" ry="3.5" fill="#F97316" />
            <ellipse cx="57" cy="85" rx="3.2" ry="2" fill="#FED7AA" />
            <line x1="57" y1="83" x2="57" y2="86" stroke="#EA580C" strokeWidth="0.6" strokeLinecap="round" />
          </g>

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
