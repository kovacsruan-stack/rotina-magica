import React, { useState } from 'react';
import { ArrowLeft, ShieldCheck, Users, LockKeyhole } from 'lucide-react';
import type { FamilySnapshot } from '../domain/types.ts';
import { api } from '../api.ts';
import { useI18n } from '../i18n/index.ts';

interface FamilyInvitePageProps {
  token: string;
  onAccepted: (snapshot: FamilySnapshot) => void;
  onCancel: () => void;
}

export const FamilyInvitePage: React.FC<FamilyInvitePageProps> = ({
  token,
  onAccepted,
  onCancel
}) => {
  const { lang } = useI18n();
  const [guardianName, setGuardianName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await api.acceptFamilyInvite({
        token,
        guardianName: guardianName.trim(),
        email: email.trim().toLowerCase(),
        password
      });
      onAccepted(result.snapshot);
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : lang === 'en-US' ? 'Could not accept this invitation.' : 'Não foi possível aceitar este convite.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-amber-50 via-slate-50 to-white px-4 py-8 sm:py-14 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-3xl border border-amber-100 bg-white p-6 sm:p-8 shadow-xl shadow-amber-100/50">
        <button
          type="button"
          onClick={onCancel}
          className="mb-6 inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-xs font-bold text-slate-500 hover:bg-slate-50 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {lang === 'en-US' ? 'Back' : 'Voltar'}
        </button>

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
          <Users className="h-7 w-7" />
        </div>
        <h1 className="text-center text-2xl font-black tracking-tight text-slate-900">
          {lang === 'en-US' ? 'Join a family on Magic Routine' : 'Participar de uma família na Rotina Mágica'}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-center text-sm leading-relaxed text-slate-500">
          {lang === 'en-US'
            ? 'Create your own secure login to help manage the same family routines and approvals.'
            : 'Crie seu próprio acesso seguro para ajudar a gerenciar as mesmas rotinas e aprovações da família.'}
        </p>

        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-900">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            {lang === 'en-US'
              ? 'This invitation expires in 24 hours and can only be used once. The family owner can revoke your access later.'
              : 'Este convite expira em 24 horas e só pode ser usado uma vez. O titular da família poderá revogar seu acesso posteriormente.'}
          </span>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="invite-guardian-name" className="mb-1 block text-xs font-bold text-slate-700">
              {lang === 'en-US' ? 'Your name' : 'Seu nome'}
            </label>
            <input
              id="invite-guardian-name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
              value={guardianName}
              onChange={(event) => setGuardianName(event.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-amber-500"
              placeholder={lang === 'en-US' ? 'e.g. Alex Smith' : 'Ex.: Ana Silva'}
            />
          </div>

          <div>
            <label htmlFor="invite-email" className="mb-1 block text-xs font-bold text-slate-700">
              E-mail
            </label>
            <input
              id="invite-email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-amber-500"
              placeholder="voce@exemplo.com"
            />
          </div>

          <div>
            <label htmlFor="invite-password" className="mb-1 block text-xs font-bold text-slate-700">
              {lang === 'en-US' ? 'Create a password' : 'Crie uma senha'}
            </label>
            <input
              id="invite-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-amber-500"
              placeholder={lang === 'en-US' ? 'At least 8 characters with a number or symbol' : 'Mínimo 8 caracteres com número ou símbolo'}
            />
          </div>

          <button
            type="submit"
            disabled={loading || token.length < 40}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:from-amber-600 hover:to-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LockKeyhole className="h-4 w-4" />
            {loading
              ? (lang === 'en-US' ? 'Accepting invitation…' : 'Aceitando convite…')
              : (lang === 'en-US' ? 'Accept invitation' : 'Aceitar convite')}
          </button>
        </form>
      </div>
    </main>
  );
};
