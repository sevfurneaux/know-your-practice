import type { PeriodManifest } from "@/lib/data/schemas";
import { formatDate, formatPeriod } from "@/lib/format";

/** Names the sources and periods behind the figures on a page. */
export function SourceNote({ manifest }: { manifest: PeriodManifest }) {
  const loaded = manifest.sources.filter((s) => s.status === "loaded");
  const when = (id: string) =>
    id === "patients"
      ? `snapshot ${formatDate(manifest.patientSnapshotDate)}`
      : formatPeriod(manifest.reportingPeriod);
  return (
    <p className="small muted">
      Sources:{" "}
      {loaded.map((s, i) => (
        <span key={s.id}>
          {i > 0 && "; "}
          {s.publisher}, <a href={s.publicationUrl}>{s.title}</a>, {when(s.id)}
        </span>
      ))}
      .
    </p>
  );
}
