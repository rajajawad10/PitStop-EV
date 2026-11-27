"use client";

import { useCallback, useEffect, useState } from "react";

type OpStat = {
  id: string;
  name: string;
  email: string;
  total: number;
  completed: number;
  stopped: number;
  closed: number;
};

type HistoryRow = {
  id: string;
  operator: { id: string; name: string; email: string } | null;
  chargerCode: string;
  carModel: string;
  ownerName: string;
  phone: string;
  initialPct: number;
  finalPct: number;
  finalStatus: "COMPLETED" | "STOPPED" | "CLOSED";
  startedAt: string;
  endedAt: string | null;
};

type HistoryPayload = {
  operators: OpStat[];
  sessions: HistoryRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

const RANGES = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 days" },
  { id: "all", label: "All time" },
] as const;

export function OperatorHistory() {
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("today");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<HistoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      range,
      page: String(page),
      pageSize: "50",
    });
    if (q.trim()) params.set("q", q.trim());
    try {
      const res = await fetch(`/api/sessions/history?${params}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Failed to load history");
        setData(null);
        return;
      }
      setData(await res.json());
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }, [range, page, q]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-[12px] uppercase tracking-wide text-[var(--muted)]">
            Date range
          </label>
          <div className="flex gap-1">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setRange(r.id);
                  setPage(1);
                }}
                className={`h-10 border px-3 font-display text-xs font-bold uppercase tracking-wide ${
                  range === r.id
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on)]"
                    : "border-[var(--line)] bg-transparent text-[var(--muted)]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="min-w-[220px] flex-1">
          <label className="mb-1 block text-[12px] uppercase tracking-wide text-[var(--muted)]">
            Search
          </label>
          <input
            className="input-field h-10"
            type="search"
            placeholder="Operator, charger, car, phone…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {error && <p className="mb-3 text-sm text-[var(--danger)]">{error}</p>}
      {loading && !data && (
        <p className="text-[var(--muted)]">Loading charging history…</p>
      )}

      {data && (
        <>
          <h3 className="font-display mb-2 text-sm tracking-wide">
            Operator summary
          </h3>
          <div className="mb-5 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
            {data.operators.length === 0 && (
              <div className="border border-[var(--line)] p-3 text-sm text-[var(--muted)]">
                No charged cars in this range yet.
              </div>
            )}
            {data.operators.map((op) => (
              <div
                key={op.id || op.email}
                className="border-[3px] border-[#111] bg-[#EFEFEF] p-3 text-[#111]"
              >
                <div className="font-display text-sm font-bold">{op.name}</div>
                <div className="truncate text-[11px] text-[#555]">{op.email}</div>
                <div className="font-display mt-2 text-2xl font-bold text-[#0A9D00]">
                  {op.total}
                </div>
                <div className="text-[11px] uppercase tracking-wide text-[#555]">
                  Cars charged
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[11px]">
                  <div className="border border-[#0A9D00] bg-[#E8F7E8] p-1">
                    <b>{op.completed}</b>
                    <div>Done</div>
                  </div>
                  <div className="border border-[#E5001F] bg-[#FFE9EC] p-1">
                    <b>{op.stopped}</b>
                    <div>Stop</div>
                  </div>
                  <div className="border border-[#8A8A8A] bg-white p-1">
                    <b>{op.closed}</b>
                    <div>Close</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <h3 className="font-display mb-2 text-sm tracking-wide">
            Detailed charging history
          </h3>
          <div className="card-panel overflow-x-auto p-0">
            <table className="w-full min-w-[860px] border-collapse">
              <thead>
                <tr>
                  {[
                    "Operator",
                    "Charger",
                    "Car / Owner",
                    "Start → Final",
                    "Status",
                    "Started",
                    "Ended",
                  ].map((h) => (
                    <th
                      key={h}
                      className="border-b border-[var(--line)] px-3 py-2.5 text-left text-xs font-medium uppercase tracking-widest text-[var(--accent)]"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.sessions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-3 py-4 text-[var(--muted)]">
                      No sessions match this filter.
                    </td>
                  </tr>
                )}
                {data.sessions.map((row) => (
                  <tr key={row.id} className="border-t border-[var(--line)]">
                    <td className="px-3 py-2.5 text-sm">
                      <div className="font-semibold">
                        {row.operator?.name || "Unassigned"}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {row.operator?.email || "—"}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-display text-sm font-bold text-[var(--accent)]">
                      {row.chargerCode}
                    </td>
                    <td className="px-3 py-2.5 text-sm">
                      <div>{row.carModel}</div>
                      <div className="text-[12px]">
                        {row.ownerName} · {row.phone}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-display text-sm">
                      {row.initialPct}% → {row.finalPct}%
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block border px-2 py-0.5 text-[11px] font-bold uppercase ${
                          row.finalStatus === "COMPLETED"
                            ? "border-[#0A9D00] text-[#0A9D00]"
                            : row.finalStatus === "STOPPED"
                              ? "border-[#E5001F] text-[#E5001F]"
                              : "border-[#8A8A8A] text-[#555]"
                        }`}
                      >
                        {row.finalStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[12px]">
                      {new Date(row.startedAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-[12px]">
                      {row.endedAt
                        ? new Date(row.endedAt).toLocaleString()
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="text-[13px] text-[var(--muted)]">
              {data.pagination.total} session
              {data.pagination.total === 1 ? "" : "s"}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-ghost h-9 w-auto px-3 disabled:opacity-40"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </button>
              <span className="flex h-9 items-center px-2 font-display text-xs">
                {data.pagination.page} / {data.pagination.totalPages}
              </span>
              <button
                type="button"
                className="btn-ghost h-9 w-auto px-3 disabled:opacity-40"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
