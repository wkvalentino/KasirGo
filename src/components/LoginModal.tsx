import { Lock, LogIn, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CashierRecord } from '../types/pos';

interface LoginModalProps {
  cashiers: CashierRecord[];
  defaultName: string;
  onLogin: (identifier: string, pin: string) => Promise<boolean>;
}

export function LoginModal({ cashiers, defaultName, onLogin }: LoginModalProps) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [pin, setPin] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isBusy, setIsBusy] = useState<boolean>(false);

  useEffect(() => {
    if (cashiers.length === 0) return;
    const preferred = cashiers.find(
      (cashier) => cashier.name.toLowerCase() === defaultName.trim().toLowerCase()
    );
    setSelectedId(preferred?.id || cashiers[0].id);
  }, [cashiers, defaultName]);

  if (cashiers.length === 0) {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 p-3">
        <div className="bg-white rounded-md border border-slate-200 px-6 py-5 font-body text-body-md text-slate-700">
          Menyiapkan data kasir...
        </div>
      </div>
    );
  }

  const selected = cashiers.find((cashier) => cashier.id === selectedId) || cashiers[0];

  const handleSubmit = async () => {
    setError('');
    if (!/^\d{4,6}$/.test(pin)) {
      setError('PIN harus 4–6 digit angka.');
      return;
    }
    setIsBusy(true);
    try {
      const ok = await onLogin(selected.name, pin);
      if (!ok) setError('PIN salah. Coba lagi.');
      else setPin('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk. Coba lagi.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 p-3 sm:p-gutter-lg"
    >
      <div className="w-full max-w-sm bg-white rounded-lg border border-slate-200 shadow-2xl overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500" />
        <div className="p-5 sm:p-6 flex flex-col gap-4">
          <div className="w-12 h-12 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 id="login-title" className="font-headline text-headline-md text-slate-900">
              Masuk KasirGo
            </h1>
            <p className="font-body text-body-sm text-slate-600">
              Pilih nama kasir dan masukkan PIN untuk mulai transaksi.
            </p>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-slate-700">Nama Kasir</span>
            <div className="relative">
              <UserRound
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <select
                value={selected.id}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setError('');
                }}
                className="w-full rounded border border-slate-200 bg-white pl-9 pr-3 py-2.5 font-body text-body-md text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                {cashiers.map((cashier) => (
                  <option key={cashier.id} value={cashier.id}>
                    {cashier.name} · {cashier.role === 'admin' ? 'Admin' : 'Kasir'}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-slate-700">PIN</span>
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
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSubmit();
              }}
              placeholder="••••"
              className="w-full rounded border border-slate-200 bg-white px-3 py-2.5 font-mono text-body-md tracking-widest text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </label>

          {selected.must_change_pin && (
            <p className="rounded bg-amber-50 border border-amber-200 px-3 py-2 font-body text-body-sm text-amber-900">
              PIN awal <span className="font-mono font-semibold">1234</span>. Anda akan diminta
              menggantinya setelah masuk.
            </p>
          )}
          {error && (
            <p className="rounded bg-red-50 border border-red-200 px-3 py-2 font-body text-body-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={isBusy}
            className="inline-flex items-center justify-center gap-2 w-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded font-label text-label-md transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>{isBusy ? 'Memeriksa PIN...' : 'Masuk'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
