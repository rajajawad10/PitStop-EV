"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Navbar } from "./Navbar";
import { CheckInForm } from "./CheckInForm";
import { DEVICE_STORAGE_KEY } from "@/lib/session-token";

type ChargerInfo = {
  id: string;
  code: string;
  status: string;
  effectiveStatus: string;
  occupied: boolean;
  openSessionId: string | null;
  stationCode: string;
  stationName: string;
};

type Mode =
  | { kind: "loading" }
  | { kind: "invalid" }
  | { kind: "offline"; charger: ChargerInfo }
  | { kind: "occupied"; charger: ChargerInfo }
  | { kind: "checkin"; charger: ChargerInfo }
  | { kind: "picker"; chargers: { code: string; occupied: boolean; status: string }[] };

export function ScanRouter({ rawCode }: { rawCode: string }) {
  const router = useRouter();
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  const [mode, setMode] = useState<Mode>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function run() {
      // 1) Existing device session → jump to live status
      try {
        const raw = localStorage.getItem(DEVICE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { sessionId?: string; token?: string };
          if (parsed.sessionId) {
            const res = await fetch(`/api/sessions/${parsed.sessionId}`, {
              headers: parsed.token ? { "x-device-token": parsed.token } : {},
            });
            if (res.ok) {
              const s = await res.json();
              if (["PENDING", "ACTIVE", "PAUSED", "FULL"].includes(s.status)) {
                router.replace(`/session/${s.id}`);
                return;
              }
            }
          }
        }
      } catch {
        /* continue */
      }

      // 2) Validate charger
      const res = await fetch(`/api/chargers/${encodeURIComponent(code)}`);
      if (cancelled) return;

      if (res.status === 404) {
        const listRes = await fetch("/api/chargers?available=1");
        const chargers = listRes.ok ? await listRes.json() : [];
        if (chargers.length) {
          setMode({
            kind: "picker",
            chargers: chargers.map(
              (c: { code: string; occupied: boolean; status: string }) => ({
                code: c.code,
                occupied: c.occupied,
                status: c.status,
              })
            ),
          });
        } else {
          setMode({ kind: "invalid" });
        }
        return;
      }

      if (!res.ok) {
        setMode({ kind: "invalid" });
        return;
      }

      const charger = (await res.json()) as ChargerInfo;

      if (charger.status === "OFFLINE") {
        setMode({ kind: "offline", charger });
        return;
      }

      if (charger.occupied) {
        setMode({ kind: "occupied", charger });
        return;
      }

      setMode({ kind: "checkin", charger });
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [code, router]);

  if (mode.kind === "loading") {
    return (
      <div className="mx-auto max-w-[460px] p-[18px]">
        <Navbar />
        <p className="text-sm text-[var(--muted)]">Checking charger {code}…</p>
      </div>
    );
  }

  if (mode.kind === "checkin") {
    return (
      <CheckInForm
        chargerCode={mode.charger.code}
        skipSessionRecovery
        locked
      />
    );
  }

  if (mode.kind === "offline") {
    return (
      <Shell>
        <div className="card-panel border-[3px] border-[var(--warning)]">
          <h2 className="font-display text-lg tracking-wide">Under maintenance</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Charger <b className="font-display text-[var(--text)]">{mode.charger.code}</b> at{" "}
            {mode.charger.stationName} is currently under maintenance.
          </p>
          <Link href="/check-in" className="btn-primary mt-4 flex items-center justify-center no-underline">
            Choose another charger
          </Link>
        </div>
      </Shell>
    );
  }

  if (mode.kind === "occupied") {
    return (
      <Shell>
        <div className="card-panel border-[3px] border-[var(--warning)]">
          <h2 className="font-display text-lg tracking-wide">Charger occupied</h2>
          <p className="mt-2 text-sm">
            Charger <b className="font-display">{mode.charger.code}</b> is currently occupied.
            Please scan a free charger or ask the station operator.
          </p>
          <Link
            href="/check-in"
            className="btn-primary mt-4 flex items-center justify-center no-underline"
          >
            Select a free charger
          </Link>
        </div>
      </Shell>
    );
  }

  // invalid or picker after invalid
  return (
    <Shell>
      <div className="card-panel border-[3px] border-[var(--danger)]">
        <h2 className="font-display text-lg tracking-wide">Invalid Charger QR Code</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          We couldn&apos;t find charger <b className="font-display text-[var(--text)]">{code || "—"}</b>{" "}
          in the Pitstop network.
        </p>
      </div>
      {mode.kind === "picker" && mode.chargers.length > 0 && (
        <div className="card-panel">
          <h3 className="font-display mb-2 text-sm tracking-wide">Select a valid charger</h3>
          <div className="grid grid-cols-2 gap-2">
            {mode.chargers.map((c) => (
              <Link
                key={c.code}
                href={`/c/${c.code}`}
                className="border border-[var(--accent)] bg-[var(--card)] px-3 py-3 text-center font-display text-sm font-bold text-[var(--accent)] no-underline"
              >
                {c.code}
              </Link>
            ))}
          </div>
        </div>
      )}
      {mode.kind === "invalid" && (
        <Link href="/check-in" className="btn-primary mt-2 flex items-center justify-center no-underline">
          Go to check-in
        </Link>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[460px] p-[18px]">
      <Navbar />
      {children}
    </div>
  );
}
