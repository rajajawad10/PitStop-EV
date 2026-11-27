"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Navbar } from "./Navbar";
import { ChargerManagement } from "./ChargerManagement";

type Analytics = {
  kpis: {
    totalVisits: number;
    uniqueCustomers: number;
    repeatCustomers: number;
    stations: number;
  };
  stations: { id: string; code: string; name: string }[];
  stationBreakdown?: {
    code: string;
    name: string;
    activeChargers: number;
    totalVisits: number;
    uniqueCustomers: number;
    repeatCustomers: number;
  }[];
  customers: {
    id: string;
    phone: string;
    name: string;
    carModel: string;
    plateNumber: string | null;
    visitCount: number;
    lastVisit: { at: string; charger: string } | null;
  }[];
};

export function AnalyticsDashboard({ mode }: { mode: "owner" | "admin" }) {
  const { data: auth, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<Analytics | null>(null);
  const [q, setQ] = useState("");
  const [station, setStation] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (station) params.set("station", station);
    const res = await fetch(`/api/analytics?${params}`);
    if (res.status === 401) {
      router.replace(`/login?callbackUrl=/${mode}`);
      return;
    }
    if (res.ok) setData(await res.json());
  }, [q, station, router, mode]);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?callbackUrl=/${mode}`);
    }
  }, [status, router, mode]);

  useEffect(() => {
    if (status !== "authenticated") return;
    const role = auth?.user?.role;
    if (mode === "admin" && role !== "ADMIN") {
      router.replace("/owner");
      return;
    }
    if (
      mode === "owner" &&
      role &&
      !["STATION_OWNER", "ADMIN", "OPERATOR"].includes(role)
    ) {
      router.replace("/login");
      return;
    }
    load();
  }, [status, auth, mode, load, router]);

  useEffect(() => {
    if (status !== "authenticated") return;
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [q, station, load, status]);

  if (!data) {
    return (
      <div className="mx-auto max-w-[980px] p-[18px]">
        <Navbar />
        <p className="text-[var(--muted)]">Loading analytics…</p>
      </div>
    );
  }

  const isAdmin = mode === "admin";

  return (
    <div className="mx-auto max-w-[980px] p-[18px]">
      <Navbar />
      <h2 className="font-display mb-1 text-lg tracking-wide">
        {isAdmin ? "Admin view" : "Station owner view"}
      </h2>
      <p className="mb-3 text-[13px] text-[var(--muted)]">
        {isAdmin
          ? "All stations, chargers and customers"
          : "Customers and repeat visits at your station"}
      </p>

      {!isAdmin && (
        <>
          <label className="mb-1.5 block text-[13px] text-[var(--muted)]">
            Station
          </label>
          <select
            className="input-field mb-3"
            value={station}
            onChange={(e) => setStation(e.target.value)}
          >
            <option value="">All assigned</option>
            {data.stations.map((s) => (
              <option key={s.id} value={s.code}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </>
      )}

      <div className="mb-3.5 grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
        {[
          ["Total visits", data.kpis.totalVisits],
          ["Customers", data.kpis.uniqueCustomers],
          ["Repeat customers", data.kpis.repeatCustomers],
          ...(isAdmin ? [["Stations", data.kpis.stations] as const] : []),
        ].map(([label, value]) => (
          <div
            key={label as string}
            className="border border-[var(--line)] border-l-[3px] border-l-[var(--accent)] bg-[var(--card)] p-3.5"
          >
            <small className="block text-xs tracking-wide text-[var(--muted)]">
              {label}
            </small>
            <b className="font-display text-xl text-[var(--accent)]">{value}</b>
          </div>
        ))}
      </div>

      {isAdmin && data.stationBreakdown && (
        <div className="card-panel overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr>
                {["Station", "Active chargers", "Visits", "Customers", "Repeat"].map(
                  (h) => (
                    <th
                      key={h}
                      className="px-3 py-2.5 text-left text-xs font-medium uppercase tracking-widest text-[var(--accent)]"
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {data.stationBreakdown.map((s) => (
                <tr key={s.code} className="border-t border-[var(--line)]">
                  <td className="px-3 py-2.5">
                    <b className="text-[var(--accent)]">{s.code}</b>
                  </td>
                  <td className="px-3 py-2.5">{s.activeChargers}</td>
                  <td className="px-3 py-2.5">{s.totalVisits}</td>
                  <td className="px-3 py-2.5">{s.uniqueCustomers}</td>
                  <td className="px-3 py-2.5">{s.repeatCustomers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(isAdmin || mode === "owner") && (
        <ChargerManagement
          stations={data.stations}
          defaultStationCode={station || data.stations[0]?.code || ""}
        />
      )}

      <div className="mb-2 mt-3.5">
        <label className="mb-1.5 block text-[13px] text-[var(--muted)]">Search</label>
        <input
          className="input-field"
          type="search"
          placeholder="WhatsApp, car model or car number"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="card-panel overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr>
              {["WhatsApp", "Car", "Car number", "Visits", "Last visit"].map((h) => (
                <th
                  key={h}
                  className="px-3 py-2.5 text-left text-xs font-medium uppercase tracking-widest text-[var(--accent)]"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.customers.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-2.5 text-[var(--muted)]">
                  No customers yet.
                </td>
              </tr>
            )}
            {data.customers.map((c) => (
              <tr key={c.id} className="border-t border-[var(--line)]">
                <td className="px-3 py-2.5">{c.phone}</td>
                <td className="px-3 py-2.5">{c.carModel}</td>
                <td className="px-3 py-2.5">{c.plateNumber || "-"}</td>
                <td className="px-3 py-2.5">
                  <b className="text-[var(--accent)]">{c.visitCount}</b>
                </td>
                <td className="px-3 py-2.5">
                  {c.lastVisit
                    ? `${new Date(c.lastVisit.at).toLocaleString()} · ${c.lastVisit.charger}`
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
