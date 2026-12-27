/**
 * Search Service - Handles global search functionality
 */

import { DocumentModel } from "../documents/document.model.js";
import { VaultMember } from "../vault/vaultMember.model.js";
import { ApiError } from "../../utils/ApiError.js";

interface SearchOptions {
  query: string;
  userId: string;
  filters?: {
    category?: string;
    status?: string;
    verificationStatus?: string;
    isArchived?: boolean;
    isFavorite?: boolean;
    tags?: string[];
  };
  includeShared?: boolean;
  page?: number;
  limit?: number;
}

interface SearchResult {
  documents: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Global search with full text search
 */
export const globalSearch = async (options: SearchOptions): Promise<SearchResult> => {
  const { query, userId, filters, includeShared, page = 1, limit = 20 } = options;

  if (typeof query !== "string") {
    throw new ApiError(400, "INVALID_QUERY", "Query must be a string");
  }

  if (!query || query.trim().length < 2) {
    return {
      documents: [],
      total: 0,
      page,
      limit,
      totalPages: 0,
    };
  }

  const skip = (page - 1) * limit;
  const searchQuery = query.trim();

  // Build base query
  const baseQuery: any = {
    $text: { $search: searchQuery },
  };

  // Add filters safely
  if (filters) {
    if (filters.category && typeof filters.category === "string") {
      baseQuery.category = filters.category;
    }
    if (filters.status && typeof filters.status === "string") {
      baseQuery.status = filters.status;
    }
    if (filters.verificationStatus && typeof filters.verificationStatus === "string") {
      baseQuery.verificationStatus = filters.verificationStatus;
    }
    if (filters.isArchived !== undefined) {
      baseQuery.isArchived = Boolean(filters.isArchived);
    }
    if (filters.isFavorite !== undefined) {
      baseQuery.isFavorite = Boolean(filters.isFavorite);
    }
    if (filters.tags && Array.isArray(filters.tags)) {
      baseQuery.tags = { $in: filters.tags.filter((t: any) => typeof t === "string") };
    }
  }

  if (includeShared) {
    const grants = await VaultMember.find({ memberUserId: userId, status: "active" })
      .select("vaultOwnerId documentScope documentIds").lean();
    baseQuery.$or = [
      { owner: userId },
      ...grants.map(grant => grant.documentScope === "selected"
        ? { owner: grant.vaultOwnerId, _id: { $in: grant.documentIds ?? [] } }
        : { owner: grant.vaultOwnerId }),
    ];
  } else {
    baseQuery.owner = userId;
  }

  const [documents, total] = await Promise.all([
    DocumentModel.find(baseQuery)
      .select("-storageKey -hash -checksum")
      .skip(skip)
      .limit(limit)
      .sort({ score: { $meta: "textScore" }, createdAt: -1 })
      .lean(),
    DocumentModel.countDocuments(baseQuery),
  ]);

  return {
    documents,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};

/**
 * Search by specific field
 */
export const searchByField = async (field: string, value: string, userId?: string): Promise<any[]> => {
  const allowedFields = ["title", "description", "category", "status", "tags", "verificationStatus"];
  if (!allowedFields.includes(field)) {
    throw new ApiError(400, "INVALID_FIELD", "Invalid search field");
  }
  if (typeof value !== "string") {
    throw new ApiError(400, "INVALID_VALUE", "Search value must be a string");
  }
  if (userId !== undefined && typeof userId !== "string") {
    throw new ApiError(400, "INVALID_USER_ID", "User ID must be a string");
  }

  // Prevent RegExp injection by escaping special characters
  const escapedValue = value.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
  const query: any = { [field]: { $regex: escapedValue, $options: "i" } };
  
  if (userId) {
    query.owner = String(userId);
  }

  const documents = await DocumentModel.find(query)
    .select("-storageKey -hash -checksum")
    .limit(50)
    .lean();

  return documents;
};

/**
 * Get search suggestions
 */
export const getSearchSuggestions = async (query: string, userId?: string): Promise<string[]> => {
  if (typeof query !== "string") return [];
  if (!query || query.trim().length < 2) return [];
  if (userId !== undefined && typeof userId !== "string") {
    throw new ApiError(400, "INVALID_USER_ID", "User ID must be a string");
  }

  const searchQuery = query.trim();
  const baseQuery: any = {
    $text: { $search: searchQuery },
  };

  if (userId) {
    baseQuery.owner = String(userId);
  }

  const documents = await DocumentModel.find(baseQuery)
    .select("title tags category")
    .limit(10)
    .lean();

  const suggestions = new Set<string>();
  
  documents.forEach((doc) => {
    suggestions.add(doc.title);
    doc.tags?.forEach((tag: string) => suggestions.add(tag));
    suggestions.add(doc.category);
  });

  return Array.from(suggestions).slice(0, 10);
};

/**
 * Get recent searches for a user (stored in user document)
 */
export const getRecentSearches = async (userId: string): Promise<string[]> => {
  // This would be stored in user document in a real implementation
  // For now, return empty array
  return [];
};

/**
 * Save recent search
 */
export const saveRecentSearch = async (userId: string, query: string): Promise<void> => {
  // This would be stored in user document in a real implementation
  // For now, do nothing
};
