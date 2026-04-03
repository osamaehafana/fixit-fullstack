import { UserRole } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { authorizeRoles } from "../src/common/auth.js";

describe("authorizeRoles", () => {
  it("allows access when role is permitted", () => {
    expect(() =>
      authorizeRoles(
        { user: { role: UserRole.ADMIN } } as unknown as Parameters<typeof authorizeRoles>[0],
        [UserRole.ADMIN],
      ),
    ).not.toThrow();
  });

  it("throws when role is not permitted", () => {
    expect(() =>
      authorizeRoles(
        { user: { role: UserRole.CUSTOMER } } as unknown as Parameters<typeof authorizeRoles>[0],
        [UserRole.ADMIN],
      ),
    ).toThrow();
  });
});
