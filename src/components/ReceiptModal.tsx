import { Printer, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDateTimeID, formatRp } from '../db/localDb';
import { TransactionRecord } from '../types/pos';

interface ReceiptModalProps {
  transaction: TransactionRecord | null;
  onClose: () => void;
}

export function ReceiptModal({ transaction, onClose }: ReceiptModalProps) {
  const [paperSize, setPaperSize] = useState<'58mm' | '80mm'>('58mm');

  useEffect(() => {
    if (!transaction) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [transaction, onClose]);

  if (!transaction) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-gutter-lg bg-light-on-surface/40"
    >
      <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="px-gutter-md sm:px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <h2 id="receipt-modal-title" className="font-headline text-title-md sm:text-headline-md text-light-on-surface truncate">
              Struk Thermal
            </h2>
            <div
              role="group"
              aria-label="Ukuran kertas struk"
              className="inline-flex items-center gap-0.5 bg-light-surface-container-low p-0.5 rounded border border-light-outline-variant shrink-0"
            >
              <button
                type="button"
                onClick={() => setPaperSize('58mm')}
                className={`px-2 py-0.5 rounded-sm font-mono text-mono-sm cursor-pointer ${
                  paperSize === '58mm'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant'
                }`}
              >
                58mm
              </button>
              <button
                type="button"
                onClick={() => setPaperSize('80mm')}
                className={`px-2 py-0.5 rounded-sm font-mono text-mono-sm cursor-pointer ${
                  paperSize === '80mm'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant'
                }`}
              >
                80mm
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup struk [Esc]"
            className="w-8 h-8 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer shrink-0"
          >
            <X className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="p-gutter-md sm:p-gutter-lg overflow-auto bg-light-surface flex justify-center">
          <div
            id="thermal-receipt-print"
            data-receipt-paper={paperSize}
            className={`${
              paperSize === '58mm' ? 'w-[248px]' : 'w-[332px] max-w-full'
            } shrink-0 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md font-mono text-mono-sm text-light-on-surface flex flex-col gap-gutter-sm`}
          >
            <div className="text-center border-b border-dashed border-light-outline-variant pb-gutter-sm">
              <p className="font-headline text-title-md text-light-on-surface">
                Toko Kelontong Berkah
              </p>
              <p className="text-[11px] text-light-on-surface-variant">
                Jl. Pasar Raya No. 42 · 0812-3456-7890
              </p>
            </div>

            <div className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant border-b border-dashed border-light-outline-variant pb-gutter-sm">
              <div className="flex justify-between gap-2">
                <span>No</span>
                <span className="text-light-on-surface tabular-nums truncate">
                  {transaction.receipt_number}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Waktu</span>
                <span className="text-light-on-surface tabular-nums">
                  {formatDateTimeID(transaction.created_at)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Kasir</span>
                <span className="text-light-on-surface">{transaction.cashier}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Sync</span>
                <span
                  className={
                    transaction.status === 'SYNCED' ? 'text-success font-semibold' : 'text-warning font-semibold'
                  }
                >
                  {transaction.status}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 border-b border-dashed border-light-outline-variant pb-gutter-sm">
              {transaction.items.map((item, idx) => (
                <div key={`${item.unit_id}-${idx}`} className="flex flex-col">
                  <span className="font-body font-semibold text-body-sm text-light-on-surface leading-tight">
                    {item.name}
                  </span>
                  <div className="flex justify-between text-[11px] text-light-on-surface-variant tabular-nums">
                    <span>
                      {item.qty} {item.unit_name} × {formatRp(item.price)}
                    </span>
                    <span className="text-light-on-surface font-semibold">
                      {formatRp(item.line_total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1 text-[11px] tabular-nums">
              <div className="flex justify-between text-light-on-surface-variant">
                <span>Subtotal</span>
                <span>{formatRp(transaction.subtotal)}</span>
              </div>
              {transaction.discount > 0 && (
                <div className="flex justify-between text-light-on-surface-variant">
                  <span>Diskon</span>
                  <span>-{formatRp(transaction.discount)}</span>
                </div>
              )}
              <div className="flex justify-between font-headline text-title-md text-light-on-surface pt-1 border-t border-light-outline-variant">
                <span>Total</span>
                <span>{formatRp(transaction.total)}</span>
              </div>
              <div className="flex justify-between text-light-on-surface-variant pt-1">
                <span>Metode</span>
                <span className="font-semibold text-light-on-surface">
                  {transaction.payment_method === 'tunai' ? 'Tunai (Cash)' : 'QRIS Dinamis'}
                </span>
              </div>
              {transaction.payment_method === 'tunai' && (
                <>
                  <div className="flex justify-between text-light-on-surface-variant">
                    <span>Tunai</span>
                    <span>{formatRp(transaction.cash_received)}</span>
                  </div>
                  <div className="flex justify-between text-success font-semibold">
                    <span>Kembalian</span>
                    <span>{formatRp(transaction.change)}</span>
                  </div>
                </>
              )}
            </div>

            <div className="text-center pt-gutter-sm border-t border-dashed border-light-outline-variant text-[10px] text-light-on-surface-variant">
              <p>Terima kasih telah berbelanja!</p>
              <p>Struk {paperSize} · {transaction.idempotency_key.slice(0, 8)}</p>
            </div>
          </div>
        </div>

        <div className="px-gutter-lg py-gutter-md border-t border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-between gap-gutter-sm">
          <span className="font-mono text-mono-sm text-light-on-surface-variant hidden sm:inline">
            [Esc] Tutup
          </span>
          <div className="flex items-center gap-gutter-sm ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-lg py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-on-surface cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary hover:bg-emerald-brand font-label text-label-md text-light-on-primary cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Cetak {paperSize}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
