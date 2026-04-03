import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { FastifyReply, FastifyRequest } from "fastify";
import { UserRole, type RefreshSession, type User } from "@prisma/client";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";
import type { AuthTokenPayload } from "../types/fastify.js";

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function signAccessToken(request: FastifyRequest, user: User) {
  return request.server.jwt.sign(
    {
      sub: user.id,
      role: user.role,
      type: "access",
    } satisfies AuthTokenPayload,
    { expiresIn: env.ACCESS_TOKEN_TTL },
  );
}

export async function signRefreshToken(
  request: FastifyRequest,
  user: User,
  session: RefreshSession,
) {
  return request.server.jwt.sign(
    {
      sub: user.id,
      role: user.role,
      type: "refresh",
      sid: session.id,
      jti: session.tokenId,
    } satisfies AuthTokenPayload,
    { expiresIn: env.REFRESH_TOKEN_TTL },
  );
}

export function setRefreshCookie(reply: FastifyReply, token: string) {
  reply.setCookie(env.REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
  });
}

export function clearRefreshCookie(reply: FastifyReply) {
  reply.clearCookie(env.REFRESH_COOKIE_NAME, {
    path: "/",
  });
}

export function getRefreshCookie(request: FastifyRequest) {
  return request.cookies[env.REFRESH_COOKIE_NAME];
}

export function getRequestMeta(request: FastifyRequest) {
  return {
    tokenId: randomUUID(),
    userAgent: request.headers["user-agent"]?.slice(0, 512) ?? null,
    ipAddress: request.ip,
  };
}

export async function authenticate(request: FastifyRequest) {
  try {
    await request.jwtVerify<AuthTokenPayload>();
  } catch {
    throw new AppError(401, "Authentication required");
  }

  if (request.user.type !== "access") {
    throw new AppError(401, "Invalid access token");
  }
}

export function authorizeRoles(request: FastifyRequest, allowedRoles: UserRole[]) {
  if (!allowedRoles.includes(request.user.role)) {
    throw new AppError(403, "You do not have access to this resource");
  }
}
