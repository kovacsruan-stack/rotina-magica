import React from 'react';
import { AvatarId } from '../domain/types';

export const AVATAR_OPTIONS: { id: AvatarId; label: string; description: string }[] = [
  { id: 'fox', label: 'Raposa Lumi', description: 'Curiosa e aventureira' },
  { id: 'owl', label: 'Coruja Sábia', description: 'Adora livros e estrelas' },
  { id: 'bear', label: 'Urso Biscoito', description: 'Carinhoso e organizado' },
  { id: 'bunny', label: 'Coelho Pipoca', description: 'Rápido e cheio de energia' },
  { id: 'lion', label: 'Leão Sol', description: 'Corajoso e sorridente' },
  { id: 'astro', label: 'Astronauta Estelar', description: 'Explorador de galáxias' }
];

export function MascotAvatar({
  avatarId,
  size = 'md',
  className = '',
  photoDataUrl
}: {
  avatarId: AvatarId;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  photoDataUrl?: string;
}) {
  const dimensions = {
    sm: 'w-9 h-9',
    md: 'w-12 h-12',
    lg: 'w-16 h-16',
    xl: 'w-20 h-20'
  }[size];

  const bgColors: Record<AvatarId, string> = {
    fox: 'bg-amber-100 border-amber-300',
    owl: 'bg-violet-100 border-violet-300',
    bear: 'bg-orange-100 border-orange-300',
    bunny: 'bg-rose-100 border-rose-300',
    lion: 'bg-yellow-100 border-yellow-300',
    astro: 'bg-sky-100 border-sky-300'
  };

  return (
    <div
      className={`${dimensions} ${bgColors[avatarId] || bgColors.fox} rounded-2xl border flex items-center justify-center shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      {photoDataUrl && /^data:image\\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(photoDataUrl) ? (
        <img
          src={photoDataUrl}
          alt=\"\"
          className=\"w-full h-full rounded-[inherit] object-cover\"
          loading=\"lazy\"
          draggable={false}
        />
      ) : null}
      {(!photoDataUrl || !/^data:image\\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(photoDataUrl)) && avatarId === 'fox' && (
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          <polygon points="12,10 26,24 14,32" fill="#ea580c" />
          <polygon points="52,10 38,24 50,32" fill="#ea580c" />
          <circle cx="32" cy="36" r="18" fill="#f97316" />
          <path d="M16 38 Q32 54 48 38 Q40 28 32 36 Q24 28 16 38Z" fill="#fff7ed" />
          <circle cx="25" cy="33" r="2.5" fill="#1e293b" />
          <circle cx="39" cy="33" r="2.5" fill="#1e293b" />
          <circle cx="32" cy="40" r="3" fill="#1e293b" />
        </svg>
      )}
      {(!photoDataUrl || !/^data:image\\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(photoDataUrl)) && avatarId === 'owl' && (
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          <ellipse cx="32" cy="36" rx="18" ry="19" fill="#7c3aed" />
          <circle cx="24" cy="31" r="7" fill="#ffffff" />
          <circle cx="40" cy="31" r="7" fill="#ffffff" />
          <circle cx="24" cy="31" r="3" fill="#1e293b" />
          <circle cx="40" cy="31" r="3" fill="#1e293b" />
          <polygon points="29,36 35,36 32,42" fill="#f59e0b" />
          <path d="M22 48 Q32 53 42 48" stroke="#ddd6fe" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      )}
      {(!photoDataUrl || !/^data:image\\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(photoDataUrl)) && avatarId === 'bear' && (
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          <circle cx="18" cy="18" r="7" fill="#9a3412" />
          <circle cx="46" cy="18" r="7" fill="#9a3412" />
          <circle cx="32" cy="35" r="18" fill="#b45309" />
          <ellipse cx="32" cy="40" rx="8" ry="6" fill="#fef3c7" />
          <circle cx="25" cy="31" r="2.5" fill="#1e293b" />
          <circle cx="39" cy="31" r="2.5" fill="#1e293b" />
          <circle cx="32" cy="38" r="2.8" fill="#451a03" />
        </svg>
      )}
      {(!photoDataUrl || !/^data:image\\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(photoDataUrl)) && avatarId === 'bunny' && (
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          <rect x="20" y="6" width="8" height="22" rx="4" fill="#f43f5e" />
          <rect x="36" y="6" width="8" height="22" rx="4" fill="#f43f5e" />
          <circle cx="32" cy="38" r="16" fill="#fb7185" />
          <circle cx="26" cy="35" r="2.5" fill="#1e293b" />
          <circle cx="38" cy="35" r="2.5" fill="#1e293b" />
          <polygon points="30,40 34,40 32,43" fill="#fff1f2" />
        </svg>
      )}
      {(!photoDataUrl || !/^data:image\\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(photoDataUrl)) && avatarId === 'lion' && (
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          <circle cx="32" cy="34" r="22" fill="#d97706" />
          <circle cx="32" cy="34" r="15" fill="#fbbf24" />
          <circle cx="26" cy="31" r="2.5" fill="#1e293b" />
          <circle cx="38" cy="31" r="2.5" fill="#1e293b" />
          <polygon points="29,36 35,36 32,40" fill="#78350f" />
        </svg>
      )}
      {(!photoDataUrl || !/^data:image\\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(photoDataUrl)) && avatarId === 'astro' && (
        <svg viewBox="0 0 64 64" className="w-4/5 h-4/5">
          <circle cx="32" cy="34" r="19" fill="#ffffff" stroke="#0284c7" strokeWidth="3" />
          <rect x="19" y="24" width="26" height="16" rx="8" fill="#0f172a" />
          <circle cx="26" cy="30" r="2" fill="#38bdf8" />
          <circle cx="38" cy="30" r="2" fill="#38bdf8" />
          <path d="M28 34 Q32 37 36 34" stroke="#38bdf8" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}
