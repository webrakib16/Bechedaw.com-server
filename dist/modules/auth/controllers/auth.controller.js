import { loginSchema, registerSchema } from "../validation/auth.validation";
import { getCollection, toObjectId } from "../../../config/Database";
import { getAuthForRoute } from "../../../config/auth";
import { errorResponse, successResponse } from "../../../utils/apiResponse";
/**
 * Exchange Better Auth session cookies from a signIn/signUp response
 * for a real signed JWT from the Better Auth JWT plugin.
 */
async function issueJwtFromCookies(auth, setCookie) {
    if (setCookie.length === 0)
        return undefined;
    try {
        const cookieHeader = setCookie.map((c) => c.split(";")[0]).join("; ");
        const getTokenFn = auth.api.getToken;
        if (typeof getTokenFn !== "function")
            return undefined;
        const tokenRes = await getTokenFn({
            headers: new Headers({ cookie: cookieHeader }),
        });
        return typeof tokenRes?.token === "string" ? tokenRes.token : undefined;
    }
    catch {
        return undefined;
    }
}
/**
 * Login - Authenticates via Better Auth email/password and returns user + session info.
 */
export async function login(req, res) {
    try {
        const result = loginSchema.safeParse(req.body);
        if (!result.success) {
            errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
            return;
        }
        const { email, password } = result.data;
        const usersCollection = getCollection("users");
        const dbUser = await usersCollection.findOne({ email: email.toLowerCase() });
        if (dbUser?.isBanned) {
            errorResponse(res, "Your account has been banned. Contact support.", 403);
            return;
        }
        const auth = await getAuthForRoute();
        const authRes = await auth.api.signInEmail({
            body: { email: email.toLowerCase(), password },
            asResponse: true,
        });
        if (!authRes.ok) {
            errorResponse(res, "Invalid email or password", 401);
            return;
        }
        // Forward Better Auth session cookies
        const setCookie = authRes.headers.getSetCookie?.() ?? [];
        if (setCookie.length > 0) {
            res.setHeader("Set-Cookie", setCookie);
        }
        const payload = (await authRes.json());
        const jwtToken = await issueJwtFromCookies(auth, setCookie);
        successResponse(res, {
            token: jwtToken,
            user: dbUser
                ? {
                    id: dbUser._id?.toString(),
                    email: dbUser.email,
                    name: dbUser.name,
                    role: dbUser.role,
                    isSellerApproved: Boolean(dbUser.isSellerApproved),
                    sellerApplicationStatus: dbUser.sellerApplicationStatus ?? "none",
                    sellerStatus: dbUser.sellerStatus ?? dbUser.sellerApplicationStatus ?? "none",
                    isBanned: Boolean(dbUser.isBanned),
                    profileImage: dbUser.profileImage ?? dbUser.avatar ?? dbUser.image,
                    phone: dbUser.phone,
                    address: dbUser.address,
                    businessName: dbUser.businessName,
                    businessDescription: dbUser.businessDescription,
                }
                : payload.user,
        }, "Login successful");
    }
    catch (error) {
        console.error("Login error:", error);
        errorResponse(res, "Invalid email or password", 401);
    }
}
/**
 * Register - Creates a user via Better Auth (real password hashing + session).
 * Supports role selection: "user" (active immediately) or "seller" (pending admin approval).
 */
export async function register(req, res) {
    try {
        const result = registerSchema.safeParse(req.body);
        if (!result.success) {
            errorResponse(res, "Validation failed", 400, result.error.flatten().fieldErrors);
            return;
        }
        const { email, password, name, role, profileImage, phone, address } = result.data;
        const normalizedEmail = email.toLowerCase();
        const usersCollection = getCollection("users");
        const existingUser = await usersCollection.findOne({ email: normalizedEmail });
        if (existingUser) {
            errorResponse(res, "User already exists with this email", 409);
            return;
        }
        const auth = await getAuthForRoute();
        const authRes = await auth.api.signUpEmail({
            body: {
                email: normalizedEmail,
                password,
                name,
                ...(profileImage ? { image: profileImage } : {}),
            },
            asResponse: true,
        });
        if (!authRes.ok) {
            const errBody = (await authRes.json().catch(() => null));
            errorResponse(res, errBody?.message ?? "Registration failed", authRes.status || 400);
            return;
        }
        // Forward Better Auth session cookies
        const setCookie = authRes.headers.getSetCookie?.() ?? [];
        if (setCookie.length > 0) {
            res.setHeader("Set-Cookie", setCookie);
        }
        const payload = (await authRes.json());
        const jwtToken = await issueJwtFromCookies(auth, setCookie);
        // Apply requested role & marketplace defaults in MongoDB
        const isSellerSignup = role === "seller";
        const now = new Date();
        const userId = payload.user?.id ? toObjectId(payload.user.id) : null;
        const filter = userId ? { _id: userId } : { email: normalizedEmail };
        const updatedUser = await usersCollection.findOneAndUpdate(filter, {
            $set: {
                role: isSellerSignup ? "seller" : "user",
                isSellerApproved: false,
                sellerApplicationStatus: isSellerSignup ? "pending" : "none",
                sellerStatus: isSellerSignup ? "pending" : "none",
                isBanned: false,
                ...(profileImage ? { profileImage, avatar: profileImage } : {}),
                ...(phone ? { phone } : {}),
                ...(address ? { address } : {}),
                updatedAt: now,
            },
        }, { returnDocument: "after", projection: { passwordHash: 0 } });
        successResponse(res, {
            token: jwtToken,
            user: updatedUser
                ? {
                    id: updatedUser._id?.toString(),
                    email: updatedUser.email,
                    name: updatedUser.name,
                    role: updatedUser.role,
                    isSellerApproved: Boolean(updatedUser.isSellerApproved),
                    sellerApplicationStatus: updatedUser.sellerApplicationStatus,
                    sellerStatus: updatedUser.sellerStatus,
                    isBanned: Boolean(updatedUser.isBanned),
                    profileImage: updatedUser.profileImage ?? updatedUser.avatar ?? updatedUser.image,
                    phone: updatedUser.phone,
                    address: updatedUser.address,
                    businessName: updatedUser.businessName,
                    businessDescription: updatedUser.businessDescription,
                }
                : payload.user,
        }, isSellerSignup
            ? "Registration successful. Your seller account is pending admin approval."
            : "Registration successful", 201);
    }
    catch (error) {
        console.error("Registration error:", error);
        errorResponse(res, "Internal server error", 500);
    }
}
/**
 * Re-export seller application submission from users controller
 * so legacy POST /api/auth/seller-application continues to work safely.
 */
export { submitSellerApplication } from "../../users/controllers/User.controller";
//# sourceMappingURL=auth.controller.js.map