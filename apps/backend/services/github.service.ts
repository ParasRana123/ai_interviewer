import axios from "axios";

const HANDLE_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

export async function getGithuStats(username: string) {
  const clean = username.trim();
  if (!HANDLE_PATTERN.test(clean)) {
    return null;
  }

  try {
    const { data } = await axios.get(`https://api.github.com/users/${encodeURIComponent(clean)}`, {
      headers: {
        "User-Agent": "AI-Interviewer-App",
        Accept: "application/vnd.github.v3+json",
      },
      timeout: 5000,
    });
    return {
      followers: data.followers ?? 0,
      following: data.following ?? 0,
      repos: data.public_repos ?? data.repos ?? 0,
      bio: data.bio ?? null,
    };
  } catch (err: any) {
    console.warn(`Could not fetch GitHub stats for ${clean}:`, err?.message || err);
    return null;
  }
}
