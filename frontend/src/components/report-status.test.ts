import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { REPORT_STATUSES } from "../types";
import { renderStatusPill, statusWording } from "./report-status";

afterEach(() => setLanguage("en"));

describe("report status wording (A9)", () => {
  it("uses the agreed farmer words for the six #65 statuses", () => {
    expect(REPORT_STATUSES.map(statusWording)).toEqual([
      "Sent",
      "An officer is looking at it",
      "The officer needs more details",
      "Checked by an officer",
      "The officer could not confirm it",
      "Closed",
    ]);
  });

  it("only VERIFIED says 'Checked by an officer'", () => {
    for (const status of REPORT_STATUSES) {
      expect(statusWording(status).includes("Checked by an officer")).toBe(status === "VERIFIED");
    }
    for (const odd of ["AI_CANDIDATE", "verified", "", null, undefined]) {
      expect(statusWording(odd)).toBe("Status not confirmed");
    }
  });

  it("shows the status as text and follows the language", () => {
    expect(renderStatusPill("NEEDS_INFO").textContent).toBe("The officer needs more details");
    setLanguage("fr");
    expect(renderStatusPill("VERIFIED").textContent).toBe("Vérifié par un agent");
  });
});
