import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { useUser } from "@clerk/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Globe,
  Linkedin,
  Loader2,
  Mail,
  Mic,
  Phone,
  Sparkles,
  UploadCloud,
  User,
} from "lucide-react";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { EducationSection } from "./profile/EducationSection";
import { ExperienceSection } from "./profile/ExperienceSection";
import { ProjectsSection } from "./profile/ProjectsSection";
import { SkillsAchievementsSection } from "./profile/SkillsAchievementsSection";
import { INTERVIEW_ROLE_CARDS } from "./InterviewRoleSelect";
import { fetchAllProfiles, saveProfile } from "@/lib/profileApi";
import {
  createInterviewFromProfile,
  parseResumeForInterviewPreview,
} from "@/lib/interviewApi";
import { extractApiErrorMessage } from "@/lib/api";
import {
  PROFILE_ROLE_OPTIONS,
  createEmptyProfile,
  isRoleProfileConfigured,
  type ProfileRole,
  type UserProfile,
} from "@/types/profile";

const SLUG_TO_ROLE: Record<string, ProfileRole> = {
  sde: "SDE",
  ml: "ML",
  "data-engineer": "DATA_ENGINEER",
};

const textareaClasses =
  "border-input placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground ring-ring/10 dark:ring-ring/20 outline-ring/50 flex min-h-[100px] w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] focus-visible:ring-4 focus-visible:outline-1 disabled:cursor-not-allowed disabled:opacity-50";

