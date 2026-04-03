import { describe, expect, it } from "vitest";
import { buildObjectKey } from "../src/modules/uploads/routes.js";

describe("buildObjectKey", () => {
  it("builds a namespaced verification object path", () => {
    const key = buildObjectKey("user-1", "national_id", "card.png");
    expect(key.startsWith("verification/user-1/national_id/")).toBe(true);
    expect(key.endsWith("-card.png")).toBe(true);
  });
});
