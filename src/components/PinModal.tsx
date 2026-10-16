import React, { useState } from 'react';
import { Lock, X, AlertCircle } from 'lucide-react';

interface PinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onVerify: (pin: string) => Promise<void>;
}

export const PinModal: React.FC<PinModalProps> = ({ isOpen, onClose, onSuccess, onVerify }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleDigit = (digit: string) => {
    if (pin.length < 4) {
      const nextPin = pin + digit;
      setPin(nextPin);
      setError(null);
      if (nextPin.length === 4) {
        submitPin(nextPin);
      }
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setError(null);
  };

  const submitPin = async (candidatePin: string) => {
    setLoading(true);
    setError(null);
    try {
      await onVerify(candidatePin);
      setPin('');
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PIN incorreto.');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-100 text-center">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 shadow-inner">
          <Lock className="h-7 w-7" />
        </div>

        <h3 className="text-xl font-bold text-slate-800 font-heading">
          Acesso Parental
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Digite seu PIN de 4 dígitos para gerenciar configurações e aprovações.
        </p>

        {/* PIN Indicators */}
        <div className="my-6 flex justify-center gap-3">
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
          <div className="mb-4 flex items-center justify-center gap-2 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Numeric keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              disabled={loading}
              onClick={() => handleDigit(d)}
              className="h-14 rounded-2xl bg-slate-50 text-xl font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-700 active:scale-95 transition flex items-center justify-center shadow-xs disabled:opacity-50"
            >
              {d}
            </button>
          ))}
          <div />
          <button
            type="button"
            disabled={loading}
            onClick={() => handleDigit('0')}
            className="h-14 rounded-2xl bg-slate-50 text-xl font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-700 active:scale-95 transition flex items-center justify-center shadow-xs disabled:opacity-50"
          >
            0
          </button>
          <button
            type="button"
            disabled={loading || pin.length === 0}
            onClick={handleBackspace}
            className="h-14 rounded-2xl bg-slate-100 text-sm font-semibold text-slate-600 hover:bg-slate-200 active:scale-95 transition flex items-center justify-center disabled:opacity-40"
          >
            Apagar
          </button>
        </div>

        <p className="mt-4 text-xs text-slate-400">
          Dica de demonstração: o PIN inicial é <span className="font-mono font-bold text-slate-600">1234</span>
        </p>
      </div>
    </div>
  );
};
