import React, { useEffect, useMemo, useState } from "react";
import { useUser } from "@clerk/react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Copy,
  Globe,
  Linkedin,
  Loader2,
  Mail,
  Phone,
  Save,
  Trash2,
  User,
} from "lucide-react";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { ProfileRoleNavbar } from "./profile/ProfileRoleNavbar";
import { MultiResumeQuickUpload } from "./profile/MultiResumeQuickUpload";
import { ProfileResumeUpload } from "./profile/ProfileResumeUpload";
import { EducationSection } from "./profile/EducationSection";
import { ExperienceSection } from "./profile/ExperienceSection";
import { ProjectsSection } from "./profile/ProjectsSection";
import { SkillsAchievementsSection } from "./profile/SkillsAchievementsSection";
import {
  deleteRoleProfile,
  fetchAllProfiles,
  saveProfile,
  uploadResumeForProfile,
  writeCachedProfile,
} from "@/lib/profileApi";
import {
  PROFILE_ROLE_OPTIONS,
  createEmptyProfile,
  isRoleProfileConfigured,
  type ProfileMap,
  type ProfileRole,
  type UserProfile,
} from "@/types/profile";

const summaryTextareaClasses =
  "border-input placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground ring-ring/10 dark:ring-ring/20 outline-ring/50 flex min-h-[110px] w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] focus-visible:ring-4 focus-visible:outline-1 disabled:cursor-not-allowed disabled:opacity-50";

const EMPTY_ROLE_FLAGS: Record<ProfileRole, boolean> = {
  SDE: false,
  ML: false,
  DATA_ENGINEER: false,
};

