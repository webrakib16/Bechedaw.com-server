import { Request, Response } from "express";
/**
 * Challenge 2: Advanced Search, Filtering, Sorting & Pagination via MongoDB query operators.
 */
export declare function getListings(req: Request, res: Response): Promise<void>;
export declare function getFeaturedListings(_req: Request, res: Response): Promise<void>;
export declare function getListing(req: Request, res: Response): Promise<void>;
export declare function createListing(req: Request, res: Response): Promise<void>;
export declare function updateListing(req: Request, res: Response): Promise<void>;
export declare function deleteListing(req: Request, res: Response): Promise<void>;
export declare function getMyListings(req: Request, res: Response): Promise<void>;
export declare function approveListing(req: Request, res: Response): Promise<void>;
export declare function rejectListing(req: Request, res: Response): Promise<void>;
export declare function toggleFeatureListing(req: Request, res: Response): Promise<void>;
//# sourceMappingURL=Listing.controller.d.ts.map