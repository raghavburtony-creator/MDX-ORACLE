import { describe, expect, it } from "vitest";
import { canReachSameOriginApi } from "./network";

describe("same-origin API availability", () => {
  it.each(["localhost", "127.0.0.1", "[::1]"])(
    "keeps the laptop API reachable with Wi-Fi off on %s",
    (hostname) => {
      expect(canReachSameOriginApi(false, hostname)).toBe(true);
    },
  );

  it("does not treat a remote deployment as reachable when offline", () => {
    expect(canReachSameOriginApi(false, "demo.example.com")).toBe(false);
  });

  it("allows a remote deployment while the device is online", () => {
    expect(canReachSameOriginApi(true, "demo.example.com")).toBe(true);
  });
});
