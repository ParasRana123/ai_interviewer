import axios from "axios";

const HANDLE_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

export async function getCodeforcesStats(handle: string) {
  const clean = handle.trim();
  if (!HANDLE_PATTERN.test(clean)) {
    return null;
  }

  try {
    const { data } = await axios.get(
      `https://codeforces.com/api/user.info?handles=${encodeURIComponent(clean)}`,
      {
        timeout: 5000,
      }
    );
    return data?.result?.[0] || null;
  } catch (err: any) {
    console.warn(`Could not fetch Codeforces stats for ${clean}:`, err?.message || err);
    return null;
  }
}
