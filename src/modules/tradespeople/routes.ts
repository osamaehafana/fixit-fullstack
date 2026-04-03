import { Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma.js";
import { parseSchema } from "../../common/validation.js";
import { z } from "zod";

const querySchema = z.object({
  tradeId: z.string().optional(),
});

export async function tradespeopleRoutes(app: FastifyInstance) {
  app.get("/tradespeople", async (request) => {
    const query = parseSchema(querySchema, request.query);

    const where: Prisma.TradespersonProfileWhereInput = {
      isAvailable: true,
      isVerified: true,
      ...(query.tradeId ? { tradeId: query.tradeId } : {}),
    };

    const tradespeople = await prisma.tradespersonProfile.findMany({
      where,
      include: {
        user: true,
      },
      orderBy: [{ isVerified: "desc" }, { yearsExperience: "desc" }],
    });

    return {
      tradespeople: tradespeople.map((profile) => ({
        userId: profile.userId,
        fullName: profile.user.fullName,
        city: profile.user.city,
        phone: profile.user.phone,
        tradeId: profile.tradeId,
        bio: profile.bio,
        yearsExperience: profile.yearsExperience,
        hourlyRate: profile.hourlyRate,
        isAvailable: profile.isAvailable,
        isVerified: profile.isVerified,
        serviceRadiusKm: profile.serviceRadiusKm,
      })),
    };
  });
}