export function Profile() {
  const { user, isLoaded } = useUser();
  const [activeRole, setActiveRole] = useState<ProfileRole>("SDE");
  const [profiles, setProfiles] = useState<ProfileMap>({
    SDE: null,
    ML: null,
    DATA_ENGINEER: null,
  });
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [uploadingRoles, setUploadingRoles] = useState<Record<ProfileRole, boolean>>({
    ...EMPTY_ROLE_FLAGS,
  });
  const [dirtyRoles, setDirtyRoles] = useState<Record<ProfileRole, boolean>>({
    ...EMPTY_ROLE_FLAGS,
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const clerkDefaults = useMemo(
    () => ({
      fullName: user?.fullName?.trim() || "",
      email: user?.primaryEmailAddress?.emailAddress?.trim() || "",
    }),
    [user?.fullName, user?.primaryEmailAddress?.emailAddress]
  );

  useEffect(() => {
    if (!isLoaded || !user) return;
    let active = true;

    setLoadingProfiles(true);
    fetchAllProfiles(user.id)
      .then(({ profiles: loaded, fromCache }) => {
        if (!active) return;
        const normalized: ProfileMap = {
          SDE: loaded.SDE
            ? {
                ...createEmptyProfile(user.id, "SDE", clerkDefaults),
                ...loaded.SDE,
                fullName: loaded.SDE.fullName || clerkDefaults.fullName,
                email: loaded.SDE.email || clerkDefaults.email,
              }
            : null,
          ML: loaded.ML
            ? {
                ...createEmptyProfile(user.id, "ML", clerkDefaults),
                ...loaded.ML,
                fullName: loaded.ML.fullName || clerkDefaults.fullName,
                email: loaded.ML.email || clerkDefaults.email,
              }
            : null,
          DATA_ENGINEER: loaded.DATA_ENGINEER
            ? {
                ...createEmptyProfile(user.id, "DATA_ENGINEER", clerkDefaults),
                ...loaded.DATA_ENGINEER,
                fullName: loaded.DATA_ENGINEER.fullName || clerkDefaults.fullName,
                email: loaded.DATA_ENGINEER.email || clerkDefaults.email,
              }
            : null,
        };

        setProfiles(normalized);

        // Focus the first configured role if SDE isn't configured yet
        if (!normalized.SDE) {
          if (normalized.ML) setActiveRole("ML");
          else if (normalized.DATA_ENGINEER) setActiveRole("DATA_ENGINEER");
        }

        if (fromCache) {
          toast.info("Loaded your locally saved profiles while backend reconnects.");
        }
      })
      .catch(() => {
        if (!active) return;
        setProfiles({ SDE: null, ML: null, DATA_ENGINEER: null });
      })
      .finally(() => {
        if (active) setLoadingProfiles(false);
      });

    return () => {
      active = false;
    };
  }, [isLoaded, user, clerkDefaults]);

  const activeRoleMeta =
    PROFILE_ROLE_OPTIONS.find((item) => item.id === activeRole) ?? PROFILE_ROLE_OPTIONS[0]!;

  const activeProfile: UserProfile =
    profiles[activeRole] ?? createEmptyProfile(user?.id || "", activeRole, clerkDefaults);

  const otherConfiguredProfile = PROFILE_ROLE_OPTIONS.map((opt) => profiles[opt.id]).find(
    (p): p is UserProfile => Boolean(p && p.role !== activeRole && isRoleProfileConfigured(p))
  );

  const configuredCount = PROFILE_ROLE_OPTIONS.filter((opt) =>
    isRoleProfileConfigured(profiles[opt.id])
  ).length;

  function updateField<K extends keyof UserProfile>(field: K, value: UserProfile[K]) {
    setProfiles((prev) => {
      const current =
        prev[activeRole] ?? createEmptyProfile(user?.id || "", activeRole, clerkDefaults);
      return {
        ...prev,
        [activeRole]: {
          ...current,
          userId: user?.id || current.userId,
          role: activeRole,
          [field]: value,
        },
      };
    });
    setDirtyRoles((prev) => ({ ...prev, [activeRole]: true }));
  }

  function handleCopyBasicDetailsFromOtherRole() {
    if (!otherConfiguredProfile) return;
    setProfiles((prev) => {
      const current =
        prev[activeRole] ?? createEmptyProfile(user?.id || "", activeRole, clerkDefaults);
      return {
        ...prev,
        [activeRole]: {
          ...current,
          fullName: current.fullName || otherConfiguredProfile.fullName,
          email: current.email || otherConfiguredProfile.email,
          phone: current.phone || otherConfiguredProfile.phone,
          linkedinUrl: current.linkedinUrl || otherConfiguredProfile.linkedinUrl,
          githubUrl: current.githubUrl || otherConfiguredProfile.githubUrl,
          portfolioUrl: current.portfolioUrl || otherConfiguredProfile.portfolioUrl,
          education:
            current.education.length > 0 ? current.education : otherConfiguredProfile.education,
        },
      };
    });
    setDirtyRoles((prev) => ({ ...prev, [activeRole]: true }));
    toast.success(`Copied contact & education details into ${activeRoleMeta.label}.`);
  }

  async function handleResumeUploadForRole(role: ProfileRole, file: File) {
    const roleMeta = PROFILE_ROLE_OPTIONS.find((item) => item.id === role) ?? activeRoleMeta;
    setUploadingRoles((prev) => ({ ...prev, [role]: true }));
    setActiveRole(role);

    try {
      const extracted = await uploadResumeForProfile(file, user?.id, role);

      setProfiles((prev) => {
        const base = prev[role] ?? createEmptyProfile(user?.id || "", role, clerkDefaults);
        const next: UserProfile = {
          ...base,
          id: extracted.id ?? base.id,
          userId: user?.id || base.userId,
          role,
          fullName: extracted.fullName || base.fullName,
          email: extracted.email || base.email,
          phone: extracted.phone || base.phone,
          linkedinUrl: extracted.linkedinUrl || base.linkedinUrl,
          githubUrl: extracted.githubUrl || base.githubUrl,
          portfolioUrl: extracted.portfolioUrl || base.portfolioUrl,
          professionalSummary: extracted.professionalSummary || base.professionalSummary,
          resumeFileName: extracted.resumeFileName ?? file.name,
          education:
            extracted.education && extracted.education.length > 0
              ? extracted.education
              : base.education,
          experience:
            extracted.experience && extracted.experience.length > 0
              ? extracted.experience
              : base.experience,
          projects:
            extracted.projects && extracted.projects.length > 0
              ? extracted.projects
              : base.projects,
          skills:
            extracted.skills && extracted.skills.length > 0 ? extracted.skills : base.skills,
          achievements:
            extracted.achievements && extracted.achievements.length > 0
              ? extracted.achievements
              : base.achievements,
        };
        writeCachedProfile(next);
        return { ...prev, [role]: next };
      });

      setDirtyRoles((prev) => ({ ...prev, [role]: false }));
      const eduCount = extracted.education?.length ?? 0;
      const expCount = extracted.experience?.length ?? 0;
      const projCount = extracted.projects?.length ?? 0;
      toast.success(
        `${roleMeta.resumeLabel} parsed! Extracted ${eduCount} education, ${expCount} experience, and ${projCount} project entries.`
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        `Failed to parse ${roleMeta.resumeLabel}. Please try again.`;
      toast.error(msg);
    } finally {
      setUploadingRoles((prev) => ({ ...prev, [role]: false }));
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user?.id) {
      toast.error("Please sign in to save your profile.");
      return;
    }

    setSaving(true);
    try {
      const payload: UserProfile = {
        ...activeProfile,
        userId: user.id,
        role: activeRole,
      };
      const { profile: saved, savedRemotely } = await saveProfile(payload);
      setProfiles((prev) => ({ ...prev, [activeRole]: saved }));
      setDirtyRoles((prev) => ({ ...prev, [activeRole]: false }));

      if (savedRemotely) {
        toast.success(`${activeRoleMeta.label} saved successfully.`);
      } else {
        toast.warning("Saved locally; backend database is currently unreachable.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveRoleProfile() {
    if (!user?.id) return;
    setDeleting(true);
    try {
      await deleteRoleProfile(user.id, activeRole);
      setProfiles((prev) => ({ ...prev, [activeRole]: null }));
      setDirtyRoles((prev) => ({ ...prev, [activeRole]: false }));
      toast.success(`Removed ${activeRoleMeta.label}.`);
    } finally {
      setDeleting(false);
    }
  }

  if (loadingProfiles) {
    return (
      <div className="min-h-[calc(100vh-4rem)] w-full flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading your candidate profiles...</p>
      </div>
    );
  }

  const isCurrentUploading = uploadingRoles[activeRole];
  const isCurrentDirty = dirtyRoles[activeRole];
  const isCurrentConfigured = isRoleProfileConfigured(profiles[activeRole]);

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full py-8 px-4 sm:px-6">
      <form onSubmit={handleSave} className="mx-auto max-w-5xl space-y-6 pb-12">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Candidate Profiles
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
                {configuredCount} of 3 configured
              </span>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Maintain role-specific profiles for SDE, ML, and Data Engineer &mdash; having just 1
              profile is enough, or add more anytime.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {!isCurrentDirty && isCurrentConfigured && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Saved</span>
              </span>
            )}
            <Button type="submit" disabled={saving || isCurrentUploading} className="gap-2">
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save {activeRoleMeta.label}</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* 3-Tab Role Navbar */}
        <ProfileRoleNavbar
          activeRole={activeRole}
          profiles={profiles}
          uploadingRoles={uploadingRoles}
          dirtyRoles={dirtyRoles}
          onSelectRole={setActiveRole}
        />

        {/* Quick Multi-Resume Upload Bar */}
        <MultiResumeQuickUpload
          activeRole={activeRole}
          profiles={profiles}
          uploadingRoles={uploadingRoles}
          onSelectRole={setActiveRole}
          onUploadForRole={handleResumeUploadForRole}
        />

        {/* Active Role Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-foreground">{activeRoleMeta.label}</p>
            <p className="text-xs text-muted-foreground">
              {isCurrentConfigured
                ? `Editing your ${activeRoleMeta.label.toLowerCase()} details.`
                : `Optional: upload your ${activeRoleMeta.resumeLabel} or fill in fields below to create this profile.`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {otherConfiguredProfile && !isCurrentConfigured && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyBasicDetailsFromOtherRole}
                className="h-8 text-xs gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Contact & Education</span>
              </Button>
            )}
            {isCurrentConfigured && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={deleting}
                onClick={handleRemoveRoleProfile}
                className="h-8 text-xs text-muted-foreground hover:text-destructive gap-1.5"
              >
                {deleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Remove {activeRoleMeta.label}</span>
              </Button>
            )}
          </div>
        </div>

        {/* Active Role Resume Upload Extraction */}
        <ProfileResumeUpload
          roleLabel={activeRoleMeta.label}
          currentResumeName={activeProfile.resumeFileName}
          uploading={isCurrentUploading}
          onUploadFile={(file) => handleResumeUploadForRole(activeRole, file)}
        />

        {/* Basic Personal & Contact Information */}
        <Card className="rounded-2xl shadow-md">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              <span>Personal & Contact Information</span>
            </CardTitle>
            <CardDescription>
              Core identity, contact details, links, and professional summary for{" "}
              {activeRoleMeta.label}.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor={`fullName-${activeRole}`}>Full Legal Name</Label>
                <Input
                  id={`fullName-${activeRole}`}
                  value={activeProfile.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                  placeholder="e.g. Paras Rana"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`email-${activeRole}`} className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Email</span>
                </Label>
                <Input
                  id={`email-${activeRole}`}
                  type="email"
                  value={activeProfile.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`phone-${activeRole}`} className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Phone Number</span>
                </Label>
                <Input
                  id={`phone-${activeRole}`}
                  type="tel"
                  value={activeProfile.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  placeholder="+1 (555) 123-4567"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor={`linkedinUrl-${activeRole}`}
                  className="inline-flex items-center gap-1.5"
                >
                  <Linkedin className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>LinkedIn URL</span>
                </Label>
                <Input
                  id={`linkedinUrl-${activeRole}`}
                  type="url"
                  value={activeProfile.linkedinUrl}
                  onChange={(e) => updateField("linkedinUrl", e.target.value)}
                  placeholder="https://www.linkedin.com/in/username"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor={`githubUrl-${activeRole}`}
                  className="inline-flex items-center gap-1.5"
                >
                  <Globe className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>GitHub URL</span>
                </Label>
                <Input
                  id={`githubUrl-${activeRole}`}
                  type="url"
                  value={activeProfile.githubUrl}
                  onChange={(e) => updateField("githubUrl", e.target.value)}
                  placeholder="https://github.com/username"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor={`portfolioUrl-${activeRole}`}
                  className="inline-flex items-center gap-1.5"
                >
                  <Globe className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Portfolio / Website URL</span>
                </Label>
                <Input
                  id={`portfolioUrl-${activeRole}`}
                  type="url"
                  value={activeProfile.portfolioUrl}
                  onChange={(e) => updateField("portfolioUrl", e.target.value)}
                  placeholder="https://yourwebsite.com"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`professionalSummary-${activeRole}`}>Professional Summary</Label>
              <textarea
                id={`professionalSummary-${activeRole}`}
                value={activeProfile.professionalSummary}
                onChange={(e) => updateField("professionalSummary", e.target.value)}
                placeholder={`Write a concise summary tailored to ${activeRoleMeta.label}...`}
                className={summaryTextareaClasses}
              />
            </div>
          </CardContent>
        </Card>

        {/* Education */}
        <EducationSection
          items={activeProfile.education}
          onChange={(education) => updateField("education", education)}
        />

        {/* Work Experience */}
        <ExperienceSection
          items={activeProfile.experience}
          onChange={(experience) => updateField("experience", experience)}
        />

        {/* Projects */}
        <ProjectsSection
          items={activeProfile.projects}
          onChange={(projects) => updateField("projects", projects)}
        />

        {/* Skills & Achievements */}
        <SkillsAchievementsSection
          skills={activeProfile.skills}
          achievements={activeProfile.achievements}
          onChangeSkills={(skills) => updateField("skills", skills)}
          onChangeAchievements={(achievements) => updateField("achievements", achievements)}
        />

        {/* Bottom Save Bar */}
        <div className="flex items-center justify-between gap-4 pt-2 border-t">
          <p className="text-xs text-muted-foreground">
            {isCurrentDirty
              ? `You have unsaved changes in ${activeRoleMeta.label}.`
              : `${activeRoleMeta.label} is up to date.`}
          </p>
          <Button type="submit" disabled={saving || isCurrentUploading} className="gap-2">
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save {activeRoleMeta.label}</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
