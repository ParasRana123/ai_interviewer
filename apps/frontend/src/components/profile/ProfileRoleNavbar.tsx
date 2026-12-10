import { BrainCircuit, CheckCircle2, Code2, Database, Loader2 } from "lucide-react";
import {
  PROFILE_ROLE_OPTIONS,
  isRoleProfileConfigured,
  type ProfileMap,
  type ProfileRole,
} from "@/types/profile";

interface ProfileRoleNavbarProps {
  activeRole: ProfileRole;
  profiles: ProfileMap;
  uploadingRoles: Record<ProfileRole, boolean>;
  dirtyRoles: Record<ProfileRole, boolean>;
  onSelectRole: (role: ProfileRole) => void;
}

const ROLE_ICONS: Record<ProfileRole, typeof Code2> = {
  SDE: Code2,
  ML: BrainCircuit,
  DATA_ENGINEER: Database,
};

export function ProfileRoleNavbar({
  activeRole,
  profiles,
  uploadingRoles,
  dirtyRoles,
  onSelectRole,
}: ProfileRoleNavbarProps) {
  return (
    <nav
      aria-label="Profile role tabs"
      className="w-full rounded-2xl border bg-card/90 p-1.5 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-1.5"
    >
      {PROFILE_ROLE_OPTIONS.map((roleOption) => {
        const Icon = ROLE_ICONS[roleOption.id];
        const isActive = activeRole === roleOption.id;
        const isConfigured = isRoleProfileConfigured(profiles[roleOption.id]);
        const isUploading = uploadingRoles[roleOption.id];
        const isDirty = dirtyRoles[roleOption.id];

        return (
          <button
            key={roleOption.id}
            type="button"
            onClick={() => onSelectRole(roleOption.id)}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-left transition-all ${
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isActive
                    ? "bg-primary-foreground/15 text-primary-foreground"
                    : "bg-muted text-foreground"
                }`}
              >
                {isUploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Icon className="w-4 h-4" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{roleOption.label}</p>
                <p
                  className={`text-[11px] truncate ${
                    isActive ? "text-primary-foreground/75" : "text-muted-foreground"
                  }`}
                >
                  {isUploading
                    ? "Extracting resume..."
                    : profiles[roleOption.id]?.resumeFileName || roleOption.description}
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                isDirty
                  ? isActive
                    ? "bg-amber-400/20 text-amber-200"
                    : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                  : isConfigured
                  ? isActive
                    ? "bg-emerald-400/20 text-emerald-100"
                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : isActive
                  ? "bg-primary-foreground/15 text-primary-foreground/80"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {isConfigured && !isDirty && <CheckCircle2 className="w-3 h-3" />}
              <span>{isDirty ? "Unsaved" : isConfigured ? "Ready" : "Optional"}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
