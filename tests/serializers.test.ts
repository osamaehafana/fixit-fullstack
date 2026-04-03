import { describe, expect, it } from "vitest";
import { toPublicUser } from "../src/common/serializers.js";

describe("toPublicUser", () => {
  it("normalizes role and profile data", () => {
    const now = new Date();
    const user = toPublicUser({
      id: "user-1",
      role: "TRADESPERSON",
      fullName: "Mohamed Ali",
      phone: "01000000000",
      email: "mohamed@example.com",
      city: "Cairo",
      locale: "en",
      createdAt: now,
      updatedAt: now,
      passwordHash: "hashed",
      customerProfile: null,
      tradespersonProfile: {
        userId: "user-1",
        tradeId: "electrician",
        bio: "Reliable and experienced electrician working across Cairo.",
        yearsExperience: 8,
        hourlyRate: 250,
        isAvailable: true,
        isVerified: true,
        verificationStatus: "APPROVED",
        serviceRadiusKm: 15,
        lat: null,
        lng: null,
      },
    });

    expect(user.role).toBe("tradesperson");
    expect(user.tradespersonProfile?.verificationStatus).toBe("approved");
    expect(user.customerProfile).toBeNull();
  });
});