export function RoleInterviewSetup() {
  const { role: roleSlug } = useParams<{ role: string }>();
  const navigate = useNavigate();
  const { user, isLoaded } = useUser();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resolvedRole = roleSlug ? SLUG_TO_ROLE[roleSlug.toLowerCase()] : undefined;

  const clerkDefaults = useMemo(
    () => ({
      fullName: user?.fullName?.trim() || "",
      email: user?.primaryEmailAddress?.emailAddress?.trim() || "",
    }),
    [user?.fullName, user?.primaryEmailAddress?.emailAddress]
  );

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [hasStoredProfile, setHasStoredProfile] = useState(false);
  const [hasPreviewData, setHasPreviewData] = useState(false);
  const [draftProfile, setDraftProfile] = useState<UserProfile>(() =>
    createEmptyProfile("", resolvedRole ?? "SDE")
  );
  const [parsingResume, setParsingResume] = useState(false);
  const [startingInterview, setStartingInterview] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [saveBackToProfile, setSaveBackToProfile] = useState(false);
  const [showReplaceUploader, setShowReplaceUploader] = useState(false);

  useEffect(() => {
    if (!resolvedRole || !isLoaded || !user) return;
    let active = true;

    setLoadingProfile(true);
    fetchAllProfiles(user.id)
      .then(({ profiles }) => {
        if (!active) return;
        const stored = profiles[resolvedRole];
        if (stored && isRoleProfileConfigured(stored)) {
          setDraftProfile({
            ...createEmptyProfile(user.id, resolvedRole, clerkDefaults),
            ...stored,
            fullName: stored.fullName || clerkDefaults.fullName,
            email: stored.email || clerkDefaults.email,
          });
          setHasStoredProfile(true);
          setHasPreviewData(true);
          setSaveBackToProfile(false);
        } else {
          // Carry over basic contact info if available from another role, without marking as stored
          const fallbackContact = profiles.SDE ?? profiles.ML ?? profiles.DATA_ENGINEER;
          setDraftProfile(
            createEmptyProfile(user.id, resolvedRole, {
              fullName: fallbackContact?.fullName || clerkDefaults.fullName,
              email: fallbackContact?.email || clerkDefaults.email,
            })
          );
          setHasStoredProfile(false);
          setHasPreviewData(false);
          setSaveBackToProfile(true);
        }
      })
      .catch(() => {
        if (!active) return;
        setDraftProfile(createEmptyProfile(user.id, resolvedRole, clerkDefaults));
        setHasStoredProfile(false);
        setHasPreviewData(false);
        setSaveBackToProfile(true);
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [resolvedRole, isLoaded, user, clerkDefaults]);

  if (!resolvedRole) {
    return <Navigate to="/ai-interview" replace />;
  }

  const roleCard =
    INTERVIEW_ROLE_CARDS.find((c) => c.role === resolvedRole) ?? INTERVIEW_ROLE_CARDS[0]!;
  const roleMeta =
    PROFILE_ROLE_OPTIONS.find((r) => r.id === resolvedRole) ?? PROFILE_ROLE_OPTIONS[0]!;

  function updateField<K extends keyof UserProfile>(field: K, value: UserProfile[K]) {
    setDraftProfile((prev) => ({ ...prev, [field]: value }));
  }

  async function handleResumeFile(file: File | undefined) {
    if (!file || !resolvedRole) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Please select a valid PDF file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size exceeds 10MB limit. Please upload a smaller PDF.");
      return;
    }

    setParsingResume(true);
    try {
      const extracted = await parseResumeForInterviewPreview(file, resolvedRole);
      setDraftProfile((prev) => ({
        ...prev,
        userId: user?.id || prev.userId,
        role: resolvedRole,
        fullName: extracted.fullName || prev.fullName,
        email: extracted.email || prev.email,
        phone: extracted.phone || prev.phone,
        linkedinUrl: extracted.linkedinUrl || prev.linkedinUrl,
        githubUrl: extracted.githubUrl || prev.githubUrl,
        portfolioUrl: extracted.portfolioUrl || prev.portfolioUrl,
        professionalSummary: extracted.professionalSummary || prev.professionalSummary,
        resumeFileName: extracted.resumeFileName ?? file.name,
        education:
          extracted.education && extracted.education.length > 0
            ? extracted.education
            : prev.education,
        experience:
          extracted.experience && extracted.experience.length > 0
            ? extracted.experience
            : prev.experience,
        projects:
          extracted.projects && extracted.projects.length > 0
            ? extracted.projects
            : prev.projects,
        skills: extracted.skills && extracted.skills.length > 0 ? extracted.skills : prev.skills,
        achievements:
          extracted.achievements && extracted.achievements.length > 0
            ? extracted.achievements
            : prev.achievements,
      }));
      setHasPreviewData(true);
      setShowReplaceUploader(false);
      toast.success(`Parsed "${file.name}". Review or edit your details below before starting.`);
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err, "Failed to parse resume PDF. Please try again."));
    } finally {
      setParsingResume(false);
    }
  }

  async function handleStartInterview(e?: React.FormEvent) {
    e?.preventDefault();
    if (!resolvedRole) return;

    const finalProfile: UserProfile = {
      ...draftProfile,
      userId: user?.id || draftProfile.userId,
      role: resolvedRole,
      fullName: draftProfile.fullName.trim() || clerkDefaults.fullName || "Candidate",
    };

    setStartingInterview(true);
    try {
      if (saveBackToProfile && finalProfile.userId) {
        await saveProfile(finalProfile).catch(() => {});
      }

      const { interviewId } = await createInterviewFromProfile(finalProfile);
      toast.success(`Starting your ${roleCard.title}...`);
      navigate(`/interview/${interviewId}`);
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err, "Could not start interview session."));
    } finally {
      setStartingInterview(false);
    }
  }

  if (loadingProfile) {
    return (
      <div className="min-h-[calc(100vh-4rem)] w-full flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">
          Checking your saved {roleMeta.label}...
        </p>
      </div>
    );
  }

  const RoleIcon = roleCard.icon;

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full py-8 px-4 sm:px-6 bg-gradient-to-b from-background via-background/95 to-muted/20">
      <div className="mx-auto max-w-4xl space-y-6 pb-12">
        {/* Top Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/ai-interview"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Choose Different Role</span>
          </Link>

          <Link
            to="/profile"
            className="text-xs font-medium text-primary hover:underline"
          >
            Open Candidate Profile Page
          </Link>
        </div>

        {/* Role Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-card border rounded-2xl p-5 shadow-sm">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${roleCard.iconBg}`}
            >
              <RoleIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {roleCard.title}
                </h1>
                {hasStoredProfile && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Auto-loaded from Profile</span>
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-1">{roleCard.focus}</p>
            </div>
          </div>

          {hasPreviewData && (
            <Button
              type="button"
              onClick={() => void handleStartInterview()}
              disabled={startingInterview || parsingResume}
              className="gap-2 shrink-0"
            >
              {startingInterview ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Starting...</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span>Start {roleCard.title}</span>
                </>
              )}
            </Button>
          )}
        </div>

        {/* Resume Upload Section (shown automatically if no stored profile OR when user clicks Replace Resume) */}
        {(!hasPreviewData || showReplaceUploader) && (
          <Card className="rounded-2xl shadow-md">
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <span>
                      {hasPreviewData
                        ? `Change Resume for ${roleCard.title}`
                        : `Upload ${roleMeta.resumeLabel} to Begin`}
                    </span>
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {hasStoredProfile
                      ? "Upload a different PDF resume just for this interview session. Your extracted preview below will update automatically."
                      : `No ${roleMeta.label} is saved on your Profile page yet. Upload your resume PDF below to extract your details and start the interview.`}
                  </CardDescription>
                </div>
                {hasPreviewData && showReplaceUploader && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowReplaceUploader(false)}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!parsingResume) setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (!parsingResume && e.dataTransfer.files?.length) {
                    void handleResumeFile(e.dataTransfer.files[0]);
                  }
                }}
                onClick={() => !parsingResume && fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-all flex flex-col items-center justify-center gap-3 ${
                  parsingResume
                    ? "border-primary/40 bg-primary/5 cursor-wait"
                    : isDragging
                    ? "border-primary bg-primary/5 cursor-pointer"
                    : "border-border hover:border-primary/50 hover:bg-muted/40 cursor-pointer"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  disabled={parsingResume}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    void handleResumeFile(file);
                    e.target.value = "";
                  }}
                />
                <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                  {parsingResume ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <UploadCloud className="w-6 h-6" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    {parsingResume
                      ? `Extracting ${roleMeta.resumeLabel} with Gemini AI...`
                      : `Click to upload or drag & drop your ${roleMeta.resumeLabel} (PDF)`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    PDF up to 10MB &mdash; extracts Name, Skills, Education, Experience & Projects
                  </p>
                </div>
              </div>

              {!hasPreviewData && (
                <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                  <span>Prefer entering details without uploading a PDF?</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setHasPreviewData(true)}
                  >
                    Fill Details Manually
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Preview & Edit Section */}
        {hasPreviewData && (
          <form onSubmit={handleStartInterview} className="space-y-6">
            {/* Resume Status & Replace Bar */}
            {!showReplaceUploader && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {draftProfile.resumeFileName
                        ? `Active Resume: ${draftProfile.resumeFileName}`
                        : "Manual Interview Profile"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Review or edit any field below before starting your interview.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowReplaceUploader(true)}
                  className="shrink-0 text-xs"
                >
                  Change Resume for Interview
                </Button>
              </div>
            )}

            {/* Personal & Contact Preview / Editor */}
            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <User className="w-5 h-5 text-primary" />
                  <span>Candidate Details Preview</span>
                </CardTitle>
                <CardDescription>
                  These details are shared with your AI interviewer to personalize questions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="preview-fullName">Full Legal Name</Label>
                    <Input
                      id="preview-fullName"
                      value={draftProfile.fullName}
                      onChange={(e) => updateField("fullName", e.target.value)}
                      placeholder="e.g. Paras Rana"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="preview-email" className="inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>Email</span>
                    </Label>
                    <Input
                      id="preview-email"
                      type="email"
                      value={draftProfile.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      placeholder="you@example.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="preview-phone" className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>Phone Number</span>
                    </Label>
                    <Input
                      id="preview-phone"
                      value={draftProfile.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      placeholder="+1 (555) 123-4567"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="preview-linkedin" className="inline-flex items-center gap-1.5">
                      <Linkedin className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>LinkedIn URL</span>
                    </Label>
                    <Input
                      id="preview-linkedin"
                      value={draftProfile.linkedinUrl}
                      onChange={(e) => updateField("linkedinUrl", e.target.value)}
                      placeholder="https://www.linkedin.com/in/username"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="preview-github" className="inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>GitHub URL</span>
                    </Label>
                    <Input
                      id="preview-github"
                      value={draftProfile.githubUrl}
                      onChange={(e) => updateField("githubUrl", e.target.value)}
                      placeholder="https://github.com/username"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="preview-portfolio" className="inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>Portfolio URL</span>
                    </Label>
                    <Input
                      id="preview-portfolio"
                      value={draftProfile.portfolioUrl}
                      onChange={(e) => updateField("portfolioUrl", e.target.value)}
                      placeholder="https://yourwebsite.com"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="preview-summary">Professional Summary</Label>
                  <textarea
                    id="preview-summary"
                    value={draftProfile.professionalSummary}
                    onChange={(e) => updateField("professionalSummary", e.target.value)}
                    placeholder="Concise summary of your engineering background..."
                    className={textareaClasses}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Skills & Achievements */}
            <SkillsAchievementsSection
              skills={draftProfile.skills}
              achievements={draftProfile.achievements}
              onChangeSkills={(skills) => updateField("skills", skills)}
              onChangeAchievements={(achievements) => updateField("achievements", achievements)}
            />

            {/* Education */}
            <EducationSection
              items={draftProfile.education}
              onChange={(education) => updateField("education", education)}
            />

            {/* Work Experience */}
            <ExperienceSection
              items={draftProfile.experience}
              onChange={(experience) => updateField("experience", experience)}
            />

            {/* Projects */}
            <ProjectsSection
              items={draftProfile.projects}
              onChange={(projects) => updateField("projects", projects)}
            />

            {/* Save-back option + Start Interview CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border bg-card p-5 shadow-md">
              <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={saveBackToProfile}
                  onChange={(e) => setSaveBackToProfile(e.target.checked)}
                  className="rounded border-input accent-primary w-4 h-4"
                />
                <span>Save these details to my {roleMeta.label} for future interviews</span>
              </label>

              <Button
                type="submit"
                size="lg"
                disabled={startingInterview || parsingResume}
                className="gap-2 shrink-0"
              >
                {startingInterview ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Starting {roleCard.title}...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>Start {roleCard.title}</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
