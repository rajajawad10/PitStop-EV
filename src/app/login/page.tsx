"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Suspense } from "react";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = params.get("callbackUrl") || "/operator";
  const [email, setEmail] = useState("operator@pitstop.ev");
  const [password, setPassword] = useState("PitstopEV!2026");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    setLoading(false);
    if (res?.error) {
      setError("Invalid email or password.");
      return;
    }
    router.push(callbackUrl);
  }

  return (
    <div className="mx-auto max-w-[460px] p-[18px]">
      <Navbar />
      <form className="card-panel card-glow" onSubmit={onSubmit}>
        <h2 className="font-display mb-1 text-lg tracking-wide">Staff login</h2>
        <p className="mb-3 text-[13px] text-[var(--muted)]">
          Operators, station owners, and admins sign in here. Demo password:{" "}
          <b>PitstopEV!2026</b>
        </p>
        <label className="mb-1.5 block text-[13px] text-[var(--muted)]">Email</label>
        <input
          className="input-field"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <label className="mb-1.5 mt-3 block text-[13px] text-[var(--muted)]">
          Password
        </label>
        <input
          className="input-field"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="mt-2 text-sm text-[var(--danger)]">{error}</p>}
        <button type="submit" className="btn-primary mt-4" disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[460px] p-[18px]">
          <Navbar />
          <p className="text-[var(--muted)]">Loading…</p>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
