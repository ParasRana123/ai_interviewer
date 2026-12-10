import { useRef } from "react";
import { toast } from "sonner";
import { BrainCircuit, Code2, Database, FileText, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PROFILE_ROLE_OPTIONS,
  isRoleProfileConfigured,
  type ProfileMap,
  type ProfileRole,
} from "@/types/profile";

interface MultiResumeQuickUploadProps {
  activeRole: ProfileRole;
  profiles: ProfileMap;
  uploadingRoles: Record<ProfileRole, boolean>;
  onSelectRole: (role: ProfileRole) => void;
  onUploadForRole: (role: ProfileRole, file: File) => Promise<void>;
}

const ROLE_ICONS: Record<ProfileRole, typeof Code2> = {
  SDE: Code2,
  ML: BrainCircuit,
  DATA_ENGINEER: Database,
};

export function MultiResumeQuickUpload({
  activeRole,
  profiles,
  uploadingRoles,
  onSelectRole,
  onUploadForRole,
}: MultiResumeQuickUploadProps) {
  const inputRefs = useRef<Record<ProfileRole, HTMLInputElement | null>>({
    SDE: null,
    ML: null,
    DATA_ENGINEER: null,
  });

  function handleFileChosen(role: ProfileRole, file: File | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Please select a valid PDF file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size exceeds 10MB limit.");
      return;
    }
    void onUploadForRole(role, file);
  }

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Role Resumes (Upload 1, 2, or all 3)</CardTitle>
        <CardDescription>
          Upload separate resumes for SDE, ML, or Data Engineer roles. Only fill the roles you want
          &mdash; having just one profile is completely fine.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PROFILE_ROLE_OPTIONS.map((option) => {
            const Icon = ROLE_ICONS[option.id];
            const roleProfile = profiles[option.id];
            const isUploading = uploadingRoles[option.id];
            const isConfigured = isRoleProfileConfigured(roleProfile);
            const isActive = activeRole === option.id;

            return (
              <div
                key={option.id}
                onClick={() => onSelectRole(option.id)}
                className={`rounded-xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  isActive
                    ? "border-primary/60 bg-primary/5"
                    : "border-border bg-muted/20 hover:border-primary/40"
                }`}
              >
                <input
                  ref={(el) => {
                    inputRefs.current[option.id] = el;
                  }}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  disabled={isUploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    handleFileChosen(option.id, file);
                    e.target.value = "";
                  }}
                />

                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="w-4 h-4 text-primary shrink-0" />
                    <span className="text-sm font-medium text-foreground truncate">
                      {option.resumeLabel}
                    </span>
                  </div>
                  {isConfigured && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                      Added
                    </span>
                  )}
                </div>

                {roleProfile?.resumeFileName ? (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5 truncate">
                    <FileText className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span className="truncate">{roleProfile.resumeFileName}</span>
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">No resume uploaded yet</p>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant={isConfigured ? "outline" : "secondary"}
                  disabled={isUploading}
                  onClick={(e) => {
                    e.stopPropagation();
                    inputRefs.current[option.id]?.click();
                  }}
                  className="w-full h-8 text-xs gap-1.5"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Extracting...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {roleProfile?.resumeFileName
                          ? `Replace ${option.resumeLabel}`
                          : `Upload ${option.resumeLabel}`}
                      </span>
                    </>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
