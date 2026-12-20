import { getMap, getPeriod } from "@/lib/data/load";

/** Shorter names for map labels, where an area's full name is long. */
const LABELS: Record<string, string> = {
  "bradford-district-and-craven": "Bradford",
};

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * A faint map of West Yorkshire: the five areas' outlines, their names and a
 * dot for every practice, at its postcode's location. Decorative only, so
 * it's hidden from screen readers, and every dot looks the same: no figures
 * are encoded. Each name sits at the middle of its area's practices, which
 * puts it over the main town.
 */
export function RegionMap({
  className,
  labelled = false,
}: {
  className?: string;
  /** Show area names. Off behind the homepage text, where they'd be covered. */
  labelled?: boolean;
}) {
  const map = getMap();
  const { areas, practices } = getPeriod(map.reportingPeriod);
  const areaOf = new Map(practices.map((p) => [p.odsCode, p.area]));

  const labels = areas.map((area) => {
    const dots = map.practices.filter((p) => areaOf.get(p.odsCode) === area.slug);
    return {
      slug: area.slug,
      text: LABELS[area.slug] ?? area.name,
      x: median(dots.map((d) => d.x)),
      y: median(dots.map((d) => d.y)),
    };
  });

  return (
    <svg
      className={className}
      viewBox={`0 0 ${map.width} ${map.height}`}
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid meet"
    >
      <g className="region-map__areas">
        {map.areas.map((a) => (
          <path key={a.slug} d={a.path} />
        ))}
      </g>
      <g className="region-map__practices">
        {map.practices.map((p) => (
          <circle key={p.odsCode} cx={p.x} cy={p.y} r={0.36} />
        ))}
      </g>
      {labelled && (
        <g className="region-map__labels">
          {labels.map((l) => (
            <text key={l.slug} x={l.x} y={l.y - 2.2} textAnchor="middle">
              {l.text}
            </text>
          ))}
        </g>
      )}
    </svg>
  );
}
