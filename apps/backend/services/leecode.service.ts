import axios from "axios";

const HANDLE_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

export function buildLeetcodeQueryPayload(username: string) {
  return {
    query: `
      query getUserProfile($username: String!) {
        matchedUser(username: $username) {
          submitStats {
            acSubmissionNum {
              difficulty
              count
            }
          }
        }
      }
    `,
    variables: { username },
  };
}

export async function getLeetcodeStats(username: string) {
  const clean = username.trim();
  if (!HANDLE_PATTERN.test(clean)) {
    return null;
  }

  try {
    const payload = buildLeetcodeQueryPayload(clean);
    const { data } = await axios.post("https://leetcode.com/graphql", payload, {
      headers: {
        "Content-Type": "application/json",
        Referer: "https://leetcode.com",
        "User-Agent": "AI-Interviewer-App",
      },
      timeout: 5000,
    });
    return data?.data?.matchedUser?.submitStats?.acSubmissionNum || null;
  } catch (err: any) {
    console.warn(`Could not fetch LeetCode stats for ${clean}:`, err?.message || err);
    return null;
  }
}
