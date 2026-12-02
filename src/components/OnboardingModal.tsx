import { ArrowLeft, ArrowRight, Check, Store, User } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface OnboardingSettings {
  storeName: string;
  cashierName: string;
}

interface OnboardingModalProps {
  isOpen: boolean;
  initialSettings: OnboardingSettings;
  onSave: (settings: OnboardingSettings) => void;
}

export function OnboardingModal({
  isOpen,
  initialSettings,
  onSave,
}: OnboardingModalProps) {
  const [step, setStep] = useState<number>(0);
  const [storeName, setStoreName] = useState<string>(initialSettings.storeName);
  const [cashierName, setCashierName] = useState<string>(initialSettings.cashierName);

  useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    setStoreName(initialSettings.storeName);
    setCashierName(initialSettings.cashierName);
  }, [isOpen, initialSettings]);

  if (!isOpen) return null;

  const canContinue =
    step === 0 || (step === 1 ? storeName.trim().length > 0 : cashierName.trim().length > 0);

  const handleContinue = () => {
    if (!canContinue) return;
    if (step < 2) {
      setStep((s) => s + 1);
      return;
    }
    onSave({
      storeName: storeName.trim() || 'Toko Kelontong Berkah',
      cashierName: cashierName.trim() || 'Kasir',
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-3 sm:p-gutter-lg"
    >
      <div className="w-full max-w-lg bg-white rounded-lg border border-slate-200 shadow-2xl overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-sky-500" />

        <div className="p-5 sm:p-7 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-label text-label-md text-slate-500 tabular-nums">
              Langkah {step + 1} dari 3
            </span>
            <div className="flex items-center gap-1" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={`w-6 h-1.5 rounded-full transition-colors duration-200 ${
                    i <= step ? 'bg-emerald-600' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
          </div>

          {step === 0 && (
            <div className="flex flex-col gap-4">
              <div className="w-14 h-14 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <Store className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1.5">
                <h1 id="onboarding-title" className="font-headline text-headline-md text-slate-900">
                  Selamat datang di KasirGo
                </h1>
                <p className="font-body text-body-md text-slate-600">
                  Kasir offline-first untuk toko kelontong. Transaksi tetap jalan tanpa internet,
                  lalu sinkron otomatis saat koneksi kembali.
                </p>
              </div>
              <ul className="flex flex-col gap-2">
                {[
                  'Scan barcode via kamera atau scanner USB',
                  'Multi-satuan dengan konversi otomatis',
                  'Struk thermal 58mm & cadangan data lokal',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 font-body text-body-sm text-slate-600">
                    <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-3">
              <div className="w-14 h-14 rounded-md bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center">
                <Store className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1">
                <h1 id="onboarding-title" className="font-headline text-headline-md text-slate-900">
                  Nama toko Anda
                </h1>
                <p className="font-body text-body-sm text-slate-600">
                  Akan tampil di header dan struk cetak.
                </p>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-slate-700">Nama Toko</span>
                <input
                  autoFocus
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleContinue();
                  }}
                  placeholder="Toko Kelontong Berkah"
                  className="rounded border border-slate-200 bg-white px-3 py-2.5 font-body text-body-md text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-3">
              <div className="w-14 h-14 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center">
                <User className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1">
                <h1 id="onboarding-title" className="font-headline text-headline-md text-slate-900">
                  Siapa kasirnya hari ini?
                </h1>
                <p className="font-body text-body-sm text-slate-600">
                  Nama ini tercatat di setiap transaksi dan bisa diubah lewat pengaturan nanti.
                </p>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-slate-700">Nama Kasir</span>
                <input
                  autoFocus
                  type="text"
                  required
                  value={cashierName}
                  onChange={(e) => setCashierName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleContinue();
                  }}
                  placeholder="Budi"
                  className="rounded border border-slate-200 bg-white px-3 py-2.5 font-body text-body-md text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </label>
              <div className="rounded bg-slate-50 border border-slate-200 px-3 py-2 flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-slate-500">Ringkasan</span>
                <span className="font-body text-body-sm text-slate-700 truncate">
                  {storeName.trim() || 'Toko Kelontong Berkah'} · {cashierName.trim() || 'Kasir'}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded font-label text-label-md text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali</span>
            </button>
            <button
              type="button"
              onClick={handleContinue}
              disabled={!canContinue}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded font-label text-label-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
            >
              <span>{step === 2 ? 'Mulai Pakai' : 'Lanjut'}</span>
              {step === 2 ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
