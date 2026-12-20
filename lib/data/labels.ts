/** Display labels for source categories. Source values stay the keys. */
import type { HCP_TYPES, INTERVALS, MODES, NotComparableReason } from "./schemas";

export const INTERVAL_LABELS: Record<(typeof INTERVALS)[number], string> = {
  "Same Day": "Same day",
  "1 Day": "1 day",
  "2 to 7 Days": "2 to 7 days",
  "8 to 14 Days": "8 to 14 days",
  "15 to 21 Days": "15 to 21 days",
  "22 to 28 Days": "22 to 28 days",
  "More than 28 Days": "More than 28 days",
  "Unknown / Data Issue": "Unknown",
};

export const MODE_LABELS: Record<(typeof MODES)[number], string> = {
  "Face-to-Face": "Face to face",
  Telephone: "Telephone",
  "Video Conference/Online": "Video or online",
  "Home Visit": "Home visit",
  Unknown: "Unknown",
};

export const HCP_LABELS: Record<(typeof HCP_TYPES)[number], string> = {
  GP: "GP",
  "Other Practice staff": "Other practice staff",
  Unknown: "Unknown",
};

export const REASON_LABELS: Record<NotComparableReason, { short: string; long: string }> = {
  "student-list": {
    short: "student list",
    long: "Most patients are students. Many register before they arrive or stay registered after they leave, so the registered list overstates who uses the practice, especially at the start and end of term.",
  },
  "small-list": {
    short: "small list",
    long: "Fewer than 1,000 registered patients, so a small change in appointments moves the rate a lot.",
  },
};

export const METRIC_DESCRIPTION =
  "An indicator of recorded appointment activity relative to the registered patient population. It does not measure appointment availability or unmet demand.";

export const SAME_DAY_NOTE =
  "\"Same-day\" means booked and held on the same day. It includes both urgent care and routine appointments booked that day, so it isn't a measure of how quickly you'll be seen.";

export const CONTEXT_NOTE =
  "Areas with higher need, such as more long-term illness or deprivation, usually record more appointments. Who is on practice lists and how practices record appointments matter too.";
