import { requestWithApiFallback } from "./api";
import {
  PROFILE_ROLE_OPTIONS,
  type ProfileMap,
  type ProfileRole,
  type UserProfile,
} from "@/types/profile";

const PROFILE_STORAGE_PREFIX = "AI_INTERVIEWER_PROFILE_";

function getRoleCacheKey(userId: string, role: ProfileRole): string {
  return `${PROFILE_STORAGE_PREFIX}${userId}_${role}`;
}

export function readCachedProfile(userId: string, role: ProfileRole): UserProfile | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(getRoleCacheKey(userId, role));
    if (raw) {
      const parsed = JSON.parse(raw) as UserProfile;
      return { ...parsed, role: parsed.role ?? role };
    }
    // Migrate legacy single-profile key to SDE if present
    if (role === "SDE") {
      const legacyRaw = window.localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${userId}`);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as UserProfile;
        return { ...legacy, role: "SDE" };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function readAllCachedProfiles(userId: string): ProfileMap {
  return {
    SDE: readCachedProfile(userId, "SDE"),
    ML: readCachedProfile(userId, "ML"),
    DATA_ENGINEER: readCachedProfile(userId, "DATA_ENGINEER"),
  };
}

export function writeCachedProfile(profile: UserProfile): void {
  if (typeof window === "undefined" || !window.localStorage || !profile.userId) return;
  try {
    const role = profile.role ?? "SDE";
    window.localStorage.setItem(
      getRoleCacheKey(profile.userId, role),
      JSON.stringify({ ...profile, role })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function removeCachedProfile(userId: string, role: ProfileRole): void {
  if (typeof window === "undefined" || !window.localStorage || !userId) return;
  try {
    window.localStorage.removeItem(getRoleCacheKey(userId, role));
    if (role === "SDE") {
      window.localStorage.removeItem(`${PROFILE_STORAGE_PREFIX}${userId}`);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function fetchAllProfiles(userId: string): Promise<{
  profiles: ProfileMap;
  fromCache: boolean;
}> {
  try {
    const data = await requestWithApiFallback<{
      success: boolean;
      profile?: UserProfile | null;
      profiles?: Partial<ProfileMap>;
    }>("get", `/profile/${encodeURIComponent(userId)}`, undefined, { timeout: 15000 });

    const cached = readAllCachedProfiles(userId);
    const profiles: ProfileMap = {
      SDE: data?.profiles?.SDE ?? (data?.profile?.role === "SDE" ? data.profile : null) ?? cached.SDE,
      ML: data?.profiles?.ML ?? (data?.profile?.role === "ML" ? data.profile : null) ?? cached.ML,
      DATA_ENGINEER:
        data?.profiles?.DATA_ENGINEER ??
        (data?.profile?.role === "DATA_ENGINEER" ? data.profile : null) ??
        cached.DATA_ENGINEER,
    };

    for (const option of PROFILE_ROLE_OPTIONS) {
      const item = profiles[option.id];
      if (item) {
        writeCachedProfile({ ...item, role: option.id });
      }
    }

    return { profiles, fromCache: false };
  } catch (err) {
    const cached = readAllCachedProfiles(userId);
    const hasAny = Object.values(cached).some(Boolean);
    if (hasAny) {
      return { profiles: cached, fromCache: true };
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
    const data = await requestWithApiFallback<{ success: boolean; profile: UserProfile }>(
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

export async function deleteRoleProfile(
  userId: string,
  role: ProfileRole
): Promise<{ deletedRemotely: boolean }> {
  removeCachedProfile(userId, role);
  try {
    await requestWithApiFallback<{ success: boolean; deleted: boolean }>(
      "delete",
      `/profile/${encodeURIComponent(userId)}/${encodeURIComponent(role)}`,
      undefined,
      { timeout: 15000 }
    );
    return { deletedRemotely: true };
  } catch (err) {
    console.warn("Failed to delete role profile remotely:", err);
    return { deletedRemotely: false };
  }
}

export async function uploadResumeForProfile(
  file: File,
  userId: string | undefined,
  role: ProfileRole
): Promise<Partial<UserProfile>> {
  const formData = new FormData();
  formData.append("resume", file);
  formData.append("role", role);
  if (userId) {
    formData.append("userId", userId);
  }

  const res = await requestWithApiFallback<{
    success: boolean;
    role?: ProfileRole;
    data: Partial<UserProfile>;
  }>("post", "/profile/upload-resume", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 60000,
  });

  if (!res?.success || !res?.data) {
    throw new Error("Unexpected response from resume extraction endpoint.");
  }

  return { ...res.data, role: res.data.role ?? role };
}
