import { Request, Response, NextFunction } from "express";
import { LOCAL_STORAGE_DIR } from "./storage.service.js";
import { ApiError } from "../../utils/ApiError.js";
import {
  uploadDocument as uploadDocumentService,
  getDocuments,
  getDocumentById,
  updateDocument,
  deleteDocument as deleteDocumentService,
  archiveDocument,
  restoreDocument,
  favoriteDocument,
  unfavoriteDocument,
  verifyDocument as verifyDocumentService,
  searchDocuments,
  filterDocuments,
  getRecentDocuments,
  getFavoriteDocuments,
  getDocumentForDownload,
  getDocumentForView,
  getDocumentSummary,
  getActivityTimeline,
  getNotifications,
} from "./document.service.js";
import {
  uploadDocumentSchema,
  updateDocumentSchema,
  searchDocumentsSchema,
  filterDocumentsSchema,
  getDocumentsSchema,
  verifyDocumentSchema,
  archiveDocumentSchema,
  pageParam,
  limitParam,
} from "./document.validation.js";

/**
 * Upload document — owner uploads to their own vault,
 * or an editor uploads to a vault they have editor access to.
 */
export const uploadDocument = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      return next(new ApiError(400, "FILE_REQUIRED", "No file provided"));
    }

    const { title, description, category, tags } = uploadDocumentSchema.parse(req.body);

    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const vaultOwnerId = req.body.vaultOwnerId as string | undefined;
    if (vaultOwnerId && vaultOwnerId !== userId) {
      return next(new ApiError(403, "VIEWER_CANNOT_UPLOAD", "Shared vault access is view-only"));
    }
    const effectiveOwnerId = userId;
    const effectiveOwnerName = req.user?.name || "Unknown";
    const effectiveOwnerEmail = req.user?.email || "";

    const document = await uploadDocumentService({
      file: req.file.buffer,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      title,
      description,
      category,
      tags,
      ownerId: effectiveOwnerId,
      ownerName: effectiveOwnerName,
      ownerEmail: effectiveOwnerEmail,
    });

    res.status(201).json({ data: document });
  } catch (error) {
    next(error);
  }
};

/**
 * List documents — owner's own docs, or a vault member viewing a shared vault.
 * Vault access: GET /api/documents?vaultOwnerId=:id
 */
export const listDocuments = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    // ── Vault member path ────────────────────────────────────────────────────
    const { vaultOwnerId, owner } = req.query;
    const targetOwner = vaultOwnerId ?? (owner === "all" || owner === "me" ? undefined : owner);
    if (targetOwner !== undefined && (typeof targetOwner !== "string" || !/^[a-f0-9]{24}$/i.test(targetOwner))) {
      return next(new ApiError(400, "INVALID_VAULT_ID", "Invalid vault owner ID"));
    }
    let allowedDocumentIds: string[] | undefined;
    if (targetOwner && targetOwner !== userId) {
      const { assertVaultAccess } = await import("../vault/vault.service.js");
      const grant = await assertVaultAccess(targetOwner, userId);
      if (grant.documentScope === "selected") allowedDocumentIds = (grant.documentIds ?? []).map(String);
    }

    const filters = getDocumentsSchema.parse(req.query);
    const result = await getDocuments({ ...filters, ownerId: targetOwner ?? userId, allowedDocumentIds });

    res.json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * Get document by ID
 */
export const getDocument = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { id } = req.params;
    const document = await getDocumentById(Array.isArray(id) ? id[0] : id, userId);

    res.json({ data: document });
  } catch (error) {
    next(error);
  }
};

/**
 * Update document
 */
export const patchDocument = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { id } = req.params;
    const updates = updateDocumentSchema.parse(req.body) as Partial<{
      title?: string;
      description?: string;
      category?: string;
      tags?: string[];
      status?: "pending" | "verified" | "rejected";
    }>;

    const document = await updateDocument(Array.isArray(id) ? id[0] : id, updates, userId);

    res.json({ data: document });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete document
 */
export const deleteDocument = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { id } = req.params;
    await deleteDocumentService(Array.isArray(id) ? id[0] : id, userId);

    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

/**
 * Archive document
 */
export const archiveDocumentController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { id } = req.params;
    const { reason  } = archiveDocumentSchema.parse(req.body);

    const document = await archiveDocument(Array.isArray(id) ? id[0] : id, userId, userId, reason);

    res.json({ data: document });
  } catch (error) {
    next(error);
  }
};

