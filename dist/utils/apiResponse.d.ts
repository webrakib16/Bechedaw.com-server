import type { Response } from "express";
export declare function successResponse<T>(res: Response, data: T, message?: string, statusCode?: number): void;
export declare function errorResponse(res: Response, error: string, statusCode?: number, details?: unknown): void;
export declare function notFoundResponse(res: Response, message?: string): void;
//# sourceMappingURL=apiResponse.d.ts.map