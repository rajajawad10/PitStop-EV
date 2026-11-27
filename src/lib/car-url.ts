/** Dedicated Car Owner portal URL for a charging session. */
export function carOwnerUrl(sessionId: string, base?: string): string {
  const origin =
    base ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
  return `${origin.replace(/\/$/, "")}/car/${encodeURIComponent(sessionId)}`;
}
