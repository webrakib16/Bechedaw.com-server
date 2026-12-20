/**
 * Safely extract a single string param from Express v5 req.params values
 * (which are typed as `string | string[] | undefined`).
 */
export function getParam(value) {
    if (Array.isArray(value)) {
        return value[0] ?? "";
    }
    return typeof value === "string" ? value : "";
}
/**
 * Safely extract a single string query value from Express req.query.
 */
export function getQueryString(value) {
    if (typeof value === "string") {
        const trimmed = value.trim();
        return trimmed.length > 0 ? trimmed : undefined;
    }
    if (Array.isArray(value) && typeof value[0] === "string") {
        const trimmed = value[0].trim();
        return trimmed.length > 0 ? trimmed : undefined;
    }
    return undefined;
}
//# sourceMappingURL=params.js.map