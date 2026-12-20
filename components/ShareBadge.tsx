import { formatPercent, shareLevel, shareSentence } from "@/lib/format";

/**
 * A shaded share circle with a tooltip that says the share in words. The
 * sentence is always in the page for screen readers; sighted users see it on
 * hover, or when the practice link in the same row has keyboard focus.
 */
export function ShareBadge({
  share,
  were,
  practice,
  className = "",
}: {
  share: number;
  were: string;
  practice: string;
  className?: string;
}) {
  return (
    <span className={`share-badge share-badge--${shareLevel(share)} share-tip num ${className}`}>
      <span aria-hidden="true">{formatPercent(share, 0)}</span>
      <span className="share-tip__text">{shareSentence(share, were, practice)}</span>
    </span>
  );
}
