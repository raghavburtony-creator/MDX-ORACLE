import { describe, expect, it } from "vitest";
import { escapeHtml } from "./html";

describe("HTML escaping", () => {
  it("keeps API and generated text from becoming markup", () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;",
    );
  });
});
