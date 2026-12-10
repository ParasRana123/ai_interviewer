import React, { useEffect, useMemo, useState } from "react";
import { useUser } from "@clerk/react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Globe,
  Linkedin,
  Loader2,
  Mail,
  Phone,
  Save,
  User,
} from "lucide-react";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { ProfileRoleNavbar } from "./profile/ProfileRoleNavbar";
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
  type ProfileMap,
  type ProfileRole,
  type UserProfile,
} from "@/types/profile";

interface PersonalInfo {
  fullName: string;
  email: string;
  phone: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  professionalSummary: string;
}

const summaryTextareaClasses =
  "border-input placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground ring-ring/10 dark:ring-ring/20 outline-ring/50 flex min-h-[104px] w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] focus-visible:ring-4 focus-visible:outline-1 disabled:cursor-not-allowed disabled:opacity-50";

const EMPTY_ROLE_FLAGS: Record<ProfileRole, boolean> = {
  SDE: false,
  ML: false,
  DATA_ENGINEER: false,
};

function extractPersonalInfo(profiles: ProfileMap, defaults: { fullName: string; email: string }): PersonalInfo {
  const ordered = [profiles.SDE, profiles.ML, profiles.DATA_ENGINEER].filter(
    (p): p is UserProfile => Boolean(p)
  );
  const firstWith = (picker: (p: UserProfile) => string) =>
    ordered.map(picker).find((v) => v.trim().length > 0)?.trim() || "";

  return {
    fullName: firstWith((p) => p.fullName) || defaults.fullName,
    email: firstWith((p) => p.email) || defaults.email,
    phone: firstWith((p) => p.phone),
    linkedinUrl: firstWith((p) => p.linkedinUrl),
    githubUrl: firstWith((p) => p.githubUrl),
    portfolioUrl: firstWith((p) => p.portfolioUrl),
    professionalSummary: firstWith((p) => p.professionalSummary),
  };
}

