import { describe, expect, it, vi } from "vitest";
import { createMockClient } from "../api";
import type { CheckProductReply, ProductMatch } from "../types";
import {
  ERROR_MESSAGE,
  NO_MATCH_MESSAGE,
  SHORT_MESSAGE,
  EMPTY_MESSAGE,
  UNCHECKED_EXPLANATION,
  renderCheckProductScreen,
  sortMatches,
} from "./check-product";
import { SOURCE_LINE } from "./result";

function row(overrides: Partial<ProductMatch>): ProductMatch {
  return {
    matched_name: "Test",
    match_type: "ingredient",
    active_ingredient: "Test",
    status: "UNKNOWN",
    list_name: null,
    ...overrides,
  };
}

async function search(check: (q: string) => Promise<CheckProductReply>, typed: string) {
  const screen = renderCheckProductScreen(check, vi.fn());
  document.body.append(screen);
  screen.querySelector<HTMLInputElement>("#product-query")!.value = typed;
  screen.querySelector<HTMLFormElement>("[data-check-form]")!.requestSubmit();
  await vi.waitFor(() => expect(screen.querySelector("[data-loading]")).toBeNull());
  return screen;
}

describe("Check my product", () => {
  it("case 1: Lindane shows Banned", async () => {
    const screen = await search((q) => createMockClient().checkProduct(q), "Lindane");
    const cards = screen.querySelectorAll("[data-match]");
    expect(cards).toHaveLength(1);
    expect(cards[0]?.getAttribute("data-status")).toBe("BANNED");
    expect(cards[0]?.querySelector("[data-status-label]")?.textContent).toBe("Banned");
    expect(cards[0]?.textContent).toContain("Banned, Dangerous Chemicals Control Act 2004");
    expect(screen.querySelector("[data-demo]")?.textContent).toContain("Demo data. Not real advice.");
    expect(screen.querySelector("[data-source]")?.textContent).toBe(SOURCE_LINE);
  });

  it("case 2: Paraquat is Unknown and says unknown does not mean safe", async () => {
    const screen = await search((q) => createMockClient().checkProduct(q), "Paraquat");
    const card = screen.querySelector("[data-match]");
    expect(card?.getAttribute("data-status")).toBe("UNKNOWN");
    expect(card?.textContent).toContain("Unknown does not mean safe");
    expect(card?.textContent).not.toMatch(/\bsafe to use\b/i);
  });

  it("case 3: every matching row is shown, worst status first", async () => {
    const reply: CheckProductReply = {
      mock: false,
      matches: [
        row({ matched_name: "Match", active_ingredient: "Lufenuron", status: "UNKNOWN" }),
        row({ matched_name: "Match", active_ingredient: "Acetamiprid", status: "PHASE_OUT" }),
        row({ matched_name: "Match", active_ingredient: "Flonicamid", status: "RECOMMENDED" }),
        row({ matched_name: "Match", active_ingredient: "Lindane", status: "BANNED" }),
        row({ matched_name: "Match", active_ingredient: "Paraquat", status: "RESTRICTED" }),
      ],
    };
    const screen = await search(async () => reply, "Match");
    const order = [...screen.querySelectorAll("[data-match]")].map((c) => c.getAttribute("data-status"));
    expect(order).toEqual(["BANNED", "PHASE_OUT", "RESTRICTED", "RECOMMENDED", "UNKNOWN"]);
    expect(screen.querySelector("[data-demo]")).toBeNull();
    expect(sortMatches(reply.matches).map((m) => m.status)[0]).toBe("BANNED");
  });

  it("says Phasing out, never banned or illegal", async () => {
    const screen = await search(
      async () => ({ mock: false, matches: [row({ status: "PHASE_OUT" })] }),
      "Acetamiprid",
    );
    const text = screen.querySelector("[data-match]")!.textContent!;
    expect(text).toContain("Phasing out");
    expect(text).toContain("Being phased out");
    expect(text).not.toMatch(/banned|illegal/i);
  });

  it("explains Recommended as in our tomato data only, and Restricted with the Q-09 line", async () => {
    const screen = await search(
      async () => ({
        mock: false,
        matches: [row({ status: "RECOMMENDED" }), row({ status: "RESTRICTED" })],
      }),
      "Product",
    );
    const text = screen.textContent!;
    expect(text).toContain("In our tomato data");
    expect(text).toContain("Restricted: a permit is needed to buy or use this. Check with FAREI before use.");
  });

  it("treats an unexpected status as Unknown", async () => {
    const screen = await search(
      async () => ({ mock: false, matches: [row({ status: "SAFE" as never })] }),
      "Product",
    );
    expect(screen.querySelector("[data-match]")?.getAttribute("data-status")).toBe("UNKNOWN");
  });

  it("escapes every reply value", async () => {
    const screen = await search(
      async () => ({
        mock: false,
        matches: [row({ matched_name: "<img src=x onerror=alert(1)>", active_ingredient: "<b>x</b>", list_name: "<i>l</i>" })],
      }),
      "Product",
    );
    expect(screen.querySelector("[data-match] img, [data-match] b, [data-match] i")).toBeNull();
    expect(screen.textContent).toContain("<img src=x onerror=alert(1)>");
  });

  it("asks for a name when empty or under 3 characters, without calling the API", async () => {
    const check = vi.fn();
    const screen = renderCheckProductScreen(check, vi.fn());
    const input = screen.querySelector<HTMLInputElement>("#product-query")!;
    const form = screen.querySelector<HTMLFormElement>("[data-check-form]")!;
    const error = screen.querySelector<HTMLElement>("[data-error]")!;
    form.requestSubmit();
    expect(error.textContent).toBe(EMPTY_MESSAGE);
    expect(error.hidden).toBe(false);
    input.value = "ab";
    form.requestSubmit();
    expect(error.textContent).toBe(SHORT_MESSAGE);
    expect(check).not.toHaveBeenCalled();
  });

  it("shows no match without implying safe", async () => {
    const screen = await search(async () => ({ mock: false, matches: [] }), "Nothing");
    expect(screen.querySelector("[data-no-match]")?.textContent).toContain(NO_MATCH_MESSAGE);
    expect(screen.querySelector("[data-match]")).toBeNull();
  });

  it("fails closed on a request error", async () => {
    const screen = await search(() => Promise.reject(new Error("boom")), "Lindane");
    const failed = screen.querySelector("[data-failed]");
    expect(failed?.textContent).toBe(ERROR_MESSAGE);
    expect(failed?.textContent).toContain("Do not assume it is safe");
    expect(screen.querySelector("[data-match]")).toBeNull();
  });

  it("has a labelled input and a working back button", () => {
    const onBack = vi.fn();
    const screen = renderCheckProductScreen(vi.fn(), onBack);
    const input = screen.querySelector<HTMLInputElement>("#product-query")!;
    expect(screen.querySelector(`label[for="${input.id}"]`)).not.toBeNull();
    screen.querySelector<HTMLButtonElement>("[data-back]")!.click();
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("never shows a dose", async () => {
    const screen = await search((q) => createMockClient().checkProduct(q), "Lindane");
    expect(screen.textContent).not.toMatch(/mL|dose|per tank/i);
  });
});

describe("mock client", () => {
  it("matches backend/mocks.py: short is empty, lindane banned, other unknown", async () => {
    const client = createMockClient();
    expect((await client.checkProduct("ab")).matches).toEqual([]);
    expect((await client.checkProduct(" lindane ")).matches[0]?.status).toBe("BANNED");
    const other = await client.checkProduct("paraquat");
    expect(other.matches[0]).toMatchObject({ matched_name: "paraquat", status: "UNKNOWN" });
    expect(other.mock).toBe(true);
  });

  it("#110: an unknown chemical with a source says not yet checked, never that it is missing", async () => {
    const reply: CheckProductReply = {
      mock: false,
      matches: [
        row({
          matched_name: "Mancozeb",
          active_ingredient: "Mancozeb",
          source: { title: "FAREI Guide Agricole 2019", page: 430 },
          verification: "UNVERIFIED",
          verification_label: "Not yet checked",
        }),
      ],
    };
    const screen = await search(async () => reply, "Mancozeb");
    const card = screen.querySelector("[data-match]");
    expect(card?.getAttribute("data-status")).toBe("UNKNOWN");
    expect(card?.querySelector("[data-explanation]")?.textContent).toBe(UNCHECKED_EXPLANATION);
    expect(card?.textContent).toContain("not yet checked");
    expect(card?.textContent).toContain("Unknown does not mean safe");
    expect(card?.textContent).not.toMatch(/could not find|not on our lists|\bsafe to use\b|approved/i);
  });

  it("#110: an unknown name with no source keeps the old wording", async () => {
    const screen = await search((q) => createMockClient().checkProduct(q), "Paraquat");
    expect(screen.querySelector("[data-explanation]")?.textContent).toContain("We could not find it on our lists");
  });

  it("#110: a Recommended row that is not VERIFIED is shown as Unknown (D-38)", async () => {
    const unchecked = row({ matched_name: "Dipel", status: "RECOMMENDED", verification: "UNVERIFIED" });
    const checked = row({ matched_name: "Neemicide", status: "RECOMMENDED", verification: "VERIFIED" });
    const old = row({ matched_name: "Old", status: "RECOMMENDED" });
    const screen = await search(async () => ({ mock: false, matches: [unchecked, checked, old] }), "Match");
    const shown = Object.fromEntries(
      [...screen.querySelectorAll("[data-match]")].map((c) => [c.querySelector("h3")?.textContent, c.getAttribute("data-status")]),
    );
    expect(shown).toEqual({ Neemicide: "RECOMMENDED", Old: "RECOMMENDED", Dipel: "UNKNOWN" });
  });

  it("#110: Banned and phasing out stay as they are, whatever their check state", async () => {
    const reply: CheckProductReply = {
      mock: false,
      matches: [
        row({ matched_name: "Lindane", status: "BANNED", verification: "UNVERIFIED", source: { title: "List", page: null } }),
        row({ matched_name: "Acetamiprid", status: "PHASE_OUT", verification: "UNVERIFIED", source: { title: "List", page: null } }),
      ],
    };
    const screen = await search(async () => reply, "Match");
    const cards = [...screen.querySelectorAll("[data-match]")];
    expect(cards.map((c) => c.getAttribute("data-status"))).toEqual(["BANNED", "PHASE_OUT"]);
    expect(cards.map((c) => c.textContent).join(" ")).not.toMatch(/not yet checked/i);
  });
});

describe("check my product layout (#186)", () => {
  it("shows a banned product with the banned chip and a danger banner", async () => {
    const screen = await search(async () => ({ matches: [row({ matched_name: "Lindane", status: "BANNED" })], mock: false }), "Lindane");
    const card = screen.querySelector("[data-match]");
    expect(card?.querySelector(".status-chip--banned[data-status-label]")?.textContent).toBe("Banned");
    const banner = card?.querySelector(".safety-banner--danger[data-status-banner]");
    expect(banner?.querySelector("[data-explanation]")?.textContent).toContain("On the banned list. Do not buy or use it.");
    screen.remove();
  });

  it("keeps Unknown as plain text with no banner and no green", async () => {
    const screen = await search(async () => ({ matches: [row({ matched_name: "Mystery", status: "UNKNOWN" })], mock: false }), "Mystery");
    const card = screen.querySelector("[data-match]");
    expect(card?.querySelector("[data-status-banner]")).toBeNull();
    expect(card?.classList.contains("match-card--unknown")).toBe(true);
    expect(card?.querySelector(".status-chip--recommended")).toBeNull();
    screen.remove();
  });
});
