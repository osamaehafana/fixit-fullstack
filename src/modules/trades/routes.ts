import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma.js";

export async function tradeRoutes(app: FastifyInstance) {
  app.get("/trades", async () => {
    const trades = await prisma.tradeCategory.findMany({
      orderBy: { nameEn: "asc" },
    });

    return {
      trades,
    };
  });
}
