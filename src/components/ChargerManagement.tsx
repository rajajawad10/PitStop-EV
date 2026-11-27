"use client";

import { useCallback, useEffect, useState } from "react";
import { QrCode, Plus, Power } from "lucide-react";
import { QrStickerModal } from "./qr/QrStickerPreview";

type ChargerRow = {
  id: string;
  code: string;
  status: string;
  effectiveStatus: string;
  occupied: boolean;
  stationId: string;
  stationCode: string;
  stationName: string;
};

type Station = { id: string; code: string; name: string };

export function ChargerManagement({
  stations,
  defaultStationCode = "",
}: {
  stations: Station[];
  defaultStationCode?: string;
}) {
  const [stationFilter, setStationFilter] = useState(defaultStationCode);
  const [chargers, setChargers] = useState<ChargerRow[]>([]);
  const [newCode, setNewCode] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [sticker, setSticker] = useState<ChargerRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (stationFilter) params.set("station", stationFilter);
    const res = await fetch(`/api/chargers?${params}`);
    if (res.ok) setChargers(await res.json());
  }, [stationFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function addCharger() {
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      const stationCode =
        stationFilter ||
        stations[0]?.code ||
        newCode.split("-")[0] ||
        "";
      const res = await fetch("/api/chargers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode.trim() || stationCode,
          stationCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to add charger.");
        return;
      }
      setMsg(`Added ${data.code}`);
      setNewCode("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(c: ChargerRow) {
    if (c.occupied) {
      setErr(`Cannot change status while ${c.code} is occupied.`);
      return;
    }
    setErr("");
    const next = c.status === "OFFLINE" ? "AVAILABLE" : "OFFLINE";
    const res = await fetch(`/api/chargers/${encodeURIComponent(c.code)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Update failed.");
      return;
    }
    await load();
  }

  const stationChargers = chargers.filter((c) =>
    sticker ? c.stationCode === sticker.stationCode : true
  );

  return (
    <div className="card-panel mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base tracking-wide">Charger management</h3>
        {stations.length > 1 && (
          <select
            className="input-field h-10 max-w-[220px]"
            value={stationFilter}
            onChange={(e) => setStationFilter(e.target.value)}
          >
            <option value="">All stations</option>
            {stations.map((s) => (
              <option key={s.id} value={s.code}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <input
          className="input-field h-10 min-w-[160px] flex-1"
          placeholder="e.g. PS01-C3 (blank = next)"
          value={newCode}
          onChange={(e) => setNewCode(e.target.value.toUpperCase())}
        />
        <button
          type="button"
          className="btn-primary flex h-10 w-auto items-center gap-2 px-4"
          disabled={busy}
          onClick={addCharger}
        >
          <Plus size={16} /> Add charger
        </button>
      </div>
      {msg && <p className="mb-2 text-sm text-[var(--accent)]">{msg}</p>}
      {err && <p className="mb-2 text-sm text-[var(--danger)]">{err}</p>}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse">
          <thead>
            <tr>
              {["Code", "Station", "Status", "Actions"].map((h) => (
                <th
                  key={h}
                  className="px-3 py-2 text-left text-xs font-medium uppercase tracking-widest text-[var(--accent)]"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chargers.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-3 text-[var(--muted)]">
                  No chargers yet.
                </td>
              </tr>
            )}
            {chargers.map((c) => (
              <tr key={c.id} className="border-t border-[var(--line)]">
                <td className="px-3 py-2.5">
                  <b className="font-display text-[var(--accent)]">{c.code}</b>
                </td>
                <td className="px-3 py-2.5">{c.stationCode}</td>
                <td className="px-3 py-2.5">
                  <span
                    className={`inline-block border px-2 py-0.5 text-[11px] uppercase tracking-wide ${
                      c.occupied
                        ? "border-[var(--warning)] text-[var(--warning)]"
                        : c.status === "OFFLINE"
                          ? "border-[var(--danger)] text-[var(--danger)]"
                          : "border-[var(--accent)] text-[var(--accent)]"
                    }`}
                  >
                    {c.occupied ? "OCCUPIED" : c.status}
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="inline-flex h-9 items-center gap-1 border border-[var(--accent)] bg-transparent px-2.5 text-xs font-bold uppercase text-[var(--accent)]"
                      onClick={() => setSticker(c)}
                    >
                      <QrCode size={14} /> QR Sticker
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-9 items-center gap-1 border border-[var(--line)] bg-transparent px-2.5 text-xs font-bold uppercase text-[var(--text)] disabled:opacity-50"
                      disabled={c.occupied}
                      onClick={() => toggleStatus(c)}
                      title={
                        c.status === "OFFLINE"
                          ? "Set AVAILABLE"
                          : "Set OFFLINE (maintenance)"
                      }
                    >
                      <Power size={14} />
                      {c.status === "OFFLINE" ? "Online" : "Offline"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sticker && (
        <QrStickerModal
          charger={{ code: sticker.code, stationCode: sticker.stationCode }}
          stationChargers={stationChargers.map((c) => ({
            code: c.code,
            stationCode: c.stationCode,
          }))}
          onClose={() => setSticker(null)}
        />
      )}
    </div>
  );
}
