import axios, { type AxiosRequestConfig } from "axios";
import { getBackendUrl } from "./config";

export type HttpMethod = "get" | "post" | "put" | "delete";

/**
 * Executes an API request against `/api/v1<path>` and falls back to `<path>`
 * if the backend or proxy returns 404 for the versioned prefix.
 */
export async function requestWithApiFallback<T>(
  method: HttpMethod,
  path: string,
  data?: unknown,
  config?: AxiosRequestConfig
): Promise<T> {
  const baseUrl = getBackendUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const primaryUrl = `${baseUrl}/api/v1${normalizedPath}`;
  const fallbackUrl = `${baseUrl}${normalizedPath}`;

  const execute = (url: string) => {
    if (method === "get") return axios.get<T>(url, config);
    if (method === "put") return axios.put<T>(url, data, config);
    if (method === "delete") return axios.delete<T>(url, config);
    return axios.post<T>(url, data, config);
  };

  try {
    const response = await execute(primaryUrl);
    return response.data;
  } catch (err: any) {
    if (err?.response?.status === 404) {
      const response = await execute(fallbackUrl);
      return response.data;
    }
    throw err;
  }
}

export function extractApiErrorMessage(err: any, fallback: string): string {
  if (err?.response?.data?.message && typeof err.response.data.message === "string") {
    return err.response.data.message;
  }
  if (err?.response?.data?.error && typeof err.response.data.error === "string") {
    return err.response.data.error;
  }
  if (err?.code === "ECONNABORTED") {
    return "Request timed out. The server may be waking up—please try again.";
  }
  if (err?.message?.includes("Network Error") || !err?.response) {
    return "Could not reach the backend server. Please check your connection or backend URL.";
  }
  if (typeof err?.message === "string" && err.message.trim()) {
    return err.message;
  }
  return fallback;
}
