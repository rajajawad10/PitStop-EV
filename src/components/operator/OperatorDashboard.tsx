"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { QrCode } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { CountryCodePicker } from "@/components/CountryCodePicker";
import { OperatorQrModal } from "@/components/qr/OperatorQrModal";
import { SessionCard } from "./SessionCard";
import { OperatorHistory } from "./OperatorHistory";
import { getSocket } from "@/lib/socket-client";
import { CARS } from "@/lib/constants";
import type { SessionDTO } from "@/lib/types";

type ChargerRow = {
  code: string;
  occupied: boolean;
  status: string;
};

export function OperatorDashboard() {
  const { data: auth, status } = useSession();
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionDTO[]>([]);
  const [chargers, setChargers] = useState<ChargerRow[]>([]);
  const [name, setName] = useState("");
  const [local, setLocal] = useState("");
  const [dial, setDial] = useState("92");
  const [countryName, setCountryName] = useState("Pakistan");
  const [model, setModel] = useState("");
  const [chargerCode, setChargerCode] = useState("");
  const [customCharger, setCustomCharger] = useState("");
  const [pct, setPct] = useState("");
  const [error, setError] = useState("");
  const [walkOpen, setWalkOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [tab, setTab] = useState<"live" | "history">("live");

  const load = useCallback(async () => {
    const [sRes, cRes] = await Promise.all([
      fetch("/api/sessions"),
      fetch("/api/chargers"),
    ]);
    if (sRes.ok) setSessions(await sRes.json());
    if (cRes.ok) {
      const list = await cRes.json();
      setChargers(list);
      setChargerCode((prev) => {
        if (prev) return prev;
        const free = list.find((c: { occupied: boolean }) => !c.occupied);
        return free?.code || "";
      });
    }
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?callbackUrl=/operator");
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;
    const role = auth?.user?.role;
    if (role && !["OPERATOR", "ADMIN", "STATION_OWNER"].includes(role)) {
      router.replace("/login");
      return;
    }
    load();
    const socket = getSocket();
    socket.emit("join:operator");
    const refresh = () => load();
    socket.on("session:created", refresh);
    socket.on("session:updated", refresh);
    socket.on("session:message", refresh);
    socket.on("session:moved", refresh);
    socket.on("session:closed", refresh);
    // Fast polling fallback (Vercel has no persistent Socket.io)
    const poll = setInterval(refresh, 2500);
    return () => {
      socket.off("session:created", refresh);
      socket.off("session:updated", refresh);
      socket.off("session:message", refresh);
      socket.off("session:moved", refresh);
      socket.off("session:closed", refresh);
      clearInterval(poll);
    };
  }, [status, auth, load, router]);

  const freeChargers = chargers.filter(
    (c) => !c.occupied && c.status !== "OFFLINE"
  );

  async function addWalkIn() {
    setError("");
    const code = (chargerCode === "__o" ? customCharger : chargerCode)
      .toUpperCase()
      .trim();
    const res = await fetch("/api/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        dial,
        local,
        carModel: model,
        chargerCode: code,
        pct: parseInt(pct, 10),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed");
      return;
    }
    setName("");
    setLocal("");
    setPct("");
    setModel("");
    setChargerCode("");
    setWalkOpen(false);
    load();
  }

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-[1240px] p-[18px]">
        <Navbar hideTag />
        <p className="text-[var(--muted)]">Loading operator dashboard…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1240px] p-[18px]">
      <Navbar hideTag />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setTab("live")}
            className={`h-10 border px-4 font-display text-xs font-bold uppercase tracking-wide ${
              tab === "live"
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on)]"
                : "border-[var(--line)] bg-transparent text-[var(--muted)]"
            }`}
          >
            Live
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`h-10 border px-4 font-display text-xs font-bold uppercase tracking-wide ${
              tab === "history"
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on)]"
                : "border-[var(--line)] bg-transparent text-[var(--muted)]"
            }`}
          >
            History
          </button>
        </div>
        {tab === "live" && (
          <button
            type="button"
            className="inline-flex h-10 items-center gap-2 border border-[var(--accent)] bg-transparent px-3 font-display text-xs font-bold uppercase tracking-wide text-[var(--accent)]"
            onClick={() => setQrOpen(true)}
          >
            <QrCode size={16} /> Charger QRs
          </button>
        )}
      </div>
      {qrOpen && (
        <OperatorQrModal chargers={chargers} onClose={() => setQrOpen(false)} />
      )}

      {tab === "history" ? (
        <OperatorHistory />
      ) : (
      <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-3">
        {sessions.length === 0 && (
          <div className="col-span-full text-[var(--muted)]">
            No cars yet. A box appears here when a car owner checks in.
          </div>
        )}
        {sessions.map((s) => (
          <SessionCard
            key={s.id}
            session={s}
            freeChargers={freeChargers}
            onRefresh={load}
          />
        ))}
      </div>

      <details
        className="card-panel mt-[18px]"
        open={walkOpen}
        onToggle={(e) => setWalkOpen((e.target as HTMLDetailsElement).open)}
      >
        <summary className="font-display cursor-pointer text-[15px] tracking-wide">
          + Add a walk-in car
        </summary>
        <label className="mb-1.5 mt-3 block text-[13px] text-[var(--muted)]">
          Charger dock
        </label>
        <select
          className="input-field"
          value={chargerCode}
          onChange={(e) => setChargerCode(e.target.value)}
        >
          {freeChargers.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code}
            </option>
          ))}
          <option value="__o">Other (type it)</option>
        </select>
        {chargerCode === "__o" && (
          <input
            className="input-field mt-2"
            placeholder="e.g. PS02-C1"
            value={customCharger}
            onChange={(e) => setCustomCharger(e.target.value)}
          />
        )}
        <label className="mb-1.5 mt-3 block text-[13px] text-[var(--muted)]">
          Customer name
        </label>
        <input
          className="input-field"
          placeholder="Customer name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <label className="mb-1.5 mt-3 block text-[13px] text-[var(--muted)]">
          WhatsApp number
        </label>
        <CountryCodePicker
          id="ow"
          localValue={local}
          onLocalChange={setLocal}
          dial={dial}
          countryName={countryName}
          onDialChange={(d, n) => {
            setDial(d);
            setCountryName(n);
          }}
        />
        <label className="mb-1.5 mt-3 block text-[13px] text-[var(--muted)]">
          Car model
        </label>
        <select
          className="input-field"
          value={model}
          onChange={(e) => setModel(e.target.value)}
        >
          <option value="">Select your car model</option>
          {Object.entries(CARS).map(([g, models]) => (
            <optgroup key={g} label={g}>
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <label className="mb-1.5 mt-3 block text-[13px] text-[var(--muted)]">
          Battery % now (approximate)
        </label>
        <input
          type="number"
          min={0}
          max={99}
          className="input-field"
          placeholder="Type %"
          value={pct}
          onChange={(e) => setPct(e.target.value)}
        />
        {error && <p className="mt-2 text-sm text-[var(--danger)]">{error}</p>}
        <button type="button" className="btn-primary mt-4" onClick={addWalkIn}>
          Start charging
        </button>
      </details>
      </>
      )}
    </div>
  );
}
