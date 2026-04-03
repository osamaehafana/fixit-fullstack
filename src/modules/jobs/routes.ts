import { JobStatus, UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticate } from "../../common/auth.js";
import { AppError } from "../../common/errors.js";
import { ensureTransition } from "../../common/job-status.js";
import { toPublicJob } from "../../common/serializers.js";
import { parseSchema } from "../../common/validation.js";
import { prisma } from "../../lib/prisma.js";

const createJobSchema = z.object({
  tradeId: z.string().min(1),
  description: z.string().min(12),
  address: z.string().min(8),
  tradespersonId: z.string().optional(),
  estimatedArrivalMinutes: z.number().int().min(5).max(120).optional(),
});

const paramsSchema = z.object({
  id: z.string().min(1),
});

const querySchema = z.object({
  scope: z.enum(["available"]).optional(),
});

async function getJobOrThrow(jobId: string) {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      customer: true,
      tradesperson: true,
      trade: true,
      review: true,
      events: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!job) {
    throw new AppError(404, "Job not found");
  }

  return job;
}

export async function jobRoutes(app: FastifyInstance) {
  app.get("/", { preHandler: authenticate }, async (request) => {
    const query = parseSchema(querySchema, request.query);

    if (request.user.role === UserRole.CUSTOMER) {
      const jobs = await prisma.job.findMany({
        where: { customerId: request.user.sub },
        include: {
          customer: true,
          tradesperson: true,
          trade: true,
          review: true,
          events: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "desc" },
      });

      return { jobs: jobs.map(toPublicJob) };
    }

    if (query.scope === "available") {
      const profile = await prisma.tradespersonProfile.findUnique({
        where: { userId: request.user.sub },
      });

      if (!profile) {
        throw new AppError(404, "Tradesperson profile not found");
      }

      const jobs = await prisma.job.findMany({
        where: {
          tradeId: profile.tradeId,
          status: JobStatus.REQUESTED,
          tradespersonId: null,
        },
        include: {
          customer: true,
          tradesperson: true,
          trade: true,
          review: true,
          events: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "desc" },
      });

      return { jobs: jobs.map(toPublicJob) };
    }

    const jobs = await prisma.job.findMany({
      where: { tradespersonId: request.user.sub },
      include: {
        customer: true,
        tradesperson: true,
        trade: true,
        review: true,
        events: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { createdAt: "desc" },
    });

    return { jobs: jobs.map(toPublicJob) };
  });

  app.post("/", { preHandler: authenticate }, async (request) => {
    if (request.user.role !== UserRole.CUSTOMER) {
      throw new AppError(403, "Only customers can create jobs");
    }

    const body = parseSchema(createJobSchema, request.body);
    const trade = await prisma.tradeCategory.findUnique({
      where: { id: body.tradeId },
    });

    if (!trade) {
      throw new AppError(404, "Trade not found");
    }

    if (body.tradespersonId) {
      const tradesperson = await prisma.tradespersonProfile.findUnique({
        where: { userId: body.tradespersonId },
      });

      if (!tradesperson || tradesperson.tradeId !== body.tradeId) {
        throw new AppError(404, "Tradesperson not found for this trade");
      }
    }

    const job = await prisma.job.create({
      data: {
        customerId: request.user.sub,
        tradespersonId: body.tradespersonId,
        tradeId: body.tradeId,
        description: body.description,
        address: body.address,
        estimatedArrivalMinutes: body.estimatedArrivalMinutes,
        status: JobStatus.REQUESTED,
        events: {
          create: {
            status: JobStatus.REQUESTED,
            createdById: request.user.sub,
            note: "Job created by customer",
          },
        },
      },
      include: {
        customer: true,
        tradesperson: true,
        trade: true,
        review: true,
        events: { orderBy: { createdAt: "asc" } },
      },
    });

    return { job: toPublicJob(job) };
  });

  app.get("/:id", { preHandler: authenticate }, async (request) => {
    const params = parseSchema(paramsSchema, request.params);
    const job = await getJobOrThrow(params.id);

    if (request.user.role === UserRole.CUSTOMER && job.customerId !== request.user.sub) {
      throw new AppError(403, "You cannot access this job");
    }

    if (
      request.user.role === UserRole.TRADESPERSON &&
      job.tradespersonId !== request.user.sub &&
      !(job.status === JobStatus.REQUESTED && job.tradespersonId === null)
    ) {
      throw new AppError(403, "You cannot access this job");
    }

    return { job: toPublicJob(job) };
  });

  app.patch("/:id/cancel", { preHandler: authenticate }, async (request) => {
    const params = parseSchema(paramsSchema, request.params);
    const job = await getJobOrThrow(params.id);

    if (request.user.role !== UserRole.CUSTOMER || job.customerId !== request.user.sub) {
      throw new AppError(403, "Only the job owner can cancel this job");
    }

    ensureTransition(job.status, JobStatus.CANCELLED);

    const updated = await prisma.job.update({
      where: { id: job.id },
      data: {
        status: JobStatus.CANCELLED,
        events: {
          create: {
            status: JobStatus.CANCELLED,
            createdById: request.user.sub,
            note: "Cancelled by customer",
          },
        },
      },
      include: {
        customer: true,
        tradesperson: true,
        trade: true,
        review: true,
        events: { orderBy: { createdAt: "asc" } },
      },
    });

    return { job: toPublicJob(updated) };
  });

  app.patch("/:id/accept", { preHandler: authenticate }, async (request) => {
    const params = parseSchema(paramsSchema, request.params);

    if (request.user.role !== UserRole.TRADESPERSON) {
      throw new AppError(403, "Only tradespeople can accept jobs");
    }

    const job = await getJobOrThrow(params.id);

    ensureTransition(job.status, JobStatus.ACCEPTED);

    if (job.tradespersonId && job.tradespersonId !== request.user.sub) {
      throw new AppError(409, "This job is already assigned to another tradesperson");
    }

    const updated = await prisma.job.update({
      where: { id: job.id },
      data: {
        tradespersonId: request.user.sub,
        status: JobStatus.ACCEPTED,
        events: {
          create: {
            status: JobStatus.ACCEPTED,
            createdById: request.user.sub,
            note: "Accepted by tradesperson",
          },
        },
      },
      include: {
        customer: true,
        tradesperson: true,
        trade: true,
        review: true,
        events: { orderBy: { createdAt: "asc" } },
      },
    });

    return { job: toPublicJob(updated) };
  });

  app.patch("/:id/start", { preHandler: authenticate }, async (request) => {
    const params = parseSchema(paramsSchema, request.params);

    if (request.user.role !== UserRole.TRADESPERSON) {
      throw new AppError(403, "Only tradespeople can start jobs");
    }

    const job = await getJobOrThrow(params.id);

    if (job.tradespersonId !== request.user.sub) {
      throw new AppError(403, "You are not assigned to this job");
    }

    ensureTransition(job.status, JobStatus.IN_PROGRESS);

    const updated = await prisma.job.update({
      where: { id: job.id },
      data: {
        status: JobStatus.IN_PROGRESS,
        events: {
          create: {
            status: JobStatus.IN_PROGRESS,
            createdById: request.user.sub,
            note: "Work started",
          },
        },
      },
      include: {
        customer: true,
        tradesperson: true,
        trade: true,
        review: true,
        events: { orderBy: { createdAt: "asc" } },
      },
    });

    return { job: toPublicJob(updated) };
  });

  app.patch("/:id/complete", { preHandler: authenticate }, async (request) => {
    const params = parseSchema(paramsSchema, request.params);

    if (request.user.role !== UserRole.TRADESPERSON) {
      throw new AppError(403, "Only tradespeople can complete jobs");
    }

    const job = await getJobOrThrow(params.id);

    if (job.tradespersonId !== request.user.sub) {
      throw new AppError(403, "You are not assigned to this job");
    }

    ensureTransition(job.status, JobStatus.COMPLETED);

    const updated = await prisma.job.update({
      where: { id: job.id },
      data: {
        status: JobStatus.COMPLETED,
        events: {
          create: {
            status: JobStatus.COMPLETED,
            createdById: request.user.sub,
            note: "Work completed",
          },
        },
      },
      include: {
        customer: true,
        tradesperson: true,
        trade: true,
        review: true,
        events: { orderBy: { createdAt: "asc" } },
      },
    });

    return { job: toPublicJob(updated) };
  });
}
