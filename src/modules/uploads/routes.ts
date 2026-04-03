import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticate, authorizeRoles } from "../../common/auth.js";
import { AppError } from "../../common/errors.js";
import { parseSchema } from "../../common/validation.js";
import { prisma } from "../../lib/prisma.js";

const schema = z.object({
  type: z.enum(["national_id", "labor_certificate", "selfie_with_id"]),
  filename: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[a-zA-Z0-9_.-]+$/),
  contentType: z.enum(["image/jpeg", "image/png", "application/pdf"]),
});

export function buildObjectKey(userId: string, docType: string, filename: string) {
  return `verification/${userId}/${docType}/${Date.now()}-${filename}`;
}

export async function uploadRoutes(app: FastifyInstance) {
  app.post("/presign", { preHandler: authenticate }, async (request) => {
    authorizeRoles(request, [UserRole.TRADESPERSON]);
    const body = parseSchema(schema, request.body);
    const profile = await prisma.tradespersonProfile.findUnique({
      where: { userId: request.user.sub },
    });

    if (!profile) {
      throw new AppError(404, "Tradesperson profile not found");
    }

    const key = buildObjectKey(request.user.sub, body.type, body.filename);
    const document = await prisma.verificationDocument.create({
      data: {
        tradespersonId: request.user.sub,
        type: body.type,
        filename: body.filename,
        url: key,
      },
    });

    return {
      documentId: document.id,
      uploadUrl: `/uploads/mock/${key}`,
      method: "PUT",
      headers: {
        "Content-Type": body.contentType,
      },
    };
  });
}
