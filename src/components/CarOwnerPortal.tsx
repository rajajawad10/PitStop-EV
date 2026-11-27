"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "./Logo";
import { ProgressRing } from "./ProgressRing";
import { getSocket } from "@/lib/socket-client";
import { DEVICE_STORAGE_KEY } from "@/lib/session-token";
import { ago, estimateTimeLeft, formatTime } from "@/lib/utils";
import type { SessionDTO } from "@/lib/types";

function stripPrefix(text: string) {
  const P = "Pitstop EV Club:";
  const t = text.trim();
  return t.startsWith(P) ? t.slice(P.length).trim() : t;
}

function statusLabel(s: SessionDTO) {
  if (s.isStopped) return "Stopped";
  if (s.status === "PENDING") return "Waiting for operator";
  if (s.status === "FULL") return "Completed";
  if (s.status === "PAUSED") return "Paused";
  if (s.status === "CLOSED") return "Closed";
  return "Charging";
}

/** Dedicated Car Owner view — no operator/admin chrome. */
export function CarOwnerPortal({ sessionId }: { sessionId: string }) {
  const [session, setSession] = useState<SessionDTO | null>(null);
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [tick, setTick] = useState(0);
  const feedRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/sessions/${sessionId}`);
    if (!res.ok) {
      setError("This charging link is invalid or expired.");
      return;
    }
    const data = (await res.json()) as SessionDTO;
    setSession(data);
    setError("");
  }, [sessionId]);

  useEffect(() => {
    load();
    // Prefer socket when available; always poll as Vercel fallback
    let socketCleanup = () => {};
    try {
      const socket = getSocket();
      socket.emit("join:session", sessionId);
      const onUp = (payload: SessionDTO) => {
        if (payload.id === sessionId) setSession(payload);
      };
      socket.on("session:updated", onUp);
      socket.on("session:message", onUp);
      socket.on("session:moved", onUp);
      socketCleanup = () => {
        socket.off("session:updated", onUp);
        socket.off("session:message", onUp);
        socket.off("session:moved", onUp);
      };
    } catch {
      /* polling only */
    }
    const poll = setInterval(load, 2500);
    const tickTimer = setInterval(() => setTick((x) => x + 1), 15000);
    return () => {
      socketCleanup();
      clearInterval(poll);
      clearInterval(tickTimer);
    };
  }, [sessionId, load]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [session?.messages?.length]);

  async function sendReply() {
    const text = reply.trim();
    if (!text || !session) return;
    setSending(true);
    let token = "";
    try {
      const raw = localStorage.getItem(DEVICE_STORAGE_KEY);
      if (raw) token = JSON.parse(raw).token || "";
    } catch {
      /* ignore */
    }
    try {
      const res = await fetch(`/api/sessions/${sessionId}/message`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "x-device-token": token } : {}),
        },
        body: JSON.stringify({ text, sender: "CUSTOMER", deviceToken: token }),
      });
      if (res.ok) {
        const data = await res.json();
        setSession(data);
        setReply("");
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not send message.");
      }
    } finally {
      setSending(false);
    }
  }

  void tick;

  if (error && !session) {
    return (
      <Shell>
        <p className="text-[var(--danger)]">{error}</p>
      </Shell>
    );
  }

  if (!session) {
    return (
      <Shell>
        <p className="text-[var(--muted)]">Loading your charging status…</p>
      </Shell>
    );
  }

  const lastUpdate =
    session.pctHistory[session.pctHistory.length - 1]?.timestamp ||
    session.updatedAt;
  const timeLeft = estimateTimeLeft(
    session.pctHistory,
    session.status,
    session.isStopped,
    session.status === "PAUSED"
  );

  return (
    <Shell>
      <div className="mb-3 text-center text-[15px] leading-relaxed">
        {session.customer.name ? (
          <>
            Hi <b>{session.customer.name}</b>
          </>
        ) : (
          "Hi"
        )}
        — live updates from Pitstop EV Club.
      </div>

      <div className="card-panel card-glow text-center">
        <div className="font-display text-xl font-bold text-[var(--accent)]">
          {session.charger.code}
        </div>
        <div className="mt-1 text-sm font-semibold">{session.customer.carModel}</div>
        {session.customer.name && (
          <div className="mt-0.5 text-[13px] text-[var(--muted)]">
            {session.customer.name}
          </div>
        )}
      </div>

      <ProgressRing
        pct={session.currentPct}
        status={session.status}
        isStopped={session.isStopped}
      />

      <div className="card-panel text-center">
        <div className="text-xs uppercase tracking-wide text-[var(--muted)]">
          Status
        </div>
        <div className="font-display text-lg text-[var(--accent)]">
          {statusLabel(session)}
        </div>
        <div className="mt-2 text-xs text-[var(--muted)]">Time left (est.)</div>
        <div className="font-display text-xl text-[var(--accent)]">{timeLeft}</div>
        <div className="mt-2 text-[12px] text-[var(--muted)]">
          Last updated {formatTime(lastUpdate)} ({ago(lastUpdate)})
        </div>
      </div>

      <div className="card-panel">
        <div className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--accent)]">
          Messages with charging operator
        </div>
        <div
          ref={feedRef}
          className="mb-3 max-h-[220px] space-y-2 overflow-y-auto border border-[var(--line)] bg-[var(--bg)] p-2"
        >
          {session.messages.length === 0 && (
            <p className="text-[13px] text-[var(--muted)]">No messages yet.</p>
          )}
          {session.messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-none border px-2.5 py-2 text-[13px] ${
                m.sender === "OPERATOR"
                  ? "border-[var(--accent)] bg-white dark:bg-[#0c0f0c]"
                  : "ml-4 border-[var(--line)] bg-[var(--card)]"
              }`}
            >
              <div className="mb-0.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]">
                {m.sender === "OPERATOR" ? "Operator" : "You"}
              </div>
              <div className="text-[var(--text)]">
                {m.sender === "OPERATOR" ? stripPrefix(m.text) : m.text}
              </div>
              <div className="mt-1 text-[11px] text-[var(--muted)]">
                {ago(m.createdAt)}
              </div>
            </div>
          ))}
        </div>

        {(["PENDING", "ACTIVE", "PAUSED", "FULL"].includes(session.status) ||
          session.isStopped) && (
          <div className="flex gap-2">
            <input
              className="input-field min-w-0 flex-1"
              placeholder="Type a reply…"
              maxLength={200}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendReply()}
            />
            <button
              type="button"
              className="btn-primary w-auto px-4"
              disabled={sending || !reply.trim()}
              onClick={sendReply}
            >
              Send
            </button>
          </div>
        )}
        {error && <p className="mt-2 text-sm text-[var(--danger)]">{error}</p>}
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-screen max-w-[460px] p-[18px]">
      <div className="mb-3 flex items-center justify-between">
        <Logo compact />
        <span className="text-[11px] uppercase tracking-[0.2em] text-[var(--muted)]">
          Car owner
        </span>
      </div>
      <div className="flag-bar" />
      {children}
    </div>
  );
}
