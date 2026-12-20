const ICONS = {
  context: (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <circle cx="11" cy="11" r="9.5" fill="none" stroke="#0f4e63" strokeWidth="2" />
      <path d="M11 10 V16 M11 6.5 V7" stroke="#0f4e63" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
  warning: (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M10 2 L19 18 H1 Z"
        fill="none"
        stroke="#a36a18"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M10 8 V12 M10 15 V15.5" stroke="#a36a18" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
  neutral: (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8.5" fill="none" stroke="#3d4757" strokeWidth="2" />
      <path d="M10 9 V14 M10 6 V6.5" stroke="#3d4757" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
};

export function Callout({
  tone,
  title,
  children,
}: {
  tone: keyof typeof ICONS;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`callout callout--${tone}`} role={tone === "warning" ? "status" : "note"}>
      {ICONS[tone]}
      <div className="stack" style={{ gap: "0.35rem" }}>
        <strong>{title}</strong>
        <div>{children}</div>
      </div>
    </div>
  );
}

export function MetricCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="metric">
      <span className="metric__label">{label}</span>
      <span className="metric__value num">{value}</span>
      {note && <span className="metric__note">{note}</span>}
    </div>
  );
}
