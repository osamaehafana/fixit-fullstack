import type { UserRole } from "@prisma/client";

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  type: "access" | "refresh";
  sid?: string;
  jti?: string;
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: AuthTokenPayload;
    user: AuthTokenPayload;
  }
}
