import { useEffect, useRef, type ReactNode } from "react";

const P: Record<string, ReactNode> = {
  overview: <><path d="M4 13a8 8 0 0 1 16 0" /><path d="M12 13l4-4" /><circle cx="12" cy="13" r="1.4" /><path d="M4 18h16" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  money: <><rect x="3" y="6" width="18" height="12" rx="3" /><circle cx="12" cy="12" r="2.6" /><path d="M7 9.5v5M17 9.5v5" /></>,
  savings: <><path d="M6 10.5C6 7.5 8.7 5.5 12 5.5s6 2 6 5V18a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 18z" /><path d="M9 5.5V4h6v1.5M10 12.5h4" /></>,
  more: <><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  repeat: <path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  bill: <><path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
  chart: <path d="M5 20V11M12 20V5M19 20v-6M3 20h18" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M2.5 12h3M18.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" /></>,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>,
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  down: <path d="M12 5v14M6 13l6 6 6-6" />,
  swap: <path d="M7 4l-3 3 3 3M4 7h13M17 20l3-3-3-3M20 17H7" />,
  heart: <path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9z" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></>,
  star: <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />,
  logout: <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" />,
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  flag: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  mail: <><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M4 7l8 6 8-6" /></>,
  shield: <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z" />,
  wallet: <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" /><rect x="4" y="8" width="16" height="11" rx="2.5" /><circle cx="16" cy="13.5" r="1.2" /></>,
};
export function Icon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[name] ?? P.more}
    </svg>
  );
}

/** the balance-scale mark; tilt is -1..1 (negative leans left) */
export function Scale({ tilt = 0, size = 40, className }: { tilt?: number; size?: number; className?: string }) {
  const a = Math.max(-1, Math.min(1, tilt)) * 12;
  const r = (a * Math.PI) / 180;
  const lx = 32 - 22 * Math.cos(r), ly = 20 - 22 * Math.sin(r);
  const rx = 32 + 22 * Math.cos(r), ry = 20 + 22 * Math.sin(r);
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M32 14v38M22 54h20" />
      <path d="M32 8l3 3-3 3-3-3z" fill="currentColor" />
      <path d={`M${lx} ${ly}L${rx} ${ry}`} style={{ transition: "d .8s" }} />
      <g style={{ transform: `translate(${lx - 10}px, ${ly}px)`, transition: "transform .8s" }}>
        <path d="M10 0L3 15M10 0l7 15" strokeWidth="1.4" /><path d="M1 15h18a9 6 0 0 1-18 0z" fill="var(--pan, transparent)" />
      </g>
      <g style={{ transform: `translate(${rx - 10}px, ${ry}px)`, transition: "transform .8s" }}>
        <path d="M10 0L3 15M10 0l7 15" strokeWidth="1.4" /><path d="M1 15h18a9 6 0 0 1-18 0z" fill="var(--pan, transparent)" />
      </g>
    </svg>
  );
}

/** MIZAN mark: a balance scale with rising gold bars between the pans */
export function Mark({ size = 46, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size * 0.8} viewBox="0 0 80 64" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="2.6">
        <path d="M40 9v44" />
        <path d="M10 15h60" />
        <path d="M17 15l-9 19M17 15l9 19M63 15l-9 19M63 15l9 19" strokeWidth="1.5" />
        <path d="M30 58h20" strokeWidth="3" />
      </g>
      <path d="M40 2.5l3.2 3.5L40 9.5 36.8 6z" fill="var(--gold, #c9945a)" />
      <circle cx="40" cy="15" r="2.6" fill="currentColor" />
      <path d="M5 34h24a12 7 0 0 1-24 0zM51 34h24a12 7 0 0 1-24 0z" fill="var(--gold, #c9945a)" />
      <g fill="var(--gold, #c9945a)">
        <rect x="30.5" y="46" width="4.6" height="9" rx="1" />
        <rect x="37.7" y="41" width="4.6" height="14" rx="1" />
        <rect x="44.9" y="35" width="4.6" height="20" rx="1" />
      </g>
      <path d="M27 50l9-7 5 3 10-11" stroke="var(--gold, #c9945a)" strokeWidth="2" />
      <path d="M47 34.5l4.5.3-.3 4.5" stroke="var(--gold, #c9945a)" strokeWidth="2" />
    </svg>
  );
}

export function Logo({ small, stacked }: { small?: boolean; stacked?: boolean }) {
  return (
    <span className={`logo ${small ? "sm" : ""} ${stacked ? "stacked" : ""}`}>
      <Mark size={small ? 34 : stacked ? 78 : 52} />
      <span className="logo-words">
        <b>MIZAN</b>
        {!small && <small><span lang="am">ሚዛን</span> · <span lang="ar">ميزان</span></small>}
      </span>
    </span>
  );
}

export function Sheet({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input:not([type=hidden]),select,textarea,button")?.focus({ preventScroll: true });
    document.body.classList.add("sheet-open");
    return () => { window.removeEventListener("keydown", esc); document.body.classList.remove("sheet-open"); prev?.focus?.({ preventScroll: true }); };
  }, [onClose]);
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div ref={ref} className={`sheet ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined} onClick={(e) => e.stopPropagation()}>
        <span className="grip" aria-hidden="true" />
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function Bar({ value, tone }: { value: number; tone?: "warn" | "over" | "good" }) {
  return <span className={`bar ${tone ?? ""}`}><i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></span>;
}

export function Ring({ value, size = 64, stroke = 7, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value));
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth={stroke} fill="none" />
        {v > 0 && <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--terra)" strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      </svg>
      <span>{children ?? `${Math.round(v)}%`}</span>
    </span>
  );
}

export function Empty({ icon = "sun", children }: { icon?: string; children: ReactNode }) {
  return <p className="empty"><Icon name={icon} size={18} /> {children}</p>;
}
