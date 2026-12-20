export function successResponse(res, data, message = "Success", statusCode = 200) {
    res.status(statusCode).json({
        success: true,
        message,
        data,
        error: null,
    });
}
export function errorResponse(res, error, statusCode = 400, details) {
    res.status(statusCode).json({
        success: false,
        message: error,
        data: null,
        error,
        ...(details !== undefined ? { details } : {}),
    });
}
export function notFoundResponse(res, message = "Not found") {
    errorResponse(res, message, 404);
}
//# sourceMappingURL=apiResponse.js.map