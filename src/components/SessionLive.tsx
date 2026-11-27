"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "./Navbar";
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

export function SessionLive({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [session, setSession] = useState<SessionDTO | null>(null);
  const [reply, setReply] = useState("");
  const [replyMsg, setReplyMsg] = useState("");
  const [tick, setTick] = useState(0);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    let token = "";
    try {
      const raw = localStorage.getItem(DEVICE_STORAGE_KEY);
      if (raw) token = JSON.parse(raw).token || "";
    } catch {
      /* ignore */
    }
    const res = await fetch(`/api/sessions/${sessionId}`, {
      headers: token ? { "x-device-token": token } : {},
    });
    if (!res.ok) {
      setError("Session not found.");
      return;
    }
    const data = (await res.json()) as SessionDTO;
    if (data.status === "CLOSED" && !data.isStopped) {
      router.replace(`/check-in?c=${data.charger.code}`);
      return;
    }
    setSession(data);
  }, [sessionId, router]);

  useEffect(() => {
    load();
    const socket = getSocket();
    socket.emit("join:session", sessionId);
    const onUp = (payload: SessionDTO) => {
      if (payload.id === sessionId) setSession(payload);
    };
    const onClose = (payload: { id: string }) => {
      if (payload.id === sessionId) load();
    };
    socket.on("session:updated", onUp);
    socket.on("session:message", onUp);
    socket.on("session:moved", onUp);
    socket.on("session:closed", onClose);
    const t = setInterval(() => setTick((x) => x + 1), 15000);
    return () => {
      socket.off("session:updated", onUp);
      socket.off("session:message", onUp);
      socket.off("session:moved", onUp);
      socket.off("session:closed", onClose);
      clearInterval(t);
    };
  }, [sessionId, load]);

  async function sendReply() {
    const text = reply.trim();
    if (!text || !session) return;
    let token = "";
    try {
      const raw = localStorage.getItem(DEVICE_STORAGE_KEY);
      if (raw) token = JSON.parse(raw).token || "";
    } catch {
      /* ignore */
    }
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
      setReplyMsg(`You sent: “${text}”`);
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[460px] p-[18px]">
        <Navbar />
        <p className="text-[var(--danger)]">{error}</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-[460px] p-[18px]">
        <Navbar />
        <p className="text-[var(--muted)]">Loading…</p>
      </div>
    );
  }

  void tick;
  const lastOp = [...session.messages].reverse().find((m) => m.sender === "OPERATOR");
  const lastReply = [...session.messages].reverse().find((m) => m.sender === "CUSTOMER");
  const lastUpdate =
    session.pctHistory[session.pctHistory.length - 1]?.timestamp || session.updatedAt;
  const timeLeft = estimateTimeLeft(
    session.pctHistory,
    session.status,
    session.isStopped,
    session.status === "PAUSED"
  );

  return (
    <div className="mx-auto max-w-[460px] p-[18px]">
      <div className="mb-3.5 text-center text-[17px] leading-relaxed">
        {session.customer.name ? (
          <>
            Hi <b>{session.customer.name}</b>, the
          </>
        ) : (
          "The"
        )}{" "}
        operator will give you updates on your charging.
      </div>
      <Navbar />
      <ProgressRing
        pct={session.currentPct}
        status={session.status}
        isStopped={session.isStopped}
      />
      <div className="card-panel card-glow text-center">
        <div className="text-[var(--muted)]">Time left (est.)</div>
        <div className="font-display text-2xl text-[var(--accent)]">{timeLeft}</div>
      </div>
      <div className="mt-2.5 text-center text-[13px] text-[var(--muted)]">
        {session.status === "PENDING" ? "Submitted at " : "Last updated "}
        {formatTime(lastUpdate)} ({ago(lastUpdate)})
      </div>

      {lastOp && (
        <div
          className="mt-3.5 border px-3.5 py-3 text-sm"
          style={{
            borderColor: lastOp.type === "ISSUE" ? "var(--warning)" : "var(--accent)",
            color: lastOp.type === "ISSUE" ? "var(--warning)" : "var(--text)",
          }}
        >
          <div className="mb-1 text-xs font-bold tracking-wide text-[var(--accent)]">
            Message from charging operator
          </div>
          <b className="text-[var(--text)]">{stripPrefix(lastOp.text)}</b>
          <div className="mt-1.5 text-xs text-[var(--muted)]">{ago(lastOp.createdAt)}</div>
        </div>
      )}

      {lastOp && session.status !== "CLOSED" && (
        <div className="card-panel mt-3.5">
          <div className="mb-2 text-[var(--muted)]">Reply to the operator</div>
          <div className="flex gap-2">
            <input
              className="input-field min-w-0 flex-1"
              placeholder="Type a message"
              maxLength={200}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendReply()}
            />
            <button type="button" className="btn-primary w-auto px-4" onClick={sendReply}>
              Send
            </button>
          </div>
          <div className="mt-2 text-[13px] text-[var(--muted)]">
            {replyMsg ||
              (lastReply
                ? `You sent: “${lastReply.text}” (${ago(lastReply.createdAt)})`
                : "")}
          </div>
        </div>
      )}
    </div>
  );
}
