import { Download, Share, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowIOSGuide(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 px-gutter-sm md:px-gutter-md py-1 rounded border border-emerald-brand/40 bg-light-primary-container text-light-on-primary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-sm md:text-label-md transition-colors duration-100 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-emerald-brand font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/50 p-gutter-lg"
          >
            <div className="w-full max-w-sm rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h3 id="ios-install-title" className="font-headline text-headline-md text-light-on-surface">
                  Install di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan"
                  className="w-8 h-8 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="flex flex-col gap-2 font-body text-body-md text-light-on-surface-variant list-decimal pl-5">
                <li>
                  Ketuk tombol <strong className="text-light-on-surface inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> Share</strong> di toolbar Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <strong className="text-light-on-surface">Add to Home Screen</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
