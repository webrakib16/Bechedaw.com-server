import type { Db } from "mongodb";
/**
 * Build a Better Auth instance bound to the given database.
 * Includes the JWT plugin for Challenge 3 (token-based auth + RBAC).
 */
declare function buildAuth(db: Db): import("better-auth").Auth<{
    database: (options: import("better-auth").BetterAuthOptions) => import("better-auth").DBAdapter<import("better-auth").BetterAuthOptions>;
    secret: string;
    baseURL: string;
    plugins: [{
        id: "jwt";
        version: string;
        options: NoInfer<{
            jwt: {
                expirationTime: string;
                definePayload: ({ user }: {
                    user: import("better-auth").User & Record<string, any>;
                    session: import("better-auth").Session & Record<string, any>;
                }) => {
                    id: string;
                    email: string;
                    name: string;
                    role: {};
                    isSellerApproved: boolean;
                    sellerApplicationStatus: {};
                    sellerStatus: {};
                    isBanned: boolean;
                };
            };
        }>;
        init(ctx: import("better-auth").AuthContext): {
            context: {
                sessionConfig: {
                    cookieCacheSigner: import("better-auth").CookieCacheSigner;
                    updateAge: number;
                    expiresIn: number;
                    freshAge: number;
                    cookieRefreshCache: false | {
                        enabled: true;
                        updateAge: number;
                    };
                };
            };
        } | undefined;
        endpoints: {
            getJwks: import("better-auth").StrictEndpoint<string, {
                method: "GET";
                metadata: {
                    openapi: {
                        operationId: string;
                        description: string;
                        responses: {
                            "200": {
                                description: string;
                                content: {
                                    "application/json": {
                                        schema: {
                                            type: "object";
                                            properties: {
                                                keys: {
                                                    type: string;
                                                    description: string;
                                                    items: {
                                                        type: string;
                                                        properties: {
                                                            kid: {
                                                                type: string;
                                                                description: string;
                                                            };
                                                            kty: {
                                                                type: string;
                                                                description: string;
                                                            };
                                                            alg: {
                                                                type: string;
                                                                description: string;
                                                            };
                                                            use: {
                                                                type: string;
                                                                description: string;
                                                                enum: string[];
                                                                nullable: boolean;
                                                            };
                                                            n: {
                                                                type: string;
                                                                description: string;
                                                                nullable: boolean;
                                                            };
                                                            e: {
                                                                type: string;
                                                                description: string;
                                                                nullable: boolean;
                                                            };
                                                            crv: {
                                                                type: string;
                                                                description: string;
                                                                nullable: boolean;
                                                            };
                                                            x: {
                                                                type: string;
                                                                description: string;
                                                                nullable: boolean;
                                                            };
                                                            y: {
                                                                type: string;
                                                                description: string;
                                                                nullable: boolean;
                                                            };
                                                        };
                                                        required: string[];
                                                    };
                                                };
                                            };
                                            required: string[];
                                        };
                                    };
                                };
                            };
                        };
                    };
                };
            }, import("jose").JSONWebKeySet>;
            getToken: import("better-auth").StrictEndpoint<"/token", {
                method: "GET";
                requireHeaders: true;
                use: import("better-auth").Middleware<import("better-auth").MiddlewareOptions, (inputContext: import("better-auth").MiddlewareInputContext<import("better-auth").MiddlewareOptions>) => Promise<{
                    session: {
                        session: Record<string, any> & {
                            id: string;
                            createdAt: Date;
                            updatedAt: Date;
                            userId: string;
                            expiresAt: Date;
                            token: string;
                            ipAddress?: string | null | undefined;
                            userAgent?: string | null | undefined;
                        };
                        user: Record<string, any> & {
                            id: string;
                            createdAt: Date;
                            updatedAt: Date;
                            email: string;
                            emailVerified: boolean;
                            name: string;
                            image?: string | null | undefined;
                        };
                    };
                }>>[];
                metadata: {
                    openapi: {
                        operationId: string;
                        description: string;
                        responses: {
                            200: {
                                description: string;
                                content: {
                                    "application/json": {
                                        schema: {
                                            type: "object";
                                            properties: {
                                                token: {
                                                    type: string;
                                                };
                                            };
                                        };
                                    };
                                };
                            };
                        };
                    };
                };
            }, {
                token: string;
            }>;
            signJWT: import("better-auth").StrictEndpoint<string, {
                method: "POST";
                metadata: {
                    $Infer: {
                        body: {
                            payload: import("jose").JWTPayload;
                            overrideOptions?: import("better-auth/plugins").JwtOptions | undefined;
                        };
                    };
                };
                body: import("zod").ZodObject<{
                    payload: import("zod").ZodRecord<import("zod").ZodString, import("zod").ZodAny>;
                    overrideOptions: import("zod").ZodOptional<import("zod").ZodRecord<import("zod").ZodString, import("zod").ZodAny>>;
                }, import("zod/v4/core").$strip>;
            }, {
                token: string;
            }>;
            verifyJWT: import("better-auth").StrictEndpoint<string, {
                method: "POST";
                metadata: {
                    $Infer: {
                        body: {
                            token: string;
                            issuer?: string;
                        };
                        response: {
                            payload: {
                                sub: string;
                                aud: string;
                                [key: string]: any;
                            } | null;
                        };
                    };
                };
                body: import("zod").ZodObject<{
                    token: import("zod").ZodString;
                    issuer: import("zod").ZodOptional<import("zod").ZodString>;
                }, import("zod/v4/core").$strip>;
            }, {
                payload: (import("jose").JWTPayload & Required<Pick<import("jose").JWTPayload, "sub" | "aud">>) | null;
            }>;
        };
        hooks: {
            after: {
                matcher(context: import("better-auth").HookEndpointContext): boolean;
                handler: import("better-auth").Middleware<import("better-auth").MiddlewareOptions, (inputContext: import("better-auth").MiddlewareInputContext<import("better-auth").MiddlewareOptions>) => Promise<void>>;
            }[];
        };
        schema: {
            jwks: {
                fields: {
                    publicKey: {
                        type: "string";
                        required: true;
                    };
                    privateKey: {
                        type: "string";
                        required: true;
                    };
                    createdAt: {
                        type: "date";
                        required: true;
                    };
                    expiresAt: {
                        type: "date";
                        required: false;
                    };
                    alg: {
                        type: "string";
                        required: false;
                    };
                    crv: {
                        type: "string";
                        required: false;
                    };
                };
            };
        };
    }];
    emailAndPassword: {
        enabled: true;
        requireEmailVerification: false;
        minPasswordLength: number;
        maxPasswordLength: number;
    };
    socialProviders: {
        google: {
            clientId: string;
            clientSecret: string;
            enabled: boolean;
        };
    };
    user: {
        modelName: "users";
        additionalFields: {
            role: {
                type: "string";
                defaultValue: string;
                required: false;
                input: false;
            };
            isSellerApproved: {
                type: "boolean";
                defaultValue: false;
                required: false;
                input: false;
            };
            sellerApplicationStatus: {
                type: "string";
                defaultValue: string;
                required: false;
                input: false;
            };
            sellerStatus: {
                type: "string";
                defaultValue: string;
                required: false;
                input: false;
            };
            isBanned: {
                type: "boolean";
                defaultValue: false;
                required: false;
                input: false;
            };
            businessName: {
                type: "string";
                required: false;
            };
            businessDescription: {
                type: "string";
                required: false;
            };
            avatar: {
                type: "string";
                required: false;
            };
            profileImage: {
                type: "string";
                required: false;
            };
            phone: {
                type: "string";
                required: false;
            };
            address: {
                type: "string";
                required: false;
            };
        };
    };
    session: {
        modelName: "sessions";
        expiresIn: number;
        updateAge: number;
        cookieCache: {
            enabled: true;
            maxAge: number;
        };
    };
    account: {
        modelName: "accounts";
    };
    verification: {
        modelName: "verifications";
    };
    trustedOrigins: string[];
    advanced: {
        crossSubDomainCookies: {
            enabled: false;
        };
        defaultCookieAttributes: {
            sameSite: "none" | "lax";
            secure: boolean;
            httpOnly: true;
        };
    };
}>;
type AuthInstance = ReturnType<typeof buildAuth>;
/**
 * Initialize Better Auth with MongoDB adapter.
 * Must be called after MongoDB connection is established.
 */
export declare function getAuth(): Promise<AuthInstance>;
/**
 * Get auth instance for route handlers
 */
export declare function getAuthForRoute(): Promise<AuthInstance>;
export {};
//# sourceMappingURL=auth.d.ts.map