/**
 * Restore document
 */
export const restoreDocumentController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { id } = req.params;
    const document = await restoreDocument(Array.isArray(id) ? id[0] : id, userId);

    res.json({ data: document });
  } catch (error) {
    next(error);
  }
};

/**
 * Favorite document
 */
export const favoriteDocumentController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { id } = req.params;
    const document = await favoriteDocument(Array.isArray(id) ? id[0] : id, userId);

    res.json({ data: document });
  } catch (error) {
    next(error);
  }
};

/**
 * Unfavorite document
 */
export const unfavoriteDocumentController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { id } = req.params;
    const document = await unfavoriteDocument(Array.isArray(id) ? id[0] : id, userId);

    res.json({ data: document });
  } catch (error) {
    next(error);
  }
};

/**
 * Verify document
 */
export const verifyDocument = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { id } = req.params;
    const { status, notes } = verifyDocumentSchema.parse(req.body);

    const document = await verifyDocumentService(Array.isArray(id) ? id[0] : id, userId, userId, status as "verified" | "rejected", notes);

    res.json({ data: document });
  } catch (error) {
    next(error);
  }
};

/**
 * Search documents
 */
export const searchDocumentsController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { query, page, limit } = searchDocumentsSchema.parse(req.query);

    const result = await searchDocuments({
      query,
      page,
      limit,
      ownerId: userId,
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * Filter documents
 */
export const filterDocumentsController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const filters = filterDocumentsSchema.parse(req.query);

    const result = await filterDocuments({
      ...filters,
      ownerId: userId,
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * Get recent documents
 */
export const getRecentDocumentsController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const limit = limitParam.parse(req.query.limit ?? "10");
    const documents = await getRecentDocuments(userId, limit);

    res.json({ data: documents });
  } catch (error) {
    next(error);
  }
};

/**
 * Get favorite documents
 */
export const getFavoriteDocumentsController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const page = pageParam.parse(req.query.page);
    const limit = limitParam.parse(req.query.limit);

    const result = await getFavoriteDocuments(userId, page, limit);

    res.json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * Get document download URL or stream the file directly for local storage
 */
export const getDownloadUrl = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { id } = req.params;
    const { document, url, isLocal, localKey } = await getDocumentForDownload(
      Array.isArray(id) ? id[0] : id,
      userId
    );

    if (isLocal) {
      res.setHeader("Cache-Control", "private, no-store");
      res.attachment(document.fileName || `document-${id}`);
      res.type(document.mimeType || "application/octet-stream");
      res.sendFile(localKey, { root: LOCAL_STORAGE_DIR }, (error) => {
        if (error) {
          next("status" in error && error.status === 404
            ? new ApiError(404, "FILE_NOT_FOUND", "File not found")
            : error);
        }
      });
      return;
    }

    // For S3 presigned URLs — return the URL for the frontend to redirect to
    res.setHeader("Cache-Control", "private, no-store");
    res.json({ data: { url } });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/documents/:id/view — stream bytes INLINE for view-only render.
 *
 * Accessible by the owner or ANY active vault member (viewer or editor). Unlike
 * the download route, it emits `Content-Disposition: inline`, never hands the
 * client a presigned/downloadable URL, and does not increment downloadCount — so
 * a viewer can SEE the document but cannot save it.
 */
export const viewDocument = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const { id } = req.params;
    const { buffer, mimeType, fileName } = await getDocumentForView(
      Array.isArray(id) ? id[0] : id,
      userId
    );

    res.setHeader("Content-Type", mimeType);
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${encodeURIComponent(fileName)}"`
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    res.send(buffer);
  } catch (error) {
    next(error);
  }
};

/**
 * Get document summary stats
 */
export const getSummary = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const summary = await getDocumentSummary(userId);

    res.json({ data: summary });
  } catch (error) {
    next(error);
  }
};

/**
 * Get activity timeline
 */
export const getActivityTimelineController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const limit = limitParam.parse(req.query.limit);
    const activities = await getActivityTimeline(userId, limit);

    res.json({ data: activities });
  } catch (error) {
    next(error);
  }
};

/**
 * Get notifications
 */
export const getNotificationsController = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    if (!userId) {
      return next(new ApiError(401, "UNAUTHORIZED", "User not authenticated"));
    }

    const limit = limitParam.parse(req.query.limit ?? "10");
    const notifications = await getNotifications(userId, limit);

    res.json({ data: notifications });
  } catch (error) {
    next(error);
  }
};
