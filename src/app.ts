import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import { env } from "./config/env.js";
import { AppError } from "./common/errors.js";
import { prisma } from "./lib/prisma.js";
import { adminRoutes } from "./modules/admin/routes.js";
import { authRoutes } from "./modules/auth/routes.js";
import { healthRoutes } from "./modules/health/routes.js";
import { jobRoutes } from "./modules/jobs/routes.js";
import { reviewRoutes } from "./modules/reviews/routes.js";
import { tradeRoutes } from "./modules/trades/routes.js";
import { tradespeopleRoutes } from "./modules/tradespeople/routes.js";
import { uploadRoutes } from "./modules/uploads/routes.js";
import { userRoutes } from "./modules/users/routes.js";

export function buildApp() {
  const app = Fastify({
    logger: {
      level: "info",
      transport:
        process.env.NODE_ENV === "production"
          ? undefined
          : {
              target: "pino-pretty",
            },
    },
  });

  app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
  });
  app.register(cookie);
  app.register(helmet);
  app.register(rateLimit, {
    max: 100,
    timeWindow: "1 minute",
  });
  app.register(jwt, {
    secret: env.JWT_SECRET,
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        message: error.message,
        details: error.details,
      });
    }

    app.log.error(error);
    return reply.status(500).send({
      message: "Internal server error",
    });
  });

  app.register(healthRoutes);
  app.register(authRoutes, { prefix: "/api/v1/auth" });
  app.register(adminRoutes, { prefix: "/api/v1/admin" });
  app.register(userRoutes, { prefix: "/api/v1/users" });
  app.register(tradeRoutes, { prefix: "/api/v1" });
  app.register(tradespeopleRoutes, { prefix: "/api/v1" });
  app.register(jobRoutes, { prefix: "/api/v1/jobs" });
  app.register(reviewRoutes, { prefix: "/api/v1/reviews" });
  app.register(uploadRoutes, { prefix: "/api/v1/uploads" });

  app.addHook("onClose", async () => {
    await prisma.$disconnect();
  });

  return app;
}
