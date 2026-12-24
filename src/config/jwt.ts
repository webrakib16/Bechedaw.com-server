import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { env } from "./env";

/**
 * Better Auth's JWT plugin signs tokens with:
 * - issuer/audience: the configured base URL (e.g. http://localhost:5000)
 * - public keys exposed as JWKS at {baseURL}/api/auth/jwks
 */
const authIssuer = env.BETTER_AUTH_URL.replace(/\/+$/, "");
const jwksUrl = new URL("/api/auth/jwks", authIssuer);

const remoteJwks = createRemoteJWKSet(jwksUrl);

/**
 * Verify a Better Auth JWT using the backend's public JWKS endpoint.
 * Throws if the token is malformed, expired, has wrong issuer/audience,
 * or its signature does not match a JWKS key.
 */
export async function verifyJwtToken(token: string): Promise<JWTPayload> {
  const { payload } = await jwtVerify(token, remoteJwks, {
    issuer: authIssuer,
    audience: authIssuer,
  });
  return payload;
}
