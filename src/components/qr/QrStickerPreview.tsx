"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Printer, X } from "lucide-react";
import JSZip from "jszip";
import {
  canvasToBlob,
  chargerScanUrl,
  downloadCanvasPng,
  qrDataUrl,
  renderStickerCanvas,
} from "@/lib/qr";

type ChargerLite = { code: string; stationCode?: string };

type Props = {
  charger: ChargerLite;
  stationChargers?: ChargerLite[];
  onClose: () => void;
};

export function QrStickerModal({ charger, stationChargers = [], onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const scanUrl = chargerScanUrl(charger.code);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const canvas = await renderStickerCanvas(charger.code);
        if (cancelled) return;
        if (canvasRef.current) {
          const ctx = canvasRef.current.getContext("2d")!;
          canvasRef.current.width = canvas.width;
          canvasRef.current.height = canvas.height;
          ctx.drawImage(canvas, 0, 0);
        }
        setPreviewUrl(canvas.toDataURL("image/png"));
      } catch (e) {
        console.error(e);
        setErr("Failed to render sticker preview.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [charger.code]);

  async function downloadOne() {
    setBusy(true);
    try {
      const canvas = await renderStickerCanvas(charger.code);
      downloadCanvasPng(canvas, `pitstop-${charger.code}-sticker.png`);
    } finally {
      setBusy(false);
    }
  }

  async function downloadAllZip() {
    const list = stationChargers.length ? stationChargers : [charger];
    setBusy(true);
    setErr("");
    try {
      const zip = new JSZip();
      for (const c of list) {
        const canvas = await renderStickerCanvas(c.code);
        const blob = await canvasToBlob(canvas);
        zip.file(`pitstop-${c.code}-sticker.png`, blob);
      }
      const out = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(out);
      const station = charger.stationCode || charger.code.split("-")[0];
      a.download = `pitstop-${station}-qr-stickers.zip`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      console.error(e);
      setErr("ZIP download failed.");
    } finally {
      setBusy(false);
    }
  }

  function printSheet() {
    const list = stationChargers.length ? stationChargers : [charger];
    const w = window.open("", "_blank", "noopener,noreferrer");
    if (!w) {
      setErr("Allow pop-ups to open the print sheet.");
      return;
    }
    setBusy(true);
    Promise.all(
      list.map(async (c) => {
        const canvas = await renderStickerCanvas(c.code);
        return { code: c.code, url: canvas.toDataURL("image/png") };
      })
    )
      .then((items) => {
        w.document.write(`<!doctype html><html><head><title>Pitstop QR Stickers</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { margin: 0; font-family: system-ui, sans-serif; }
  h1 { font-family: Orbitron, system-ui, sans-serif; font-size: 18px; text-align: center; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm; }
  .card { break-inside: avoid; page-break-inside: avoid; border: 2px solid #111; padding: 4mm; text-align: center; }
  .card img { width: 100%; height: auto; }
  .code { font-family: Orbitron, system-ui, sans-serif; font-weight: 900; font-size: 16px; margin-top: 4px; }
  @media print { .noprint { display: none; } }
</style>
<link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@700;900&display=swap" rel="stylesheet">
</head><body>
<button class="noprint" onclick="window.print()" style="margin:12px;padding:10px 16px;font-weight:700">Print A4 sheet</button>
<h1>PITSTOP EV CLUB — Charger QR Stickers</h1>
<div class="grid">
${items
  .map(
    (i) =>
      `<div class="card"><img src="${i.url}" alt="${i.code}"/><div class="code">${i.code}</div></div>`
  )
  .join("")}
</div>
<script>setTimeout(function(){window.print()},400)</script>
</body></html>`);
        w.document.close();
      })
      .catch(() => setErr("Print sheet failed."))
      .finally(() => setBusy(false));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[95vh] w-full max-w-lg overflow-y-auto border-2 border-[var(--accent)] bg-[var(--card)] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold tracking-wide">
              QR Sticker — {charger.code}
            </h3>
            <p className="mt-1 break-all text-xs text-[var(--muted)]">{scanUrl}</p>
          </div>
          <button
            type="button"
            aria-label="Close"
            className="border border-[var(--line)] p-2 text-[var(--muted)]"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="border border-[var(--line)] bg-white p-2">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={`Sticker ${charger.code}`}
              className="mx-auto max-h-[55vh] w-auto"
            />
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-[var(--muted)]">
              Rendering sticker…
            </div>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {err && <p className="mt-2 text-sm text-[var(--danger)]">{err}</p>}

        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            className="btn-primary flex items-center justify-center gap-2"
            disabled={busy}
            onClick={downloadOne}
          >
            <Download size={16} />
            Download PNG Sticker (1080×1350)
          </button>
          <button
            type="button"
            className="btn-ghost flex items-center justify-center gap-2"
            disabled={busy}
            onClick={downloadAllZip}
          >
            <Download size={16} />
            Download All Station QRs (ZIP)
          </button>
          <button
            type="button"
            className="btn-ghost flex items-center justify-center gap-2"
            disabled={busy}
            onClick={printSheet}
          >
            <Printer size={16} />
            Print A4 Sheet
          </button>
        </div>
      </div>
    </div>
  );
}

/** Compact QR tile for operator tablet modal */
export function QrTile({ code }: { code: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    qrDataUrl(chargerScanUrl(code), { width: 280 }).then(setSrc);
  }, [code]);
  return (
    <div className="flex flex-col items-center border-2 border-[#111] bg-white p-3 text-[#111]">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={code} className="h-[140px] w-[140px]" />
      ) : (
        <div className="flex h-[140px] w-[140px] items-center justify-center text-xs text-[#555]">
          …
        </div>
      )}
      <div className="font-display mt-2 text-sm font-bold">{code}</div>
      <div className="mt-0.5 text-[10px] uppercase tracking-wide text-[#555]">
        Scan to check in
      </div>
    </div>
  );
}
