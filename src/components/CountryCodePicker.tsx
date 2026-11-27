"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { COUNTRIES, DEFAULT_PK } from "@/lib/constants";

type Props = {
  id?: string;
  localValue: string;
  onLocalChange: (v: string) => void;
  dial: string;
  countryName: string;
  onDialChange: (dial: string, name: string) => void;
  placeholder?: string;
};

export function CountryCodePicker({
  id = "phone",
  localValue,
  onLocalChange,
  dial,
  countryName,
  onDialChange,
  placeholder = "300 1234567",
}: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, []);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase().replace(/^\+/, "");
    const all = [DEFAULT_PK, ...COUNTRIES.filter((c) => c.n !== "Pakistan")];
    return all.filter(
      (c) =>
        !query ||
        c.n.toLowerCase().includes(query) ||
        c.d.startsWith(query)
    );
  }, [q]);

  return (
    <div className="relative" ref={root}>
      <div className="flex gap-2">
        <button
          type="button"
          id={`${id}-b`}
          className="input-field max-w-[48%] shrink-0 truncate text-left text-sm font-medium"
          onClick={() => {
            setOpen((o) => !o);
            setQ("");
          }}
        >
          {countryName} +{dial}
        </button>
        <input
          id={id}
          type="tel"
          className="input-field min-w-0 flex-1"
          placeholder={placeholder}
          value={localValue}
          onChange={(e) => onLocalChange(e.target.value)}
        />
      </div>
      {open && (
        <div className="absolute left-0 right-0 top-[54px] z-20 border border-[var(--accent)] bg-[var(--card)] p-2 shadow-xl">
          <input
            type="search"
            className="input-field h-10"
            placeholder="Search country or code"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
          />
          <div className="mt-2 max-h-[220px] overflow-y-auto">
            {list.length === 0 && (
              <div className="p-2 text-sm text-[var(--muted)]">No match</div>
            )}
            {list.map((c) => (
              <button
                type="button"
                key={`${c.n}-${c.d}`}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-none px-2 py-2.5 text-left text-sm hover:bg-black/5 dark:hover:bg-[#0F170F]"
                onClick={() => {
                  onDialChange(c.d, c.n);
                  setOpen(false);
                }}
              >
                <span>{c.n}</span>
                <span className="text-[var(--accent)]">+{c.d}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
