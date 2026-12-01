import { CameraDevice, Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, CameraOff, Stethoscope, SwitchCamera, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  title?: string;
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.QR_CODE,
];

function pickPreferredCameraId(devices: CameraDevice[]): string | null {
  if (devices.length === 0) return null;
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  if (isMobile) {
    const rear = devices.find((d) =>
      /back|rear|environment|belakang|utama/i.test(d.label || '')
    );
    if (rear) return rear.id;
  }
  const frontOrWebcam = devices.find((d) =>
    /front|user|webcam|builtin|integrated|usb|cam/i.test(d.label || '')
  );
  return frontOrWebcam ? frontOrWebcam.id : devices[0].id;
}

async function runCameraDebugInspection() {
  console.group('[POS Berkah Camera Debug Mode]');
  console.log('UserAgent:', navigator.userAgent);
  console.log('IsMobile:', /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));

  try {
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = allDevices.filter((d) => d.kind === 'videoinput');
      console.log('MediaDevices.enumerateDevices (videoinput count):', videoDevices.length);
      videoDevices.forEach((d, i) => {
        console.log(
          `  [Video Device ${i + 1}] ID: ${d.deviceId}, Label: "${d.label || '(Permission needed or unnamed)'}", GroupID: ${d.groupId}`
        );
      });
    } else {
      console.warn('navigator.mediaDevices.enumerateDevices not supported.');
    }
  } catch (err) {
    console.warn('enumerateDevices debug notice:', err);
  }

  try {
    const html5Cameras = await Html5Qrcode.getCameras().catch(() => []);
    console.log('Html5Qrcode.getCameras() result:', html5Cameras);
  } catch (err) {
    console.warn('Html5Qrcode.getCameras() debug notice:', err);
  }
  console.groupEnd();
}

