"use client";

import { X } from "lucide-react";
import { QrTile } from "./QrStickerPreview";

type Props = {
  chargers: { code: string; occupied?: boolean; status?: string }[];
  onClose: () => void;
};

export function OperatorQrModal({ chargers, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto border-2 border-[var(--accent)] bg-[var(--card)] p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold tracking-wide">
              Charger QRs
            </h3>
            <p className="text-[13px] text-[var(--muted)]">
              Walk-in customers can scan a code from this tablet.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            className="border border-[var(--line)] p-2"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {chargers.map((c) => (
            <div key={c.code} className="relative">
              <QrTile code={c.code} />
              {(c.occupied || c.status === "OFFLINE") && (
                <div
                  className={`mt-1 text-center text-[11px] font-bold uppercase ${
                    c.status === "OFFLINE" ? "text-[var(--danger)]" : "text-[var(--warning)]"
                  }`}
                >
                  {c.status === "OFFLINE" ? "Offline" : "Occupied"}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
