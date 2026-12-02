import { KeyRound, Plus, Save, Trash2, UserCog, X } from 'lucide-react';
import { useState } from 'react';
import { CashierRecord, CashierRole } from '../types/pos';

interface CashierSettingsModalProps {
  cashiers: CashierRecord[];
  currentCashier: CashierRecord;
  onClose: () => void;
  onSaveCashier: (input: {
    id?: string | null;
    name: string;
    pin?: string;
    role: CashierRole;
  }) => Promise<void>;
  onDeleteCashier: (id: string) => Promise<void>;
  onChangeOwnPin: (pin: string) => Promise<void>;
}

export function CashierSettingsModal({
  cashiers,
  currentCashier,
  onClose,
  onSaveCashier,
  onDeleteCashier,
  onChangeOwnPin,
}: CashierSettingsModalProps) {
  const [newName, setNewName] = useState<string>('');
  const [newPin, setNewPin] = useState<string>('');
  const [newRole, setNewRole] = useState<CashierRole>('kasir');
  const [ownPin, setOwnPin] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  const handleAdd = async () => {
    setError('');
    if (newName.trim().length === 0) {
      setError('Nama kasir wajib diisi.');
      return;
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      setError('PIN harus 4–6 digit angka.');
      return;
    }
    setBusy(true);
    try {
      await onSaveCashier({ name: newName, pin: newPin, role: newRole });
      setNewName('');
      setNewPin('');
      setNewRole('kasir');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kasir.');
    } finally {
      setBusy(false);
    }
  };

  const handleOwnPin = async () => {
    setError('');
    if (!/^\d{4,6}$/.test(ownPin)) {
      setError('PIN baru harus 4–6 digit angka.');
      return;
    }
    setBusy(true);
    try {
      await onChangeOwnPin(ownPin);
      setOwnPin('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah PIN.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cashier-settings-title"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/60 p-3 sm:p-gutter-lg"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto bg-white rounded-lg border border-slate-200 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-white border-b border-slate-200 px-4 sm:px-gutter-lg py-3">
          <div className="flex items-center gap-2 min-w-0">
            <UserCog className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
            <div className="flex flex-col min-w-0">
              <h1 id="cashier-settings-title" className="font-headline text-title-md text-slate-900 truncate">
                Kelola Kasir
              </h1>
              <p className="font-body text-body-sm text-slate-500 truncate">
                Login PIN, peran, dan daftar kasir toko.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan kasir"
            className="w-8 h-8 rounded flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-gutter-lg flex flex-col gap-5">
          <section className="flex flex-col gap-2">
            <h2 className="font-title text-title-md text-slate-900">Daftar Kasir</h2>
            <div className="flex flex-col gap-1.5">
              {cashiers.map((cashier) => (
                <div
                  key={cashier.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded border border-slate-200 bg-slate-50"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-md text-slate-800 truncate">
                      {cashier.name}
                      {cashier.id === currentCashier.id && (
                        <span className="text-emerald-700"> · Anda</span>
                      )}
                    </span>
                    <span className="font-body text-body-sm text-slate-500 capitalize">
                      {cashier.role === 'admin' ? 'Admin' : 'Kasir'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={cashier.id === currentCashier.id || cashiers.length === 1}
                    onClick={() => void onDeleteCashier(cashier.id)}
                    aria-label={`Hapus ${cashier.name}`}
                    className="w-8 h-8 rounded border border-slate-200 flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-2 pt-4 border-t border-slate-200">
            <h2 className="font-title text-title-md text-slate-900">Tambah Kasir Baru</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nama kasir"
                className="rounded border border-slate-200 bg-white px-3 py-2 font-body text-body-md text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder="PIN 4–6 digit"
                className="rounded border border-slate-200 bg-white px-3 py-2 font-mono text-body-md text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as CashierRole)}
                className="rounded border border-slate-200 bg-white px-3 py-2 font-body text-body-md text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                <option value="kasir">Kasir</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => void handleAdd()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 self-start bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Kasir</span>
            </button>
          </section>

          <section className="flex flex-col gap-2 pt-4 border-t border-slate-200">
            <h2 className="font-title text-title-md text-slate-900">Ubah PIN Saya</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <KeyRound
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={ownPin}
                  onChange={(e) => setOwnPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="PIN baru"
                  className="w-full rounded border border-slate-200 bg-white pl-9 pr-3 py-2 font-mono text-body-md text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleOwnPin()}
                disabled={busy}
                className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 rounded font-label text-label-md cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Simpan PIN</span>
              </button>
            </div>
          </section>

          {error && (
            <p className="rounded bg-red-50 border border-red-200 px-3 py-2 font-body text-body-sm text-red-700">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
