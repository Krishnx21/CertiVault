const configuredApi = import.meta.env.VITE_API_URL?.trim();

export const API_BASE_URL = (
  configuredApi || (import.meta.env.DEV ? "/" : "https://certivault-ixzb.onrender.com")
).replace(/\/+$/, "");
