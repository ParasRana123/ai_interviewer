import { requestWithApiFallback } from "./api";
import type { ProfileRole, UserProfile } from "@/types/profile";

export async function parseResumeForInterviewPreview(
  file: File,
  role: ProfileRole
): Promise<Partial<UserProfile>> {
  const formData = new FormData();
  formData.append("resume", file);
  formData.append("role", role);

  const res = await requestWithApiFallback<{
    success: boolean;
    role?: ProfileRole;
    data: Partial<UserProfile>;
  }>("post", "/interview/parse-preview", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 60000,
  });

  if (!res?.success || !res?.data) {
    throw new Error("Unexpected response from resume preview parser.");
  }

  return {
    ...res.data,
    role: res.data.role ?? role,
    resumeFileName: res.data.resumeFileName ?? file.name,
  };
}

export async function createInterviewFromProfile(
  profile: UserProfile
): Promise<{ interviewId: string; role: ProfileRole }> {
  const res = await requestWithApiFallback<{
    success: boolean;
    interviewId: string;
    role?: ProfileRole;
  }>(
    "post",
    "/interview/create-from-profile",
    {
      role: profile.role,
      fullName: profile.fullName.trim() || "Candidate",
      email: profile.email,
      phone: profile.phone,
      linkedinUrl: profile.linkedinUrl,
      githubUrl: profile.githubUrl,
      portfolioUrl: profile.portfolioUrl,
      professionalSummary: profile.professionalSummary,
      education: profile.education,
      experience: profile.experience,
      projects: profile.projects,
      skills: profile.skills,
      achievements: profile.achievements,
    },
    { timeout: 30000 }
  );

  if (!res?.success || !res?.interviewId) {
    throw new Error("Failed to create interview session from profile.");
  }

  return {
    interviewId: res.interviewId,
    role: res.role ?? profile.role,
  };
}
