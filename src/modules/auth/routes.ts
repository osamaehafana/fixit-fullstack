import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  clearRefreshCookie,
  getRefreshCookie,
  getRequestMeta,
  hashPassword,
  setRefreshCookie,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
} from "../../common/auth.js";
import { AppError } from "../../common/errors.js";
import { toPublicUser } from "../../common/serializers.js";
import { parseSchema } from "../../common/validation.js";
import { prisma } from "../../lib/prisma.js";
import type { AuthTokenPayload } from "../../types/fastify.js";

const baseRegisterSchema = z.object({
  fullName: z.string().min(3),
  phone: z.string().regex(/^(\+20|0)?1[0125]\d{8}$/),
  email: z.email(),
  city: z.string().min(2),
  password: z.string().min(8),
  locale: z.enum(["en", "ar"]).default("en"),
});

const customerSchema = baseRegisterSchema.extend({
  address: z.string().min(8),
});

const tradespersonSchema = baseRegisterSchema.extend({
  tradeId: z.string().min(1),
  bio: z.string().min(24),
  yearsExperience: z.number().int().min(1).max(50),
  hourlyRate: z.number().int().min(50).max(5000),
  serviceRadiusKm: z.number().int().min(1).max(100),
});

const loginSchema = z.object({
  identifier: z.string().min(3),
  password: z.string().min(8),
});

function refreshCookieExpires() {
  return new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
}

async function issueAuthResponse(
  _app: FastifyInstance,
  request: Parameters<FastifyInstance["route"]>[0] extends never ? never : any,
  reply: any,
  userId: string,
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      customerProfile: true,
      tradespersonProfile: true,
    },
  });

  if (!user) {
    throw new AppError(404, "User not found");
  }

  const sessionMeta = getRequestMeta(request);
  const session = await prisma.refreshSession.create({
    data: {
      userId: user.id,
      tokenId: sessionMeta.tokenId,
      userAgent: sessionMeta.userAgent,
      ipAddress: sessionMeta.ipAddress,
      expiresAt: refreshCookieExpires(),
    },
  });

  const accessToken = await signAccessToken(request, user);
  const refreshToken = await signRefreshToken(request, user, session);
  setRefreshCookie(reply, refreshToken);

  return {
    accessToken,
    user: toPublicUser(user),
  };
}

export async function authRoutes(app: FastifyInstance) {
  app.post("/register/customer", async (request, reply) => {
    const body = parseSchema(customerSchema, request.body);

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ phone: body.phone }, { email: body.email }],
      },
    });

    if (existing) {
      throw new AppError(409, "An account with this phone or email already exists");
    }

    const passwordHash = await hashPassword(body.password);
    const user = await prisma.user.create({
      data: {
        fullName: body.fullName,
        phone: body.phone,
        email: body.email,
        city: body.city,
        passwordHash,
        locale: body.locale,
        role: UserRole.CUSTOMER,
        customerProfile: {
          create: {
            address: body.address,
          },
        },
      },
    });

    return issueAuthResponse(app, request, reply, user.id);
  });

  app.post("/register/tradesperson", async (request, reply) => {
    const body = parseSchema(tradespersonSchema, request.body);

    const [existing, trade] = await Promise.all([
      prisma.user.findFirst({
        where: {
          OR: [{ phone: body.phone }, { email: body.email }],
        },
      }),
      prisma.tradeCategory.findUnique({
        where: { id: body.tradeId },
      }),
    ]);

    if (existing) {
      throw new AppError(409, "An account with this phone or email already exists");
    }

    if (!trade) {
      throw new AppError(404, "Trade not found");
    }

    const passwordHash = await hashPassword(body.password);
    const user = await prisma.user.create({
      data: {
        fullName: body.fullName,
        phone: body.phone,
        email: body.email,
        city: body.city,
        passwordHash,
        locale: body.locale,
        role: UserRole.TRADESPERSON,
        tradespersonProfile: {
          create: {
            tradeId: body.tradeId,
            bio: body.bio,
            yearsExperience: body.yearsExperience,
            hourlyRate: body.hourlyRate,
            serviceRadiusKm: body.serviceRadiusKm,
            isAvailable: true,
          },
        },
      },
    });

    return issueAuthResponse(app, request, reply, user.id);
  });

  app.post("/login", async (request, reply) => {
    const body = parseSchema(loginSchema, request.body);

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ phone: body.identifier }, { email: body.identifier.toLowerCase() }],
      },
    });

    if (!user) {
      throw new AppError(401, "Invalid credentials");
    }

    const isValid = await verifyPassword(body.password, user.passwordHash);

    if (!isValid) {
      throw new AppError(401, "Invalid credentials");
    }

    return issueAuthResponse(app, request, reply, user.id);
  });

  app.post("/refresh", async (request, reply) => {
    const token = getRefreshCookie(request);

    if (!token) {
      throw new AppError(401, "Refresh token is missing");
    }

    let payload;

    try {
      payload = await app.jwt.verify(token);
    } catch {
      throw new AppError(401, "Refresh token is invalid");
    }

    if (payload.type !== "refresh" || !payload.sid || !payload.jti) {
      throw new AppError(401, "Refresh token is invalid");
    }

    const session = await prisma.refreshSession.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          include: {
            customerProfile: true,
            tradespersonProfile: true,
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt ||
      session.tokenId !== payload.jti ||
      session.expiresAt < new Date()
    ) {
      throw new AppError(401, "Refresh session is no longer valid");
    }

    await prisma.refreshSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const nextSessionMeta = getRequestMeta(request);
    const nextSession = await prisma.refreshSession.create({
      data: {
        userId: session.userId,
        tokenId: nextSessionMeta.tokenId,
        userAgent: nextSessionMeta.userAgent,
        ipAddress: nextSessionMeta.ipAddress,
        expiresAt: refreshCookieExpires(),
      },
    });

    const accessToken = await signAccessToken(request, session.user);
    const refreshToken = await signRefreshToken(request, session.user, nextSession);
    setRefreshCookie(reply, refreshToken);

    return {
      accessToken,
      user: toPublicUser(session.user),
    };
  });

  app.post("/logout", async (request, reply) => {
    const token = getRefreshCookie(request);

    if (token) {
      try {
        const payload = await app.jwt.verify<AuthTokenPayload>(token);

        if (payload.type === "refresh" && payload.sid) {
          await prisma.refreshSession.updateMany({
            where: { id: payload.sid, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      } catch {
        // Ignore invalid refresh tokens during logout.
      }
    }

    clearRefreshCookie(reply);
    return { success: true };
  });
}
