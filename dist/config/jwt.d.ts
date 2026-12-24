import { type JWTPayload } from "jose";
/**
 * Verify a Better Auth JWT using the backend's public JWKS endpoint.
 * Throws if the token is malformed, expired, has wrong issuer/audience,
 * or its signature does not match a JWKS key.
 */
export declare function verifyJwtToken(token: string): Promise<JWTPayload>;
//# sourceMappingURL=jwt.d.ts.map