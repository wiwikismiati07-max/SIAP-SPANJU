import React, { useRef, useState, useEffect } from 'react';
import { PenTool, RotateCcw, Check, X, ShieldAlert } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface BKSignaturePadModalProps {
  isOpen: boolean;
  title: string;
  signerName: string;
  signerRole: 'sasaran' | 'pelaksana';
  onClose: () => void;
  onSave: (signatureUrl: string) => Promise<void> | void;
}

export default function BKSignaturePadModal({
  isOpen,
  title,
  signerName,
  signerRole,
  onClose,
  onSave,
}: BKSignaturePadModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setHasInk(false);
    setSaving(false);
    setErrorMsg(null);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssWidth = 520;
    const cssHeight = 200;
    canvas.width = cssWidth * dpr;
    canvas.height = cssHeight * dpr;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssWidth, cssHeight);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const getRelativePoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = 520 / rect.width;
    const scaleY = 200 / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const pt = getRelativePoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.3, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
    }
    setHasInk(true);
    setErrorMsg(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !lastPointRef.current) return;

    const pt = getRelativePoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, 520, 200);
    }
    setHasInk(false);
    setErrorMsg(null);
  };

  const exportTrimmedPng = (): Promise<{ blob: Blob | null; dataUrl: string }> => {
    return new Promise((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        resolve({ blob: null, dataUrl: '' });
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const fallback = canvas.toDataURL('image/png');
        resolve({ blob: null, dataUrl: fallback });
        return;
      }

      const { width, height } = canvas;
      const imgData = ctx.getImageData(0, 0, width, height).data;
      let minX = width;
      let minY = height;
      let maxX = 0;
      let maxY = 0;
      let found = false;

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const alpha = imgData[(y * width + x) * 4 + 3];
          if (alpha > 10) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            found = true;
          }
        }
      }

      const outCanvas = document.createElement('canvas');
      if (found) {
        const pad = 16;
        const cropX = Math.max(0, minX - pad);
        const cropY = Math.max(0, minY - pad);
        const cropW = Math.min(width - cropX, maxX - minX + pad * 2);
        const cropH = Math.min(height - cropY, maxY - minY + pad * 2);
        outCanvas.width = Math.max(120, cropW);
        outCanvas.height = Math.max(60, cropH);
        const outCtx = outCanvas.getContext('2d');
        if (outCtx) {
          const offsetX = Math.max(0, Math.floor((outCanvas.width - cropW) / 2));
          const offsetY = Math.max(0, Math.floor((outCanvas.height - cropH) / 2));
          outCtx.drawImage(canvas, cropX, cropY, cropW, cropH, offsetX, offsetY, cropW, cropH);
        }
      } else {
        outCanvas.width = width;
        outCanvas.height = height;
        outCanvas.getContext('2d')?.drawImage(canvas, 0, 0);
      }

      const dataUrl = outCanvas.toDataURL('image/png');
      outCanvas.toBlob((blob) => {
        resolve({ blob, dataUrl });
      }, 'image/png');
    });
  };

  const handleConfirmSave = async () => {
    if (!hasInk) {
      setErrorMsg('Silakan goreskan tanda tangan terlebih dahulu di kotak yang tersedia.');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg(null);
      const { blob, dataUrl } = await exportTrimmedPng();
      let finalUrl = dataUrl;

      if (supabase && blob) {
        try {
          const path = `ttd_ats/ttd_${signerRole}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.png`;
          const { error: upErr } = await supabase.storage
            .from('bukti_fisik')
            .upload(path, blob, { contentType: 'image/png', upsert: true });
          if (!upErr) {
            const { data: pub } = supabase.storage.from('bukti_fisik').getPublicUrl(path);
            if (pub?.publicUrl) {
              finalUrl = pub.publicUrl;
            }
          }
        } catch {
          // fallback to PNG dataUrl
        }
      }

      await onSave(finalUrl);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan tanda tangan elektronik.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/20">
              <PenTool size={18} />
            </div>
            <div>
              <h4 className="text-sm font-black leading-tight">{title}</h4>
              <p className="text-[11px] text-white/85 font-medium">
                Penandatangan: {signerName || (signerRole === 'sasaran' ? 'Sasaran' : 'Pelaksana')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Drawing Area */}
        <div className="p-5 space-y-4">
          <div className="relative rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 overflow-hidden">
            {!hasInk && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400 select-none">
                <PenTool size={22} className="mb-1.5 opacity-50" />
                <span className="text-xs font-semibold">
                  Goreskan tanda tangan di sini (mouse / layar sentuh)
                </span>
              </div>
            )}
            <div className="pointer-events-none absolute left-6 right-6 bottom-7 border-b border-slate-300/80" />
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-48 sm:h-52 touch-none cursor-crosshair block relative z-10"
            />
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <ShieldAlert size={16} className="text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-snug">
              <strong>Permanen:</strong> Setelah disimpan, tanda tangan elektronik ini tersimpan permanen dan terkunci. Hanya <strong>Operator / Admin</strong> yang berwenang menghapusnya.
            </p>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleClear}
              disabled={saving}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw size={14} />
              <span>Ulangi</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmSave}
                disabled={saving || !hasInk}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-md shadow-blue-200 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              >
                <Check size={15} />
                <span>{saving ? 'Menyimpan...' : 'Simpan Tanda Tangan'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
