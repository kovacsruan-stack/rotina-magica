import React, { useEffect, useState } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';

export const ConnectivityBanner: React.FC = () => {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' ? true : navigator.onLine);
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    const onUpdateReady = () => setUpdateReady(true);
    window.addEventListener('rotina-magica-update-ready', onUpdateReady);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('rotina-magica-update-ready', onUpdateReady);
    };
  }, []);

  const applyUpdate = async () => {
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (registration?.waiting) {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        return;
      }
    } catch { /* If the worker API is unavailable, reload normally. */ }
    window.location.reload();
  };

  if (online && !updateReady) return null;
  return (
    <div className={`relative z-[100] flex items-center justify-center gap-2 px-4 py-2 text-center text-sm font-semibold ${online ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950'}`} role="status" aria-live="polite">
      {!online ? <><CloudOff size={18} aria-hidden="true" /><span>Sem conexão. As tarefas e recompensas precisam do servidor para serem salvas. Reconecte-se antes de continuar.</span></> : <><RefreshCw size={18} aria-hidden="true" /><span>Uma atualização do Rotina Mágica está pronta.</span><button type="button" className="ml-1 rounded-full bg-emerald-800 px-3 py-1 text-white hover:bg-emerald-900" onClick={() => void applyUpdate()}>Atualizar</button></>}
    </div>
  );
};
