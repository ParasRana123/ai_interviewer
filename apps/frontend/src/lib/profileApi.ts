import axios from "axios";
import { getBackendUrl } from "./config";
import type { UserProfile } from "@/types/profile";

const PROFILE_STORAGE_PREFIX = "AI_INTERVIEWER_PROFILE_";

function getCacheKey(userId: string): string {
  return `${PROFILE_STORAGE_PREFIX}${userId}`;
}

export function readCachedProfile(userId: string): UserProfile | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(getCacheKey(userId));
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export function writeCachedProfile(profile: UserProfile): void {
  if (typeof window === "undefined" || !window.localStorage || !profile.userId) return;
  try {
    window.localStorage.setItem(getCacheKey(profile.userId), JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

async function requestWithV1Fallback<T>(
  method: "get" | "put" | "post",
  path: string,
  data?: unknown,
  config?: Record<string, unknown>
): Promise<T> {
  const baseUrl = getBackendUrl();
  const primaryUrl = `${baseUrl}/api/v1${path}`;
  const fallbackUrl = `${baseUrl}${path}`;

  try {
    const response =
      method === "get"
        ? await axios.get<T>(primaryUrl, config)
        : method === "put"
        ? await axios.put<T>(primaryUrl, data, config)
        : await axios.post<T>(primaryUrl, data, config);
    return response.data;
  } catch (err: any) {
    if (err?.response?.status === 404) {
      const response =
        method === "get"
          ? await axios.get<T>(fallbackUrl, config)
          : method === "put"
          ? await axios.put<T>(fallbackUrl, data, config)
          : await axios.post<T>(fallbackUrl, data, config);
      return response.data;
    }
    throw err;
  }
}

export async function fetchProfile(userId: string): Promise<{
  profile: UserProfile | null;
  fromCache: boolean;
}> {
  try {
    const data = await requestWithV1Fallback<{ success: boolean; profile: UserProfile | null }>(
      "get",
      `/profile/${encodeURIComponent(userId)}`,
      undefined,
      { timeout: 15000 }
    );
    if (data?.profile) {
      writeCachedProfile(data.profile);
      return { profile: data.profile, fromCache: false };
    }
    return { profile: readCachedProfile(userId), fromCache: false };
  } catch (err) {
    const cached = readCachedProfile(userId);
    if (cached) {
      return { profile: cached, fromCache: true };
    }
    throw err;
  }
}

export async function saveProfile(profile: UserProfile): Promise<{
  profile: UserProfile;
  savedRemotely: boolean;
}> {
  writeCachedProfile(profile);
  try {
    const data = await requestWithV1Fallback<{ success: boolean; profile: UserProfile }>(
      "put",
      "/profile",
      profile,
      { timeout: 20000 }
    );
    if (data?.profile) {
      writeCachedProfile(data.profile);
      return { profile: data.profile, savedRemotely: true };
    }
    return { profile, savedRemotely: true };
  } catch (err) {
    console.warn("Failed to persist profile remotely, kept in local cache:", err);
    return { profile, savedRemotely: false };
  }
}

export async function uploadResumeForProfile(
  file: File,
  userId?: string
): Promise<Partial<UserProfile>> {
  const formData = new FormData();
  formData.append("resume", file);
  if (userId) {
    formData.append("userId", userId);
  }

  const res = await requestWithV1Fallback<{
    success: boolean;
    data: Partial<UserProfile>;
  }>("post", "/profile/upload-resume", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 60000,
  });

  if (!res?.success || !res?.data) {
    throw new Error("Unexpected response from resume extraction endpoint.");
  }

  return res.data;
}
