"use client";

import { useEffect, useState } from "react";
import { ago, waTemplate } from "@/lib/utils";
import { carOwnerUrl } from "@/lib/car-url";
import { qrDataUrl } from "@/lib/qr";
import type { SessionDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  session: SessionDTO;
  freeChargers: { code: string }[];
  onRefresh: () => void;
};

function stripPrefix(text: string) {
  const P = "Pitstop EV Club:";
  const t = text.trim();
  return t.startsWith(P) ? t.slice(P.length).trim() : t;
}

export function SessionCard({ session: s, freeChargers, onRefresh }: Props) {
  const [pct, setPct] = useState("");
  const [msg, setMsg] = useState("");
  const [moveTo, setMoveTo] = useState("");
  const [customCharger, setCustomCharger] = useState("");
  const [err, setErr] = useState("");
  const [qrSrc, setQrSrc] = useState("");
  const [showQr, setShowQr] = useState(false);

  const wait = s.status === "PENDING";
  const full = s.status === "FULL";
  const paused = s.status === "PAUSED";
  const cls = wait ? "st-grey" : full ? "st-green" : paused ? "st-red" : "st-orange";
  const carUrl = carOwnerUrl(s.id);

  useEffect(() => {
    let cancelled = false;
    qrDataUrl(carUrl, { width: 220, margin: 1 }).then((url) => {
      if (!cancelled) setQrSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [carUrl]);

  async function api(path: string, body?: unknown) {
    setErr("");
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(data.error || "Action failed");
      return null;
    }
    onRefresh();
    return data;
  }

  async function start() {
    const v = parseInt(pct, 10);
    if (!(v >= 0 && v <= 99)) {
      setErr("Select or type the battery % (0 to 99) first.");
      return;
    }
    await api(`/api/sessions/${s.id}/start`, { pct: v });
  }

  async function updatePct() {
    const v = parseInt(pct, 10);
    if (!(v >= 0 && v <= 100)) {
      setErr("Select or type a % from 0 to 100.");
      return;
    }
    await api(`/api/sessions/${s.id}/pct`, { pct: v });
    setPct("");
  }

  async function stopCharging() {
    if (!window.confirm(`Stop charging for ${s.charger.code}?`)) return;
    await api(`/api/sessions/${s.id}/stop`);
  }

  async function sendInApp(asIssue = false, fallbackText?: string) {
    const text = msg.trim() || fallbackText || "";
    if (!text) {
      setErr("Type a message for the car owner first.");
      return;
    }
    const data = await api(`/api/sessions/${s.id}/message`, { text, asIssue });
    if (data) setMsg("");
  }

  async function resume() {
    const text =
      msg.trim() ||
      waTemplate("resume", {
        model: s.customer.carModel,
        charger: s.charger.code,
        pct: s.currentPct,
      });
    const data = await api(`/api/sessions/${s.id}/resume`, { text });
    if (data) setMsg("");
  }

  async function move() {
    const code = (moveTo === "__o" ? customCharger : moveTo).toUpperCase().trim();
    if (!code) {
      setErr("Select or type the new charger first.");
      return;
    }
    await api(`/api/sessions/${s.id}/move`, { chargerCode: code });
  }

  const fullDefault = waTemplate("full", {
    name: s.customer.name,
    model: s.customer.carModel,
    charger: s.charger.code,
    pct: s.currentPct,
  });

  const recentMessages = s.messages.slice(-4);

  return (
    <div className={cn("sc-card", cls, paused && "blink-red")} data-id={s.id}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="font-display text-base font-bold">{s.charger.code}</div>
        <div className="text-[13px] font-semibold">{s.customer.carModel}</div>
      </div>
      {s.customer.name && (
        <div className="text-sm font-semibold">{s.customer.name}</div>
      )}
      <div className="text-[var(--muted)]" style={{ color: "#555" }}>
        {s.customer.phone}
      </div>

      {!wait && (
        <div className="mt-2 flex items-start gap-2">
          <button
            type="button"
            className="border border-[#111] bg-white px-2 py-1 text-[11px] font-bold uppercase text-[#111]"
            onClick={() => setShowQr((v) => !v)}
          >
            {showQr ? "Hide owner QR" : "Owner QR"}
          </button>
          <a
            href={carUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-[#0A9D00] underline"
          >
            Open car owner page
          </a>
        </div>
      )}
      {showQr && qrSrc && (
        <div className="mt-2 border-2 border-[#111] bg-white p-2 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrSrc} alt="Car owner QR" className="mx-auto h-[140px] w-[140px]" />
          <div className="mt-1 text-[10px] font-bold uppercase tracking-wide text-[#111]">
            Scan for live status &amp; chat
          </div>
        </div>
      )}

      {recentMessages.length > 0 && (
        <div className="my-2 max-h-[120px] space-y-1.5 overflow-y-auto border border-black/15 bg-white p-1.5">
          {recentMessages.map((m) => (
            <div key={m.id} className="border border-[var(--sc)] px-2 py-1 text-[12px] text-[#111]">
              <span
                className={`font-bold ${
                  m.sender === "CUSTOMER" ? "text-[#0A9D00]" : "text-[#555]"
                }`}
              >
                {m.sender === "CUSTOMER" ? "Car owner:" : "You:"}
              </span>{" "}
              <b>{stripPrefix(m.text)}</b>
              <div className="text-[10px] font-normal text-[#555]">{ago(m.createdAt)}</div>
            </div>
          ))}
        </div>
      )}

      {wait ? (
        <div className="my-1 text-[15px] text-[#555]">Not started</div>
      ) : (
        <>
          <div className="font-display my-1 text-[26px] font-bold text-[#0A9D00]">
            {s.currentPct}%
          </div>
          <div className="my-1 h-1.5 overflow-hidden bg-black/10">
            <i
              className="block h-full bg-[#0A9D00]"
              style={{ width: `${s.currentPct}%` }}
            />
          </div>
        </>
      )}

      {wait && (
        <div className="mt-2 border-t border-black/15 pt-2">
          <div className="flex gap-1.5">
            <input
              type="number"
              min={0}
              max={99}
              inputMode="numeric"
              placeholder="Type %"
              className="h-10 w-full border border-[#8A8A8A] bg-white px-2.5 font-bold text-[#0A9D00]"
              value={pct}
              onChange={(e) => setPct(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && start()}
            />
            <button
              type="button"
              className="h-10 shrink-0 bg-[#111] px-3.5 font-display text-[13px] font-bold uppercase text-white"
              onClick={start}
            >
              Start
            </button>
          </div>
          <button
            type="button"
            className="mt-1.5 h-8 w-full border border-[#111] bg-transparent text-xs font-bold uppercase text-[#111]"
            onClick={() => api(`/api/sessions/${s.id}/cancel`)}
          >
            Cancel
          </button>
        </div>
      )}

      {full && (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-gray-200 pt-3">
          <label className="text-xs font-medium uppercase tracking-wider text-gray-500">
            Message to the car owner
          </label>
          <textarea
            rows={3}
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            placeholder="Type your own message here"
            className="w-full border border-green-600 bg-white p-2.5 text-sm text-gray-800 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => sendInApp(false, fullDefault)}
            className="w-full bg-[#008A00] px-3 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#007000]"
          >
            Send WhatsApp message
          </button>
          <button
            type="button"
            onClick={() => api(`/api/sessions/${s.id}/close`)}
            className="w-full border border-gray-800 bg-transparent px-3 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-gray-900 transition-colors hover:bg-gray-100"
          >
            Car has left: close
          </button>
        </div>
      )}

      {!wait && !full && (
        <>
          {!paused && (
            <div className="mt-2 border-t border-black/15 pt-2">
              <div className="flex w-full items-center justify-between gap-3">
                <div className="flex flex-1 flex-col gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    inputMode="numeric"
                    placeholder="Type %"
                    className="w-full border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-[#0A9D00] focus:outline-none"
                    value={pct}
                    onChange={(e) => setPct(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && updatePct()}
                  />
                  <button
                    type="button"
                    className="w-full bg-[#008A00] px-3 py-2 font-display text-sm font-bold uppercase tracking-wider text-white hover:bg-[#007000]"
                    onClick={updatePct}
                  >
                    Enter
                  </button>
                </div>
                <button
                  type="button"
                  onClick={stopCharging}
                  aria-label="Emergency Stop"
                  className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#1c1c1c] p-1.5 shadow-[0_6px_12px_rgba(0,0,0,0.35)] transition-transform active:scale-95"
                >
                  <span
                    className="flex h-full w-full items-center justify-center rounded-full font-sans text-sm font-extrabold tracking-wider text-white shadow-inner"
                    style={{
                      background:
                        "radial-gradient(circle at 35% 25%, #ff6b6b 0%, #e51c1c 45%, #9e0000 100%)",
                      boxShadow:
                        "inset 0 3px 6px rgba(255,255,255,0.6), inset 0 -4px 8px rgba(0,0,0,0.5)",
                    }}
                  >
                    STOP
                  </span>
                </button>
              </div>
            </div>
          )}
          <div className="mt-2 border-t border-black/15 pt-2">
            <div className="mb-2 text-xs uppercase tracking-wide text-[#555]">
              Message to the car owner
            </div>
            <textarea
              className="min-h-[56px] w-full border border-[#bbb] bg-white p-2.5 text-xs text-[#111]"
              placeholder="Type your own message here"
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
            />
            <button
              type="button"
              className="mt-1.5 h-10 w-full bg-[#0A9D00] font-display text-[13px] font-bold uppercase text-white"
              onClick={() => sendInApp(false)}
            >
              Send WhatsApp message
            </button>
            {!paused && (
              <button
                type="button"
                className="mt-1.5 h-10 w-full border border-[#E5001F] bg-transparent font-display text-[13px] font-bold uppercase text-[#E5001F]"
                onClick={() => sendInApp(true)}
              >
                Report issue
              </button>
            )}
            {paused && (
              <button
                type="button"
                className="mt-1.5 h-10 w-full bg-[#FF8A00] font-display text-[13px] font-bold uppercase text-white"
                onClick={resume}
              >
                Resume charging
              </button>
            )}
          </div>
        </>
      )}

      {!full && (
        <div className="mt-2 border-t border-black/15 pt-2">
          <div className="mb-2 text-xs uppercase tracking-wide text-[#555]">
            Move to another charger
          </div>
          <div className="flex gap-1.5">
            <select
              className="h-10 min-w-0 flex-1 border border-[#bbb] bg-white px-2 text-[#111]"
              value={moveTo}
              onChange={(e) => setMoveTo(e.target.value)}
            >
              <option value="">Select charger</option>
              {freeChargers.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
              <option value="__o">Other (type it)</option>
            </select>
            <button
              type="button"
              className="h-10 shrink-0 bg-[#0A9D00] px-3.5 font-display text-[13px] font-bold uppercase text-white"
              onClick={move}
            >
              Move
            </button>
          </div>
          {moveTo === "__o" && (
            <input
              className="mt-1.5 h-10 w-full border border-[#bbb] bg-white px-2 text-[#111]"
              placeholder="e.g. PS02-C1"
              value={customCharger}
              onChange={(e) => setCustomCharger(e.target.value)}
            />
          )}
        </div>
      )}

      {err && <div className="mt-1 text-xs text-[#E5001F]">{err}</div>}
    </div>
  );
}
