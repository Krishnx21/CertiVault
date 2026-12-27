import { permitsDocument, getActiveGrant } from "../vault/vault.access.js";
import { Request, Response, NextFunction } from "express";
import { isValidObjectId } from "mongoose";
import { DocumentModel } from "../documents/document.model.js";
import { ApiError } from "../../utils/ApiError.js";

/** Shared members can read verification summaries. Only owners can change them. */
export function requireVerificationAccess(allowShared = false) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.documentId;
      const userId = req.user?.userId;
      if (!userId) return next(new ApiError(401, "UNAUTHORIZED", "Not authenticated"));
      if (typeof id !== "string" || !isValidObjectId(id)) {
        return next(new ApiError(404, "DOCUMENT_NOT_FOUND", "Document not found"));
      }
      const document = await DocumentModel.findById(id).select("owner").lean();
      if (!document) return next(new ApiError(404, "DOCUMENT_NOT_FOUND", "Document not found"));
      const owner = document.owner.toString();
      if (owner === userId) return next();
      const grant = allowShared ? await getActiveGrant(owner, userId) : null;
      if (grant && permitsDocument(grant, id)) {
        res.locals.sharedVerification = true;
        return next();
      }
      return next(new ApiError(404, "DOCUMENT_NOT_FOUND", "Document not found or access denied"));
    } catch (error) {
      next(error);
    }
  };
}
