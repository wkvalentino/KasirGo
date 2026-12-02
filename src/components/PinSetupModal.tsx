import { KeyRound } from 'lucide-react';
import { useState } from 'react';

interface PinSetupModalProps {
  cashierName: string;
  onSave: (pin: string) => Promise<void>;
}

export function PinSetupModal({ cashierName, onSave }: PinSetupModalProps) {
  const [pin, setPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isBusy, setIsBusy] = useState<boolean>(false);

  const handleSave = async () => {
    setError('');
    if (!/^\d{4,6}$/.test(pin)) {
      setError('PIN harus 4–6 digit angka.');
      return;
    }
    if (pin !== confirmPin) {
      setError('Konfirmasi PIN tidak cocok.');
      return;
    }
    setIsBusy(true);
    try {
      await onSave(pin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan PIN.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-setup-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/70 p-3 sm:p-gutter-lg"
    >
      <div className="w-full max-w-sm bg-white rounded-lg border border-slate-200 shadow-2xl overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 to-emerald-500" />
        <div className="p-5 sm:p-6 flex flex-col gap-4">
          <div className="w-12 h-12 rounded-md bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
            <KeyRound className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 id="pin-setup-title" className="font-headline text-headline-md text-slate-900">
              Buat PIN baru
            </h1>
            <p className="font-body text-body-sm text-slate-600">
              PIN ini dipakai {cashierName} setiap kali masuk ke KasirGo.
            </p>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-slate-700">PIN Baru</span>
            <input
              autoFocus
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, ''));
                setError('');
              }}
              placeholder="••••"
              className="w-full rounded border border-slate-200 bg-white px-3 py-2.5 font-mono text-body-md tracking-widest text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-slate-700">Ulangi PIN</span>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={confirmPin}
              onChange={(e) => {
                setConfirmPin(e.target.value.replace(/\D/g, ''));
                setError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSave();
              }}
              placeholder="••••"
              className="w-full rounded border border-slate-200 bg-white px-3 py-2.5 font-mono text-body-md tracking-widest text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </label>

          {error && (
            <p className="rounded bg-red-50 border border-red-200 px-3 py-2 font-body text-body-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isBusy}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded font-label text-label-md transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            {isBusy ? 'Menyimpan...' : 'Simpan PIN'}
          </button>
        </div>
      </div>
    </div>
  );
}
