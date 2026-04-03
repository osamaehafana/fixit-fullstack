import { VerificationStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { toVerificationStatus } from "../src/modules/admin/routes.js";

describe("toVerificationStatus", () => {
  it("maps public status values to prisma enum values", () => {
    expect(toVerificationStatus("pending")).toBe(VerificationStatus.PENDING);
    expect(toVerificationStatus("approved")).toBe(VerificationStatus.APPROVED);
    expect(toVerificationStatus("rejected")).toBe(VerificationStatus.REJECTED);
  });

  it("defaults to pending for undefined input", () => {
    expect(toVerificationStatus()).toBe(VerificationStatus.PENDING);
  });
});
