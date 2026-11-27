export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        width={compact ? 36 : 46}
        height={compact ? 36 : 46}
        viewBox="0 0 46 46"
        aria-hidden="true"
        className="dark:drop-shadow-[0_0_6px_rgba(57,255,20,0.8)]"
      >
        <rect
          x="2"
          y="2"
          width="42"
          height="42"
          rx="0"
          fill="#050505"
          stroke="#39FF14"
          strokeWidth="2"
        />
        <path d="M26 7 L12 26 H21 L18 40 L34 19 H25 Z" fill="#39FF14" />
      </svg>
      <div>
        <b
          className="font-display block italic font-black tracking-wide text-[var(--accent)]"
          style={{ fontSize: compact ? 18 : 24 }}
        >
          PITSTOP
        </b>
        <i
          className="block not-italic text-[11px] tracking-[0.55em] text-[var(--text)]"
        >
          EV CLUB
        </i>
      </div>
    </div>
  );
}
