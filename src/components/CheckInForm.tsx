"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "./Navbar";
import { CountryCodePicker } from "./CountryCodePicker";
import { RegisterSW } from "./RegisterSW";
import { CARS } from "@/lib/constants";
import { DEVICE_STORAGE_KEY, ME_STORAGE_KEY } from "@/lib/session-token";

type Me = {
  nm?: string;
  dial?: string;
  name?: string;
  local?: string;
  model?: string;
};

type Props = {
  chargerCode: string;
  /** When true, do not auto-redirect based on localStorage session (ScanRouter already did). */
  skipSessionRecovery?: boolean;
  /** When true, charger badge is fixed (from QR). */
  locked?: boolean;
  /** Allow picking another free charger on this screen. */
  allowPicker?: boolean;
};

export function CheckInForm({
  chargerCode: initialCode,
  skipSessionRecovery = false,
  locked = false,
  allowPicker = false,
}: Props) {
  const router = useRouter();
  const [chargerCode, setChargerCode] = useState(initialCode);
  const [freeChargers, setFreeChargers] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [local, setLocal] = useState("");
  const [dial, setDial] = useState("92");
  const [countryName, setCountryName] = useState("Pakistan");
  const [model, setModel] = useState("");
  const [otherModel, setOtherModel] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(!skipSessionRecovery);

  useEffect(() => {
    setChargerCode(initialCode);
  }, [initialCode]);

  useEffect(() => {
    if (!(allowPicker || !locked)) return;
    fetch("/api/chargers?available=1")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: { code: string }[]) => {
        const codes = list.map((c) => c.code);
        setFreeChargers(codes);
        setChargerCode((prev) =>
          !locked && codes.length && !codes.includes(prev) ? codes[0] : prev
        );
      })
      .catch(() => {});
  }, [allowPicker, locked]);

  useEffect(() => {
    if (skipSessionRecovery) {
      prefillMe();
      setChecking(false);
      return;
    }

    try {
      const raw = localStorage.getItem(DEVICE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { sessionId?: string; token?: string };
        if (parsed.sessionId) {
          fetch(`/api/sessions/${parsed.sessionId}`, {
            headers: parsed.token ? { "x-device-token": parsed.token } : {},
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((s) => {
              if (
                s &&
                ["PENDING", "ACTIVE", "PAUSED", "FULL"].includes(s.status)
              ) {
                router.replace(`/session/${s.id}`);
                return;
              }
              prefillMe();
              setChecking(false);
            })
            .catch(() => {
              prefillMe();
              setChecking(false);
            });
          return;
        }
      }
    } catch {
      /* ignore */
    }
    prefillMe();
    setChecking(false);
  }, [router, skipSessionRecovery]);

  function prefillMe() {
    try {
      const me = JSON.parse(localStorage.getItem(ME_STORAGE_KEY) || "null") as Me | null;
      if (!me) return;
      if (me.nm) setName(me.nm);
      if (me.dial) setDial(me.dial);
      if (me.name) setCountryName(me.name);
      if (me.local) setLocal(me.local);
      if (me.model) {
        const known = Object.values(CARS).flat().includes(me.model);
        if (known) setModel(me.model);
        else {
          setModel("__other");
          setOtherModel(me.model);
        }
      }
    } catch {
      /* ignore */
    }
  }

  async function submit() {
    setError("");
    const carModel = model === "__other" ? otherModel.trim() : model;
    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!carModel) {
      setError("Please select your car model.");
      return;
    }
    if (!chargerCode) {
      setError("Please select a charger.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          dial,
          local,
          carModel,
          chargerCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Check-in failed.");
        setLoading(false);
        return;
      }
      localStorage.setItem(
        DEVICE_STORAGE_KEY,
        JSON.stringify({ sessionId: data.session.id, token: data.deviceToken })
      );
      localStorage.setItem(
        ME_STORAGE_KEY,
        JSON.stringify({
          nm: name.trim(),
          dial,
          name: countryName,
          local,
          model: carModel,
          charger: chargerCode,
        })
      );
      router.push(`/session/${data.session.id}`);
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <div className="mx-auto max-w-[460px] p-[18px]">
        <Navbar />
        <p className="text-sm text-[var(--muted)]">Checking for active session…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[460px] p-[18px]">
      <RegisterSW />
      <Navbar />
      <div className="card-panel card-glow">
        {locked || !allowPicker ? (
          <>
            Charger <b className="font-display text-[var(--accent)]">{chargerCode}</b>
          </>
        ) : (
          <>
            <label className="mb-1.5 block text-[13px] text-[var(--muted)]">Charger</label>
            <select
              className="input-field"
              value={chargerCode}
              onChange={(e) => setChargerCode(e.target.value)}
            >
              {freeChargers.length === 0 && (
                <option value={chargerCode}>{chargerCode || "No free chargers"}</option>
              )}
              {freeChargers.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </>
        )}
      </div>
      <div className="card-panel">
        <h2 className="font-display mb-1 text-lg tracking-wide">Check in to start</h2>
        <label className="mb-1.5 mt-3 block text-[13px] text-[var(--muted)]" htmlFor="nm">
          Your name
        </label>
        <input
          id="nm"
          className="input-field"
          placeholder="Your name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <label className="mb-1.5 mt-3 block text-[13px] text-[var(--muted)]">
          WhatsApp number
        </label>
        <CountryCodePicker
          localValue={local}
          onLocalChange={setLocal}
          dial={dial}
          countryName={countryName}
          onDialChange={(d, n) => {
            setDial(d);
            setCountryName(n);
          }}
        />
        <label className="mb-1.5 mt-3 block text-[13px] text-[var(--muted)]" htmlFor="m">
          Car model
        </label>
        <select
          id="m"
          className="input-field"
          value={model}
          onChange={(e) => setModel(e.target.value)}
        >
          <option value="">Select your car model</option>
          {Object.entries(CARS).map(([group, models]) => (
            <optgroup key={group} label={group}>
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </optgroup>
          ))}
          <option value="__other">Other (type it)</option>
        </select>
        {model === "__other" && (
          <input
            className="input-field mt-2"
            placeholder="Type your car model"
            value={otherModel}
            onChange={(e) => setOtherModel(e.target.value)}
          />
        )}
        <p className="mt-4 text-[13px] text-[var(--muted)]">
          Note: the charge level and time shown are estimates updated by the station
          operator, so they may differ slightly from your car&apos;s dashboard.
        </p>
        {error && <p className="mt-2.5 min-h-[18px] text-sm text-[var(--danger)]">{error}</p>}
        <button type="button" className="btn-primary mt-4" disabled={loading} onClick={submit}>
          {loading ? "Starting…" : "Start and see my charging"}
        </button>
      </div>
      <p className="text-[13px] text-[var(--muted)]">
        The station operator updates your charge every few minutes.
      </p>
    </div>
  );
}
