/**
 * Which practices' rates aren't comparable with other practices, and why.
 *
 * Flags depend on the kind of list a practice has, never on whether its
 * figure looks unusual: Bradford Student Health Service is flagged although
 * its rate is close to the area median. Flagged practices stay visible and
 * still count towards area totals (so totals match NHS England's), but are
 * left out of the spread of practice rates.
 *
 * Not yet covered: closed or merging practices (needs ODS status), and
 * practices for specific groups such as people experiencing homelessness.
 */
import type { NotComparableReason } from "@/lib/data/schemas";

export const REASON_TEXT: Record<NotComparableReason, string> = {
  "student-list":
    "Most patients are students. Many register before they arrive or stay registered after they leave, so the registered list overstates who uses the practice, especially at the start and end of term.",
  "small-list":
    "Fewer than 1,000 registered patients, so a small change in appointments moves the rate a lot.",
};

/** Below this many registered patients, a practice's rate is flagged as not comparable. */
export const SMALL_LIST_THRESHOLD = 1_000;

/**
 * Practices whose patients are mostly university students, in the areas the
 * site covers. Maintained by hand: the source files have no list-type field.
 */
export const STUDENT_PRACTICES: readonly { odsCode: string; name: string; evidence: string }[] = [
  {
    odsCode: "B86110",
    name: "Leeds Student Medical Practice",
    evidence:
      "Named as a student practice in NHS England's practice mapping file; postcode LS2 9AE, by the University of Leeds campus.",
  },
  {
    odsCode: "B83051",
    name: "Bradford Student Health Service",
    evidence:
      "Named as a student health service in NHS England's practice mapping file; postcode BD5 0HR.",
  },
];

const studentCodes = new Set(STUDENT_PRACTICES.map((p) => p.odsCode));

/** Name patterns that suggest a student practice. Used only to catch new ones for review. */
const STUDENT_NAME = /\b(STUDENT|UNIVERSITY)\b/i;

export function notComparableReasons(
  odsCode: string,
  registeredPatients: number | null,
): NotComparableReason[] {
  const reasons: NotComparableReason[] = [];
  if (studentCodes.has(odsCode)) reasons.push("student-list");
  if (
    registeredPatients !== null &&
    registeredPatients > 0 &&
    registeredPatients < SMALL_LIST_THRESHOLD
  ) {
    reasons.push("small-list");
  }
  return reasons;
}

/**
 * Checks the hand-maintained list against a period's practices: every listed
 * practice should be present, and any practice whose name suggests a student
 * list should be on it (or the list needs a decision).
 */
export function reviewStudentList(practices: { odsCode: string; name: string }[]): {
  missing: string[];
  unlisted: string[];
} {
  const present = new Set(practices.map((p) => p.odsCode));
  return {
    missing: STUDENT_PRACTICES.filter((p) => !present.has(p.odsCode)).map((p) => p.odsCode),
    unlisted: practices
      .filter((p) => STUDENT_NAME.test(p.name) && !studentCodes.has(p.odsCode))
      .map((p) => `${p.odsCode} ${p.name}`),
  };
}
