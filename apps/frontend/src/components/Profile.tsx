import React, { useEffect, useState } from "react";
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
import { ProfileResumeUpload } from "./profile/ProfileResumeUpload";
import { EducationSection } from "./profile/EducationSection";
import { ExperienceSection } from "./profile/ExperienceSection";
import { ProjectsSection } from "./profile/ProjectsSection";
import { SkillsAchievementsSection } from "./profile/SkillsAchievementsSection";
import {
  fetchProfile,
  saveProfile,
  uploadResumeForProfile,
  writeCachedProfile,
} from "@/lib/profileApi";
import { createEmptyProfile, type UserProfile } from "@/types/profile";

const summaryTextareaClasses =
  "border-input placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground ring-ring/10 dark:ring-ring/20 outline-ring/50 flex min-h-[110px] w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] focus-visible:ring-4 focus-visible:outline-1 disabled:cursor-not-allowed disabled:opacity-50";

export function Profile() {
  const { user, isLoaded } = useUser();
  const [profile, setProfile] = useState<UserProfile>(() => createEmptyProfile(""));
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!isLoaded || !user) return;
    let active = true;

    const defaults = {
      fullName: user.fullName?.trim() || "",
      email: user.primaryEmailAddress?.emailAddress?.trim() || "",
    };

    setLoadingProfile(true);
    fetchProfile(user.id)
      .then(({ profile: loaded, fromCache }) => {
        if (!active) return;
        if (loaded) {
          setProfile({
            ...createEmptyProfile(user.id, defaults),
            ...loaded,
            fullName: loaded.fullName || defaults.fullName,
            email: loaded.email || defaults.email,
          });
          if (fromCache) {
            toast.info("Loaded your locally saved profile while backend reconnects.");
          }
        } else {
          setProfile(createEmptyProfile(user.id, defaults));
        }
      })
      .catch(() => {
        if (!active) return;
        setProfile(createEmptyProfile(user.id, defaults));
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [isLoaded, user]);

  function updateField<K extends keyof UserProfile>(field: K, value: UserProfile[K]) {
    setProfile((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
  }

  async function handleResumeUpload(file: File) {
    setUploadingResume(true);
    try {
      const extracted = await uploadResumeForProfile(file, user?.id);

      setProfile((prev) => {
        const next: UserProfile = {
          ...prev,
          userId: user?.id || prev.userId,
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
          skills:
            extracted.skills && extracted.skills.length > 0 ? extracted.skills : prev.skills,
          achievements:
            extracted.achievements && extracted.achievements.length > 0
              ? extracted.achievements
              : prev.achievements,
        };
        writeCachedProfile(next);
        return next;
      });

      setDirty(false);
      const eduCount = extracted.education?.length ?? 0;
      const expCount = extracted.experience?.length ?? 0;
      const projCount = extracted.projects?.length ?? 0;
      toast.success(
        `Resume parsed! Extracted ${eduCount} education, ${expCount} experience, and ${projCount} project entries.`
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        "Failed to parse resume. Please try again.";
      toast.error(msg);
    } finally {
      setUploadingResume(false);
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
      const payload: UserProfile = { ...profile, userId: user.id };
      const { profile: saved, savedRemotely } = await saveProfile(payload);
      setProfile(saved);
      setDirty(false);
      if (savedRemotely) {
        toast.success("Profile saved successfully.");
      } else {
        toast.warning("Saved locally; backend database is currently unreachable.");
      }
    } finally {
      setSaving(false);
    }
  }

  if (loadingProfile) {
    return (
      <div className="min-h-[calc(100vh-4rem)] w-full flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading your profile...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full py-8 px-4 sm:px-6">
      <form onSubmit={handleSave} className="mx-auto max-w-4xl space-y-6 pb-12">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Candidate Profile
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage your personal details or upload your resume to extract everything automatically.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {!dirty && profile.resumeFileName && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Synced</span>
              </span>
            )}
            <Button type="submit" disabled={saving || uploadingResume} className="gap-2">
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

        {/* Resume Upload Extraction */}
        <ProfileResumeUpload
          currentResumeName={profile.resumeFileName}
          uploading={uploadingResume}
          onUploadFile={handleResumeUpload}
        />

        {/* Basic Personal & Contact Information */}
        <Card className="rounded-2xl shadow-md">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              <span>Personal & Contact Information</span>
            </CardTitle>
            <CardDescription>
              Core identity, contact details, links, and your professional summary.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Legal Name</Label>
                <Input
                  id="fullName"
                  value={profile.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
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
                  value={profile.email}
                  onChange={(e) => updateField("email", e.target.value)}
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
                  value={profile.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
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
                  value={profile.linkedinUrl}
                  onChange={(e) => updateField("linkedinUrl", e.target.value)}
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
                  value={profile.githubUrl}
                  onChange={(e) => updateField("githubUrl", e.target.value)}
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
                  value={profile.portfolioUrl}
                  onChange={(e) => updateField("portfolioUrl", e.target.value)}
                  placeholder="https://yourwebsite.com"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="professionalSummary">Professional Summary</Label>
              <textarea
                id="professionalSummary"
                value={profile.professionalSummary}
                onChange={(e) => updateField("professionalSummary", e.target.value)}
                placeholder="Write a brief overview of your experience, technical strengths, and career focus..."
                className={summaryTextareaClasses}
              />
            </div>
          </CardContent>
        </Card>

        {/* Education */}
        <EducationSection
          items={profile.education}
          onChange={(education) => updateField("education", education)}
        />

        {/* Work Experience */}
        <ExperienceSection
          items={profile.experience}
          onChange={(experience) => updateField("experience", experience)}
        />

        {/* Projects */}
        <ProjectsSection
          items={profile.projects}
          onChange={(projects) => updateField("projects", projects)}
        />

        {/* Skills & Achievements */}
        <SkillsAchievementsSection
          skills={profile.skills}
          achievements={profile.achievements}
          onChangeSkills={(skills) => updateField("skills", skills)}
          onChangeAchievements={(achievements) => updateField("achievements", achievements)}
        />

        {/* Bottom Save Bar */}
        <div className="flex items-center justify-between gap-4 pt-2 border-t">
          <p className="text-xs text-muted-foreground">
            {dirty
              ? "You have unsaved changes."
              : "All profile information is up to date."}
          </p>
          <Button type="submit" disabled={saving || uploadingResume} className="gap-2">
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
      </form>
    </div>
  );
}
