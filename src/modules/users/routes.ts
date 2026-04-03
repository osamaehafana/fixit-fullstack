import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticate } from "../../common/auth.js";
import { AppError } from "../../common/errors.js";
import { toPublicUser } from "../../common/serializers.js";
import { parseSchema } from "../../common/validation.js";
import { prisma } from "../../lib/prisma.js";

const updateSchema = z.object({
  city: z.string().min(2).optional(),
  address: z.string().min(8).optional(),
  bio: z.string().min(24).optional(),
  hourlyRate: z.number().int().min(50).max(5000).optional(),
  yearsExperience: z.number().int().min(1).max(50).optional(),
  isAvailable: z.boolean().optional(),
});

export async function userRoutes(app: FastifyInstance) {
  app.get("/me", { preHandler: authenticate }, async (request) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user.sub },
      include: {
        customerProfile: true,
        tradespersonProfile: true,
      },
    });

    if (!user) {
      throw new AppError(404, "User not found");
    }

    return { user: toPublicUser(user) };
  });

  app.patch("/me", { preHandler: authenticate }, async (request) => {
    const body = parseSchema(updateSchema, request.body);
    const currentUser = await prisma.user.findUnique({
      where: { id: request.user.sub },
      include: {
        customerProfile: true,
        tradespersonProfile: true,
      },
    });

    if (!currentUser) {
      throw new AppError(404, "User not found");
    }

    if (currentUser.role === UserRole.CUSTOMER) {
      await prisma.user.update({
        where: { id: currentUser.id },
        data: {
          city: body.city ?? currentUser.city,
          customerProfile: body.address
            ? {
                update: {
                  address: body.address,
                },
              }
            : undefined,
        },
      });
    } else if (currentUser.role === UserRole.TRADESPERSON) {
      await prisma.user.update({
        where: { id: currentUser.id },
        data: {
          city: body.city ?? currentUser.city,
          tradespersonProfile: {
            update: {
              ...(body.bio ? { bio: body.bio } : {}),
              ...(body.hourlyRate ? { hourlyRate: body.hourlyRate } : {}),
              ...(body.yearsExperience ? { yearsExperience: body.yearsExperience } : {}),
              ...(typeof body.isAvailable === "boolean" ? { isAvailable: body.isAvailable } : {}),
            },
          },
        },
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: currentUser.id },
      include: {
        customerProfile: true,
        tradespersonProfile: true,
      },
    });

    if (!user) {
      throw new AppError(404, "User not found");
    }

    return { user: toPublicUser(user) };
  });
}