export function BarcodeScannerModal({
  isOpen,
  title = 'Pindai Barcode dengan Kamera',
  onDetected,
  onClose,
}: BarcodeScannerModalProps) {
  const readerDomId = useId().replace(/:/g, '_');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef<boolean>(false);

  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [manualCode, setManualCode] = useState<string>('');

  const stopActiveScanner = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      instance.clear();
    } catch {
      // Ignore cleanup failures
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const startWithSource = useCallback(
    async (
      regionId: string,
      cameraSource: string | { facingMode: string } | { video: boolean }
    ): Promise<boolean> => {
      await stopActiveScanner();
      const html5Qr = new Html5Qrcode(regionId, {
        verbose: false,
        formatsToSupport: SUPPORTED_FORMATS,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      });
      scannerRef.current = html5Qr;

      await html5Qr.start(
        cameraSource as any,
        {
          fps: 12,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const width = Math.max(180, Math.min(280, Math.floor(viewfinderWidth * 0.78)));
            const height = Math.max(100, Math.min(160, Math.floor(viewfinderHeight * 0.55)));
            return { width, height };
          },
        },
        (decodedText) => {
          if (handledRef.current) return;
          const clean = decodedText.trim();
          if (!clean) return;
          handledRef.current = true;
          onDetected(clean);
          onClose();
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      return true;
    },
    [onClose, onDetected, stopActiveScanner]
  );

  // Discover cameras and start initial stream (laptop webcam or phone camera)
  useEffect(() => {
    if (!isOpen) return;

    handledRef.current = false;
    setCameraError(null);
    setIsStarting(true);
    setManualCode('');

    let cancelled = false;
    const regionId = `qr_reader_${readerDomId}`;

    const initScanner = async () => {
      try {
        // Explicitly request camera permission first to prompt browser/iframe
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true });
          stream.getTracks().forEach((t) => t.stop());
        } catch (permErr) {
          console.warn('getUserMedia prompt warning:', permErr);
        }

        if (cancelled) return;

        // Run debug mode camera hardware identification inspection after permission grant
        try {
          await runCameraDebugInspection();
        } catch (debugErr) {
          console.warn('Debug inspection notice:', debugErr);
        }

        let detectedCameras: CameraDevice[] = [];
        try {
          detectedCameras = await Html5Qrcode.getCameras();
        } catch {
          detectedCameras = [];
        }

        if (cancelled) return;
        setCameras(detectedCameras);

        const preferredId = pickPreferredCameraId(detectedCameras);
        if (preferredId) {
          setSelectedCameraId(preferredId);
          try {
            await startWithSource(regionId, preferredId);
            if (!cancelled) setIsStarting(false);
            return;
          } catch {
            // If specific deviceId fails, fall back to constraints below
          }
        }

        // Fallbacks for laptop webcams or mobile cameras
        try {
          await startWithSource(regionId, { facingMode: 'user' });
        } catch {
          try {
            await startWithSource(regionId, { facingMode: 'environment' });
          } catch {
            await startWithSource(regionId, { video: true });
          }
        }

        try {
          const postPermCameras = await Html5Qrcode.getCameras();
          if (!cancelled && postPermCameras.length > 0) {
            setCameras(postPermCameras);
            setSelectedCameraId((prev) => prev || postPermCameras[0].id);
          }
        } catch {
          // Ignore
        }

        if (!cancelled) setIsStarting(false);
      } catch (err) {
        if (!cancelled) {
          setIsStarting(false);
          const msg =
            err instanceof Error
              ? err.message
              : 'Kamera laptop/PC tidak dapat diakses. Pastikan izin kamera aktif di browser atau gunakan input manual.';
          setCameraError(msg);
        }
      }
    };

    const timer = window.setTimeout(() => {
      void initScanner();
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      void stopActiveScanner();
    };
  }, [isOpen, readerDomId, startWithSource, stopActiveScanner]);

  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false);
  const [diagnosticDevices, setDiagnosticDevices] = useState<MediaDeviceInfo[]>([]);
  const [diagnosticNote, setDiagnosticNote] = useState<string | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState<boolean>(false);

  const handleRunDiagnostics = async () => {
    setIsDiagnosing(true);
    setDiagnosticNote(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
        setDiagnosticDevices([]);
        setDiagnosticNote('MediaDevices API tidak didukung pada browser ini.');
        setShowDiagnostics(true);
        return;
      }

      let permState = 'tidak diketahui';
      let note: string | null = null;
      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({ name: 'camera' as PermissionName });
          permState = status.state;
        }
      } catch {
        // Ignore browsers without camera permission query support
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach((t) => t.stop());
        permState = 'granted';
      } catch (permErr) {
        const errName = permErr instanceof Error ? permErr.name : 'Blocked';
        note = `Status izin kamera: ${permState} (${errName}). Konteks aman HTTPS: ${window.isSecureContext ? 'Ya' : 'Tidak'}.`;
      }

      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      setDiagnosticDevices(videoInputs);
      if (!note) {
        note = `Status izin: ${permState} · Terdeteksi ${videoInputs.length} kamera.`;
      }
      setDiagnosticNote(note);
      setShowDiagnostics(true);
    } catch (err) {
      setDiagnosticNote(
        `Diagnostik gagal: ${err instanceof Error ? err.message : String(err)}`
      );
      setShowDiagnostics(true);
    } finally {
      setIsDiagnosing(false);
    }
  };

  const handleSwitchCamera = async (nextCameraId: string) => {
    if (!nextCameraId || nextCameraId === selectedCameraId) return;
    setSelectedCameraId(nextCameraId);
    setCameraError(null);
    setIsStarting(true);
    try {
      await startWithSource(`qr_reader_${readerDomId}`, nextCameraId);
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : 'Gagal berpindah ke kamera terpilih.'
      );
    } finally {
      setIsStarting(false);
    }
  };

  const handleCycleCamera = () => {
    if (cameras.length < 2) return;
    const currentIdx = cameras.findIndex((c) => c.id === selectedCameraId);
    const nextIdx = (currentIdx + 1) % cameras.length;
    void handleSwitchCamera(cameras[nextIdx].id);
  };

  if (!isOpen) return null;

  const regionId = `qr_reader_${readerDomId}`;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualCode.trim();
    if (!clean) return;
    onDetected(clean);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-scanner-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-gutter-lg bg-light-on-surface/50"
    >
      <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-8 h-8 rounded bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2
              id="barcode-scanner-modal-title"
              className="font-headline text-title-md sm:text-headline-md text-light-on-surface truncate"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kamera scanner"
            className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer shrink-0"
          >
            <X className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="p-gutter-lg flex flex-col gap-gutter-md bg-light-surface overflow-y-auto">
          {/* Camera Selector Bar & Diagnostic Button */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-xs">
            {cameras.length > 0 ? (
              <select
                value={selectedCameraId}
                onChange={(e) => void handleSwitchCamera(e.target.value)}
                aria-label="Pilih kamera perangkat"
                className="flex-1 min-w-0 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-label text-label-sm text-light-on-surface focus:border-emerald-brand focus:outline-none truncate"
              >
                {cameras.map((cam, idx) => (
                  <option key={cam.id} value={cam.id}>
                    {cam.label || `Kamera ${idx + 1}`}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex-1 text-xs text-light-on-surface-variant italic py-1">
                Belum ada kamera terdeteksi otomatis.
              </div>
            )}

            <div className="flex items-center gap-1 shrink-0">
              {cameras.length > 1 && (
                <button
                  type="button"
                  onClick={handleCycleCamera}
                  title="Tukar kamera depan / belakang"
                  className="inline-flex items-center gap-1 px-gutter-sm py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:border-emerald-brand font-label text-label-sm text-light-on-surface cursor-pointer"
                >
                  <SwitchCamera className="w-4 h-4 text-emerald-brand" aria-hidden="true" />
                  <span>Tukar</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleRunDiagnostics()}
                disabled={isDiagnosing}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 font-label text-label-sm text-emerald-800 cursor-pointer"
                title="Jalankan Diagnostik MediaDevices.enumerateDevices"
              >
                <Stethoscope className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>{isDiagnosing ? 'Memindai...' : 'Diagnostik'}</span>
              </button>
            </div>
          </div>

          {/* Diagnostic Panel UI */}
          {showDiagnostics && (
            <div className="bg-light-surface-container-low border border-emerald-300 rounded p-3 flex flex-col gap-2 font-mono text-mono-sm">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-1">
                <span className="font-semibold text-emerald-900 text-xs">Diagnostik Hardware (videoinput)</span>
                <button
                  type="button"
                  onClick={() => setShowDiagnostics(false)}
                  className="text-light-on-surface-variant hover:text-light-on-surface text-xs cursor-pointer"
                >
                  Tutup
                </button>
              </div>
              {diagnosticNote && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 font-body">
                  {diagnosticNote}
                </p>
              )}
              <p className="text-[11px] text-light-on-surface-variant font-body">
                Ditemukan {diagnosticDevices.length} perangkat video input:
              </p>
              <div className="max-h-40 overflow-y-auto flex flex-col gap-1.5">
                {diagnosticDevices.length === 0 ? (
                  <p className="text-amber-700 text-[11px]">Tidak ada perangkat video input ditemukan dari MediaDevices API.</p>
                ) : (
                  diagnosticDevices.map((dev, idx) => (
                    <div
                      key={dev.deviceId || idx}
                      className="bg-light-surface-container-lowest p-2 rounded border border-light-outline-variant text-[11px] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate">
                          <strong className="text-emerald-800">
                            #{idx + 1} {dev.label || '(Label disembunyikan — perlu izin kamera)'}
                          </strong>
                        </p>
                        <p className="text-slate-500 truncate text-[10px]">ID: {dev.deviceId || '-'}</p>
                        <p className="text-slate-500 truncate text-[10px]">Group: {dev.groupId || '-'}</p>
                      </div>
                      {dev.deviceId && (
                        <button
                          type="button"
                          onClick={() => void handleSwitchCamera(dev.deviceId)}
                          className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-label text-[10px] shrink-0 cursor-pointer"
                        >
                          Pakai
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="relative w-full min-h-[220px] rounded-md border border-light-outline-variant bg-slate-900 overflow-hidden flex items-center justify-center">
            <div id={regionId} className="w-full" />

            {isStarting && !cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white bg-slate-900/85 p-4 text-center">
                <Camera className="w-7 h-7 text-emerald-400" aria-hidden="true" />
                <p className="font-body text-body-sm">
                  Mengaktifkan kamera laptop / HP...
                </p>
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white bg-slate-900 p-gutter-lg text-center">
                <CameraOff className="w-8 h-8 text-amber-400" aria-hidden="true" />
                <p className="font-title text-title-md">Kamera tidak dapat diakses</p>
                <p className="font-body text-body-sm text-slate-300">{cameraError}</p>
              </div>
            )}
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded p-2 text-amber-800 text-[11px] leading-relaxed">
            <span className="font-semibold">Solusi Kamera Laptop:</span> Karena aturan keamanan iframe preview, browser terkadang membatasi kamera. Anda dapat menggunakan tombol <span className="font-semibold">Scan Uji Cepat</span> di bawah, atau buka aplikasi di tab baru browser (klik ikon <span className="font-semibold">Open in New Tab</span> di pojok kanan atas AI Studio) agar kamera aktif 100%.
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant text-center">
            Pilih contoh uji cepat di bawah atau ketik kode manual:
          </p>

          {/* Quick Sample Barcode Test Buttons (Handy for Laptops or Iframe Sandboxes) */}
          <div className="flex flex-wrap gap-1.5 justify-center">
            {[
              { label: 'Beras 5kg', code: '8998866200011' },
              { label: 'Minyak Bimoli', code: '8999999100012' },
              { label: 'Susu Kental', code: '8991388102319' },
              { label: 'Indomie', code: '8996001302011' },
              { label: 'Teh Botol', code: '8996001401021' },
            ].map((sample) => (
              <button
                key={sample.code}
                type="button"
                onClick={() => {
                  onDetected(sample.code);
                  onClose();
                }}
                className="px-2.5 py-1 rounded-sm bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-label text-[11px] cursor-pointer"
              >
                Scan {sample.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-xs">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Ketik barcode (mis: 8998866200011)"
              className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-body-sm text-light-on-surface focus:border-emerald-brand focus:outline-none tabular-nums"
            />
            <button
              type="submit"
              className="px-gutter-md py-gutter-sm rounded bg-emerald-600 hover:bg-emerald-700 text-white font-label text-label-md whitespace-nowrap cursor-pointer min-h-[40px]"
            >
              Pakai Kode
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
