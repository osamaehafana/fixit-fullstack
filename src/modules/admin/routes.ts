import { UserRole, VerificationStatus } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticate, authorizeRoles } from "../../common/auth.js";
import { AppError } from "../../common/errors.js";
import { parseSchema } from "../../common/validation.js";
import { prisma } from "../../lib/prisma.js";

const querySchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

const paramsSchema = z.object({
  userId: z.string().min(1),
});

const bodySchema = z.object({
  status: z.enum(["approved", "rejected"]),
});

export function toVerificationStatus(value?: "pending" | "approved" | "rejected") {
  if (value === "approved") {
    return VerificationStatus.APPROVED;
  }

  if (value === "rejected") {
    return VerificationStatus.REJECTED;
  }

  return VerificationStatus.PENDING;
}

export async function adminRoutes(app: FastifyInstance) {
  app.get("/verifications", { preHandler: authenticate }, async (request) => {
    authorizeRoles(request, [UserRole.ADMIN]);
    const query = parseSchema(querySchema, request.query);
    const status = toVerificationStatus(query.status);

    const profiles = await prisma.tradespersonProfile.findMany({
      where: {
        verificationStatus: status,
      },
      include: {
        user: true,
        trade: true,
        verificationDocuments: true,
      },
      orderBy: [{ isVerified: "asc" }, { user: { createdAt: "desc" } }],
    });

    return {
      verifications: profiles.map((profile) => ({
        userId: profile.userId,
        fullName: profile.user.fullName,
        phone: profile.user.phone,
        city: profile.user.city,
        trade: {
          id: profile.trade.id,
          nameEn: profile.trade.nameEn,
          nameAr: profile.trade.nameAr,
        },
        verificationStatus: profile.verificationStatus.toLowerCase(),
        isVerified: profile.isVerified,
        submittedDocuments: profile.verificationDocuments.map((document) => ({
          id: document.id,
          type: document.type,
          filename: document.filename,
          url: document.url,
          status: document.status.toLowerCase(),
          createdAt: document.createdAt.toISOString(),
        })),
      })),
    };
  });

  app.patch("/verifications/:userId", { preHandler: authenticate }, async (request) => {
    authorizeRoles(request, [UserRole.ADMIN]);
    const params = parseSchema(paramsSchema, request.params);
    const body = parseSchema(bodySchema, request.body);
    const status = toVerificationStatus(body.status);

    const profile = await prisma.tradespersonProfile.findUnique({
      where: { userId: params.userId },
    });

    if (!profile) {
      throw new AppError(404, "Tradesperson profile not found");
    }

    const updated = await prisma.tradespersonProfile.update({
      where: { userId: params.userId },
      data: {
        verificationStatus: status,
        isVerified: status === VerificationStatus.APPROVED,
      },
      include: {
        user: true,
      },
    });

    await prisma.verificationDocument.updateMany({
      where: { tradespersonId: params.userId },
      data: { status },
    });

    return {
      verification: {
        userId: updated.userId,
        fullName: updated.user.fullName,
        verificationStatus: updated.verificationStatus.toLowerCase(),
        isVerified: updated.isVerified,
      },
    };
  });
}
