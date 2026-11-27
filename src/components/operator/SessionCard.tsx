"use client";

import { useState } from "react";
import { ago, waLink, waTemplate } from "@/lib/utils";
import type { SessionDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  session: SessionDTO;
  freeChargers: { code: string }[];
  onRefresh: () => void;
};

export function SessionCard({ session: s, freeChargers, onRefresh }: Props) {
  const [pct, setPct] = useState("");
  const [msg, setMsg] = useState("");
  const [moveTo, setMoveTo] = useState("");
  const [customCharger, setCustomCharger] = useState("");
  const [err, setErr] = useState("");

  const wait = s.status === "PENDING";
  const full = s.status === "FULL";
  const paused = s.status === "PAUSED";
  const cls = wait ? "st-grey" : full ? "st-green" : paused ? "st-red" : "st-orange";
  const lastReply = [...s.messages].reverse().find((m) => m.sender === "CUSTOMER");
  const lastOp = [...s.messages].reverse().find((m) => m.sender === "OPERATOR");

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

  async function sendWa(asIssue = false) {
    const text = msg.trim();
    if (!text) {
      setErr("Type a message for the car owner first.");
      return;
    }
    const data = await api(`/api/sessions/${s.id}/message`, { text, asIssue });
    if (data) {
      window.open(waLink(s.customer.phone, text), "_blank");
      setMsg("");
    }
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
    if (data) {
      window.open(waLink(s.customer.phone, data.waText || text), "_blank");
      setMsg("");
    }
  }

  async function move() {
    const code = (moveTo === "__o" ? customCharger : moveTo).toUpperCase().trim();
    if (!code) {
      setErr("Select or type the new charger first.");
      return;
    }
    await api(`/api/sessions/${s.id}/move`, { chargerCode: code });
  }

  const fullWa =
    lastOp?.type === "FULL"
      ? lastOp.text
      : waTemplate("full", {
          name: s.customer.name,
          model: s.customer.carModel,
          charger: s.charger.code,
          pct: s.currentPct,
        });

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

      {lastReply && (
        <div className="my-1.5 border border-[var(--sc)] bg-white px-2 py-1.5 text-[13px] font-semibold text-[#111]">
          <span className="font-bold text-[#0A9D00]">Car owner:</span>{" "}
          <b>{lastReply.text}</b>
          <div className="mt-0.5 text-[11px] font-normal text-[#555]">
            {ago(lastReply.createdAt)}
          </div>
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
        <>
          <div className="mt-2 border-t border-black/15 pt-2">
            <div className="text-[#555]">Car is full. Send the car owner a WhatsApp message.</div>
            <a
              className="mt-2 block bg-[#0A9D00] px-2 py-2.5 text-center font-display text-xs font-bold uppercase tracking-wide text-white no-underline"
              href={waLink(s.customer.phone, fullWa)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Send WhatsApp to the car owner
            </a>
          </div>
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
              onClick={() => sendWa(false)}
            >
              Send WhatsApp message
            </button>
          </div>
          <div className="mt-2 border-t border-black/15 pt-2">
            <button
              type="button"
              className="h-10 w-full border border-[#111] bg-transparent font-display text-[13px] font-bold uppercase text-[#111]"
              onClick={() => api(`/api/sessions/${s.id}/close`)}
            >
              Car has left: close
            </button>
          </div>
        </>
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
              onClick={() => sendWa(false)}
            >
              Send WhatsApp to the car owner
            </button>
            {!paused && (
              <button
                type="button"
                className="mt-1.5 h-10 w-full border border-[#E5001F] bg-transparent font-display text-[13px] font-bold uppercase text-[#E5001F]"
                onClick={() => sendWa(true)}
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
