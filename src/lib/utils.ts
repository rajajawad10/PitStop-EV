import { DEFAULT_RATE } from "./constants";

export type PctPoint = { pct: number; timestamp: string | Date };

export function normalizePhone(dial: string, local: string): string | null {
  const digits = local.replace(/\D/g, "").replace(/^0+/, "");
  if (dial === "92") {
    if (digits.length !== 10) return null;
  } else if (digits.length < 6 || digits.length > 14) {
    return null;
  }
  return `+${dial}${digits}`;
}

export function formatPhoneDisplay(e164: string): string {
  const m = e164.match(/^\+(\d{1,4})(\d+)$/);
  if (!m) return e164;
  return `+${m[1]} ${m[2]}`;
}

export function waLink(phone: string, text: string): string {
  const raw = String(phone);
  let n = raw.replace(/\D/g, "");
  if (!raw.startsWith("+") && n.startsWith("0")) n = "92" + n.slice(1);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export function estimateTimeLeft(
  pctHistory: PctPoint[],
  status: string,
  isStopped: boolean,
  paused: boolean
): string {
  if (isStopped) return "Charging was stopped";
  if (status === "PENDING") return "Starts after the operator confirms your battery %";
  if (status === "FULL" || status === "CLOSED") return "Complete";
  if (paused || status === "PAUSED") return "Paused";

  const points = pctHistory || [];
  if (!points.length) return "—";

  const initial = points[0].pct;
  const current = points[points.length - 1].pct;
  if (current >= 100) return "Complete";

  const updateCount = points.length - 1;
  const rate =
    updateCount < 1 || current <= initial
      ? DEFAULT_RATE
      : (current - initial) / updateCount;

  const minutes = Math.ceil((100 - current) / rate) * 5;
  if (minutes > 600) return "10+ h";
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  return `${minutes} min`;
}

export function ago(date: string | Date): string {
  const t = typeof date === "string" ? new Date(date).getTime() : date.getTime();
  const m = Math.floor((Date.now() - t) / 60000);
  return m < 1 ? "just now" : `${m} min ago`;
}

export function formatTime(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function waTemplate(
  type: "power" | "fault" | "car" | "full" | "resume" | "moved",
  opts: {
    name?: string;
    model?: string;
    charger: string;
    pct: number;
    fromCharger?: string;
    toCharger?: string;
  }
): string {
  const m = opts.model || "your car";
  const appLink = process.env.NEXT_PUBLIC_APP_LINK || "";
  const T: Record<string, string> = {
    power: `Power cut at charger ${opts.charger}. Charging of your ${m} is paused at ${opts.pct}%. We are fixing it and will update you shortly.`,
    fault: `There is a fault with charger ${opts.charger}. Charging of your ${m} is paused at ${opts.pct}%. The operator will update you shortly.`,
    car: `There is a charging problem with your ${m} at charger ${opts.charger}. Please come to the operator desk.`,
    full:
      (opts.name ? `Dear ${opts.name}, your ` : "Your ") +
      `${m} is fully charged. Please come and collect your car. Thank you for using our services! Download our mobile app for more details and upcoming discounts.` +
      (appLink ? ` ${appLink}` : ""),
    resume: `The issue is resolved. Your charging will continue from ${opts.pct}%. Thank you for your patience.`,
    moved: `Your ${m} has been moved from charger ${opts.fromCharger} to charger ${opts.toCharger}. Charging continues at ${opts.pct}%.`,
  };
  return `Pitstop EV Club: ${T[type] || ""}`;
}

export function stationCodeFromCharger(code: string): string {
  return String(code).split("-")[0].toUpperCase();
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
