import { SITE_NAME } from "@/lib/site";

/** The site's mark and name. The page decides whether it links home. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <>
      <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
        <circle cx="14" cy="14" r="12" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <path
          d="M8 18 L12 12 L16 15 L20 9"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>{SITE_NAME}</span>
    </>
  );
}
