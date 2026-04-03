import { JobStatus, UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticate } from "../../common/auth.js";
import { AppError } from "../../common/errors.js";
import { parseSchema } from "../../common/validation.js";
import { prisma } from "../../lib/prisma.js";

const schema = z.object({
  jobId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

export async function reviewRoutes(app: FastifyInstance) {
  app.post("/", { preHandler: authenticate }, async (request) => {
    if (request.user.role !== UserRole.CUSTOMER) {
      throw new AppError(403, "Only customers can submit reviews");
    }

    const body = parseSchema(schema, request.body);
    const job = await prisma.job.findUnique({
      where: { id: body.jobId },
      include: { review: true },
    });

    if (!job || job.customerId !== request.user.sub) {
      throw new AppError(404, "Job not found");
    }

    if (job.status !== JobStatus.COMPLETED || !job.tradespersonId) {
      throw new AppError(409, "Only completed jobs can be reviewed");
    }

    if (job.review) {
      throw new AppError(409, "A review already exists for this job");
    }

    await prisma.review.create({
      data: {
        jobId: job.id,
        reviewerId: request.user.sub,
        recipientId: job.tradespersonId,
        rating: body.rating,
        comment: body.comment,
      },
    });

    return { success: true };
  });
}
