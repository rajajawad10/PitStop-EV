"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { Logo } from "./Logo";
import { useTheme } from "./ThemeProvider";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/check-in", label: "Car owner", match: ["/", "/check-in", "/session", "/car", "/c"] },
  { href: "/operator", label: "Operator", match: ["/operator"] },
  { href: "/owner", label: "Station owner", match: ["/owner"] },
  { href: "/admin", label: "Admin", match: ["/admin"] },
];

export function Navbar({ hideTag = false }: { hideTag?: boolean }) {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();

  return (
    <header>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Logo />
        <div className="flex flex-wrap items-center gap-1.5">
          <nav className="flex flex-wrap gap-1.5">
            {LINKS.map((l) => {
              const on = l.match.some(
                (m) => pathname === m || pathname.startsWith(m + "/")
              );
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={cn(
                    "inline-block rounded-full border px-3.5 py-2 text-[13px] no-underline",
                    on
                      ? "border-[var(--accent)] bg-[var(--accent)] font-bold text-[var(--on)] dark:shadow-[0_0_14px_rgba(57,255,20,0.5)]"
                      : "border-[var(--line)] text-[var(--muted)]"
                  )}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={toggle}
            aria-label="Toggle theme"
            className="flex h-9 w-9 items-center justify-center border border-[var(--line)] text-[var(--muted)]"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </div>
      <div className="flag-bar" />
      {!hideTag && (
        <p className="mb-4 mt-0 text-xs tracking-[0.18em] text-[var(--muted)]">
          CHARGE. RELAX. EARN REWARDS.
        </p>
      )}
    </header>
  );
}