export function Profile() {
  const { user, isLoaded } = useUser();
  const [activeRole, setActiveRole] = useState<ProfileRole>("SDE");
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>({
    fullName: "",
    email: "",
    phone: "",
    linkedinUrl: "",
    githubUrl: "",
    portfolioUrl: "",
    professionalSummary: "",
  });
  const [profiles, setProfiles] = useState<ProfileMap>({
    SDE: null,
    ML: null,
    DATA_ENGINEER: null,
  });
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [uploadingRoles, setUploadingRoles] = useState<Record<ProfileRole, boolean>>({
    ...EMPTY_ROLE_FLAGS,
  });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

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
        setProfiles(loaded);
        setPersonalInfo(extractPersonalInfo(loaded, clerkDefaults));

        // Focus first tab that has an uploaded resume (defaulting to SDE)
        if (!loaded.SDE?.resumeFileName) {
          if (loaded.ML?.resumeFileName) setActiveRole("ML");
          else if (loaded.DATA_ENGINEER?.resumeFileName) setActiveRole("DATA_ENGINEER");
        }

        if (fromCache) {
          toast.info("Loaded your locally saved profile while backend reconnects.");
        }
      })
      .catch(() => {
        if (!active) return;
        setProfiles({ SDE: null, ML: null, DATA_ENGINEER: null });
        setPersonalInfo({
          fullName: clerkDefaults.fullName,
          email: clerkDefaults.email,
          phone: "",
          linkedinUrl: "",
          githubUrl: "",
          portfolioUrl: "",
          professionalSummary: "",
        });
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
  const activeRoleProfile = profiles[activeRole];
  const hasUploadedResume = Boolean(activeRoleProfile?.resumeFileName);

  function updatePersonalField<K extends keyof PersonalInfo>(field: K, value: PersonalInfo[K]) {
    setPersonalInfo((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
  }

  function updateRoleSectionField<K extends "education" | "experience" | "projects" | "skills" | "achievements">(
    field: K,
    value: UserProfile[K]
  ) {
    setProfiles((prev) => {
      const current =
        prev[activeRole] ?? createEmptyProfile(user?.id || "", activeRole, clerkDefaults);
      return {
        ...prev,
        [activeRole]: {
          ...current,
          ...personalInfo,
          userId: user?.id || current.userId,
          role: activeRole,
          [field]: value,
        },
      };
    });
    setDirty(true);
  }

  async function handleResumeUploadForRole(role: ProfileRole, file: File) {
    const roleMeta = PROFILE_ROLE_OPTIONS.find((item) => item.id === role) ?? activeRoleMeta;
    setUploadingRoles((prev) => ({ ...prev, [role]: true }));
    setActiveRole(role);

    try {
      const extracted = await uploadResumeForProfile(file, user?.id, role);

      const nextPersonal: PersonalInfo = {
        fullName: personalInfo.fullName || extracted.fullName || "",
        email: personalInfo.email || extracted.email || "",
        phone: personalInfo.phone || extracted.phone || "",
        linkedinUrl: personalInfo.linkedinUrl || extracted.linkedinUrl || "",
        githubUrl: personalInfo.githubUrl || extracted.githubUrl || "",
        portfolioUrl: personalInfo.portfolioUrl || extracted.portfolioUrl || "",
        professionalSummary:
          personalInfo.professionalSummary || extracted.professionalSummary || "",
      };
      setPersonalInfo(nextPersonal);

      setProfiles((prev) => {
        const base = prev[role] ?? createEmptyProfile(user?.id || "", role, clerkDefaults);
        const nextRoleProfile: UserProfile = {
          ...base,
          ...nextPersonal,
          id: extracted.id ?? base.id,
          userId: user?.id || base.userId,
          role,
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
        writeCachedProfile(nextRoleProfile);
        return { ...prev, [role]: nextRoleProfile };
      });

      setDirty(false);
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

  async function handleRemoveResume(role: ProfileRole) {
    if (!user?.id) return;
    const roleMeta = PROFILE_ROLE_OPTIONS.find((item) => item.id === role) ?? activeRoleMeta;
    setRemoving(true);
    try {
      const otherExists = PROFILE_ROLE_OPTIONS.some(
        (opt) => opt.id !== role && Boolean(profiles[opt.id])
      );
      if (role === "SDE" && !otherExists) {
        // Keep personal contact info persisted on SDE while clearing resume sections
        const cleared: UserProfile = {
          ...createEmptyProfile(user.id, "SDE", clerkDefaults),
          ...personalInfo,
          userId: user.id,
          role: "SDE",
          resumeFileName: null,
        };
        const { profile: saved } = await saveProfile(cleared);
        setProfiles((prev) => ({ ...prev, SDE: saved }));
      } else {
        await deleteRoleProfile(user.id, role);
        setProfiles((prev) => ({ ...prev, [role]: null }));
      }
      toast.success(`Removed ${roleMeta.resumeLabel}.`);
    } finally {
      setRemoving(false);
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
      const rolesToSave: ProfileRole[] = [];
      for (const opt of PROFILE_ROLE_OPTIONS) {
        if (profiles[opt.id]?.resumeFileName) {
          rolesToSave.push(opt.id);
        }
      }
      // If no resume uploaded on any role yet, persist personal info under SDE
      if (rolesToSave.length === 0) {
        rolesToSave.push("SDE");
      }

      let allRemote = true;
      const updatedMap: ProfileMap = { ...profiles };

      for (const role of rolesToSave) {
        const base = profiles[role] ?? createEmptyProfile(user.id, role, clerkDefaults);
        const payload: UserProfile = {
          ...base,
          ...personalInfo,
          userId: user.id,
          role,
        };
        const { profile: saved, savedRemotely } = await saveProfile(payload);
        updatedMap[role] = saved;
        if (!savedRemotely) allRemote = false;
      }

      setProfiles(updatedMap);
      setDirty(false);
      if (allRemote) {
        toast.success("Profile saved successfully.");
      } else {
        toast.warning("Saved locally; backend database is currently unreachable.");
      }
    } finally {
      setSaving(false);
    }
  }

  if (loadingProfiles) {
    return (
      <div className="min-h-[calc(100vh-4rem)] w-full flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading your profile...</p>
      </div>
    );
  }

  const isCurrentUploading = uploadingRoles[activeRole];

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full py-8 px-4 sm:px-6">
      <form onSubmit={handleSave} className="mx-auto max-w-4xl space-y-6 pb-12">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Profile
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage your personal information and upload role-specific resumes below.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {!dirty && (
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
                  <span>Save Profile</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* 1. Personal & Contact Information (First Section) */}
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              <span>Personal & Contact Information</span>
            </CardTitle>
            <CardDescription>
              Your core identity, contact details, links, and professional summary.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Legal Name</Label>
                <Input
                  id="fullName"
                  value={personalInfo.fullName}
                  onChange={(e) => updatePersonalField("fullName", e.target.value)}
                  placeholder="e.g. Paras Rana"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email" className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Email</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={personalInfo.email}
                  onChange={(e) => updatePersonalField("email", e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone" className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Phone Number</span>
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  value={personalInfo.phone}
                  onChange={(e) => updatePersonalField("phone", e.target.value)}
                  placeholder="+1 (555) 123-4567"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="linkedinUrl" className="inline-flex items-center gap-1.5">
                  <Linkedin className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>LinkedIn URL</span>
                </Label>
                <Input
                  id="linkedinUrl"
                  type="url"
                  value={personalInfo.linkedinUrl}
                  onChange={(e) => updatePersonalField("linkedinUrl", e.target.value)}
                  placeholder="https://www.linkedin.com/in/username"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="githubUrl" className="inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>GitHub URL</span>
                </Label>
                <Input
                  id="githubUrl"
                  type="url"
                  value={personalInfo.githubUrl}
                  onChange={(e) => updatePersonalField("githubUrl", e.target.value)}
                  placeholder="https://github.com/username"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="portfolioUrl" className="inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Portfolio / Website URL</span>
                </Label>
                <Input
                  id="portfolioUrl"
                  type="url"
                  value={personalInfo.portfolioUrl}
                  onChange={(e) => updatePersonalField("portfolioUrl", e.target.value)}
                  placeholder="https://yourwebsite.com"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="professionalSummary">Professional Summary</Label>
              <textarea
                id="professionalSummary"
                value={personalInfo.professionalSummary}
                onChange={(e) => updatePersonalField("professionalSummary", e.target.value)}
                placeholder="Write a concise summary of your background, technical strengths, and goals..."
                className={summaryTextareaClasses}
              />
            </div>
          </CardContent>
        </Card>

        {/* 2. Role Resume Navbar (Directly Below Personal & Contact Information) */}
        <ProfileRoleNavbar
          activeRole={activeRole}
          profiles={profiles}
          uploadingRoles={uploadingRoles}
          onSelectRole={setActiveRole}
        />

        {/* 3. Active Tab Resume Upload */}
        <ProfileResumeUpload
          resumeLabel={activeRoleMeta.resumeLabel}
          currentResumeName={activeRoleProfile?.resumeFileName ?? null}
          uploading={isCurrentUploading}
          removing={removing}
          onUploadFile={(file) => handleResumeUploadForRole(activeRole, file)}
          onRemoveResume={
            hasUploadedResume ? () => handleRemoveResume(activeRole) : undefined
          }
        />

        {/* 4. Extracted Resume Sections (Visible only after a resume is uploaded for this tab) */}
        {hasUploadedResume && activeRoleProfile && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <EducationSection
              items={activeRoleProfile.education}
              onChange={(education) => updateRoleSectionField("education", education)}
            />

            <ExperienceSection
              items={activeRoleProfile.experience}
              onChange={(experience) => updateRoleSectionField("experience", experience)}
            />

            <ProjectsSection
              items={activeRoleProfile.projects}
              onChange={(projects) => updateRoleSectionField("projects", projects)}
            />

            <SkillsAchievementsSection
              skills={activeRoleProfile.skills}
              achievements={activeRoleProfile.achievements}
              onChangeSkills={(skills) => updateRoleSectionField("skills", skills)}
              onChangeAchievements={(achievements) =>
                updateRoleSectionField("achievements", achievements)
              }
            />

            <div className="flex items-center justify-between gap-4 pt-2 border-t">
              <p className="text-xs text-muted-foreground">
                {dirty
                  ? "You have unsaved changes."
                  : `${activeRoleMeta.resumeLabel} details are saved.`}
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
                    <span>Save Profile</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
