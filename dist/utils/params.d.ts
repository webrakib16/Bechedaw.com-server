/**
 * Safely extract a single string param from Express v5 req.params values
 * (which are typed as `string | string[] | undefined`).
 */
export declare function getParam(value: string | string[] | undefined): string;
/**
 * Safely extract a single string query value from Express req.query.
 */
export declare function getQueryString(value: unknown): string | undefined;
//# sourceMappingURL=params.d.ts.map