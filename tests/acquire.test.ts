import { describe, expect, it } from "vitest";
import { findFileLinks, pickFiles } from "@/pipeline/acquire";
import {
  APPOINTMENTS,
  appointmentMonthLabel,
  nationalMonthLabel,
  patientSnapshotDate,
  publicationSlug,
} from "@/pipeline/sources";

const page =
  "https://digital.nhs.uk/data-and-information/publications/statistical/appointments-in-general-practice/september-2026";

// Links in the shape the real September 2026 page uses (file paths have random folders).
const html = `
  <a href="https://files.digital.nhs.uk/A7/0C6C4E/Practice_Level_Crosstab_Sep_26.zip">Practice level</a>
  <a href="https://files.digital.nhs.uk/2D/896A7A/National_Overview.csv">National</a>
  <a href="https://files.digital.nhs.uk/1F/71CBED/Appointments_GP_Daily_CSV_Sep_26.zip">Daily</a>
  <a href="/data-and-information/publications/statistical/appointments-in-general-practice/august-2026">August</a>
  <a href="https://files.digital.nhs.uk/0F/FA9E67/NIMS%20Covid%20Vaccine%20counts_Sep_26.csv">Covid</a>
`;

describe("findFileLinks and pickFiles", () => {
  it("finds file links and picks exactly one per file the source needs", () => {
    const picked = pickFiles(findFileLinks(html, page), APPOINTMENTS);
    expect(Object.fromEntries(picked)).toEqual({
      practiceLevel: "https://files.digital.nhs.uk/A7/0C6C4E/Practice_Level_Crosstab_Sep_26.zip",
      nationalOverview: "https://files.digital.nhs.uk/2D/896A7A/National_Overview.csv",
    });
  });

  it("fails when a file is missing from the page", () => {
    const links = findFileLinks(html, page).filter((l) => !l.includes("National_Overview"));
    expect(() => pickFiles(links, APPOINTMENTS)).toThrow(/found 0/);
  });

  it("fails when a pattern matches more than one file", () => {
    const links = [
      ...findFileLinks(html, page),
      "https://files.digital.nhs.uk/99/AAAAAA/National_Overview.csv",
    ];
    expect(() => pickFiles(links, APPOINTMENTS)).toThrow(/found 2/);
  });
});

describe("period helpers", () => {
  it("turns a period into the formats NHS England uses", () => {
    expect(publicationSlug("2026-09")).toBe("september-2026");
    expect(appointmentMonthLabel("2026-09")).toBe("01SEP2026");
    expect(nationalMonthLabel("2026-09")).toBe("SEP2026");
    expect(patientSnapshotDate("2026-09")).toBe("2026-09-01");
  });
});
