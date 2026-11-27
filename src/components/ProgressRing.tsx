"use client";

const C = 439.8;

type Props = {
  pct: number;
  status: string;
  isStopped?: boolean;
};

export function ProgressRing({ pct, status, isStopped }: Props) {
  const wait = status === "PENDING";
  const full = !isStopped && (status === "FULL" || status === "CLOSED" || pct >= 100);
  const paused = status === "PAUSED" && !full && !wait;
  const stroke = wait || isStopped ? "#8A8A8A" : full || (!paused && !wait) ? "#0A9D00" : "#E5001F";
  const offset = C * (wait ? 1 : 1 - pct / 100);
  const label = isStopped
    ? "Stopped"
    : wait
      ? "Waiting for operator"
      : full
        ? "Full"
        : paused
          ? "Paused"
          : "Charging";

  return (
    <div className="relative mx-auto my-2.5 h-[210px] w-[210px]">
      <svg
        width="210"
        height="210"
        viewBox="0 0 200 200"
        role="img"
        aria-label="Approximate charge level"
        className="dark:drop-shadow-[0_0_8px_rgba(57,255,20,0.75)]"
      >
        <circle
          cx="100"
          cy="100"
          r="70"
          fill="none"
          stroke="var(--line)"
          strokeWidth="16"
        />
        <circle
          className="progress-arc"
          cx="100"
          cy="100"
          r="70"
          fill="none"
          stroke={stroke}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={offset.toFixed(1)}
          transform="rotate(-90 100 100)"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <b className="font-display text-[42px] text-[var(--text)] dark:text-white">
          {wait ? "--" : `${full ? "" : "~"}${pct}%`}
        </b>
        <span className="px-9 text-center text-sm font-semibold text-[var(--text)]">
          {label}
        </span>
      </div>
    </div>
  );
}
