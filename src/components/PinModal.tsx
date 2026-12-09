import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Lock, X, AlertCircle } from 'lucide-react';
import { useI18n } from '../i18n/index.ts';

interface PinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onVerify: (pin: string) => Promise<void>;
}

export const PinModal: React.FC<PinModalProps> = ({ isOpen, onClose, onSuccess, onVerify }) => {
  const { t } = useI18n();

  const [pin, setPin] = useState('');
  const pinRef = useRef('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submitPin = useCallback(
    async (candidatePin: string) => {
      setLoading(true);
      setError(null);
      try {
        await onVerify(candidatePin);
        pinRef.current = '';
        setPin('');
        onSuccess();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'PIN incorreto.');
        pinRef.current = '';
        setPin('');
      } finally {
        setLoading(false);
      }
    },
    [onVerify, onSuccess]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (loading) return;
      const currentPin = pinRef.current;
      if (currentPin.length >= 4) return;
      const nextPin = currentPin + digit;
      pinRef.current = nextPin;
      setPin(nextPin);
      setError(null);
      // Submit once from the event handler, never from a React state updater.
      if (nextPin.length === 4) void submitPin(nextPin);
    },
    [loading, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (loading) return;
    const nextPin = pinRef.current.slice(0, -1);
    pinRef.current = nextPin;
    setPin(nextPin);
    setError(null);
  }, [loading]);

  // Suporte completo a teclado físico (0-9, Backspace, Escape)
  useEffect(() => {
    if (!isOpen) {
      pinRef.current = '';
      setPin('');
      setError(null);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleDigit, handleBackspace, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-100 text-center">
        <button
          type="button"
          onClick={onClose}
          aria-label={t('closeBtn')}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition min-h-[44px] min-w-[44px] flex items-center justify-center"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-inner">
          <Lock className="h-7 w-7" />
        </div>

        <h3 id="pin-modal-title" className="text-xl font-bold text-slate-800 font-heading">
          {t('parentAccessTitle')}
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-xs mx-auto">
          {t('parentAccessSubtitle')}
        </p>

        {/* PIN Indicators */}
        <div className="my-5 flex justify-center gap-3" aria-live="polite">
          {[0, 1, 2, 3].map((index) => {
            const filled = pin.length > index;
            return (
              <div
                key={index}
                className={`h-4 w-4 rounded-full border-2 transition-all duration-200 ${
                  filled
                    ? 'border-amber-500 bg-amber-500 scale-110 shadow-sm'
                    : 'border-slate-300 bg-slate-50'
                }`}
              />
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-center gap-2 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Numeric keypad (min 48px touch targets) */}
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              disabled={loading}
              onClick={() => handleDigit(d)}
              className="min-h-[48px] rounded-2xl bg-slate-50 text-xl font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-700 active:scale-95 transition flex items-center justify-center shadow-xs disabled:opacity-50"
            >
              {d}
            </button>
          ))}
          <div />
          <button
            type="button"
            disabled={loading}
            onClick={() => handleDigit('0')}
            className="min-h-[48px] rounded-2xl bg-slate-50 text-xl font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-700 active:scale-95 transition flex items-center justify-center shadow-xs disabled:opacity-50"
          >
            0
          </button>
          <button
            type="button"
            disabled={loading || pin.length === 0}
            onClick={handleBackspace}
            className="min-h-[48px] rounded-2xl bg-slate-100 text-xs font-semibold text-slate-600 hover:bg-slate-200 active:scale-95 transition flex items-center justify-center disabled:opacity-40"
          >
            {t('clearDigit')}
          </button>
        </div>

        <p className="mt-4 text-xs text-slate-400">
          {t('pinModalHelp')}
        </p>
      </div>
    </div>
  );
};
