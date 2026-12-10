import { Loader2 } from "lucide-react";
import {
  PROFILE_ROLE_OPTIONS,
  type ProfileMap,
  type ProfileRole,
} from "@/types/profile";

interface ProfileRoleNavbarProps {
  activeRole: ProfileRole;
  profiles: ProfileMap;
  uploadingRoles: Record<ProfileRole, boolean>;
  onSelectRole: (role: ProfileRole) => void;
}

export function ProfileRoleNavbar({
  activeRole,
  profiles,
  uploadingRoles,
  onSelectRole,
}: ProfileRoleNavbarProps) {
  return (
    <nav
      aria-label="Resume role tabs"
      className="w-full border-b border-border flex items-center gap-6 sm:gap-8 overflow-x-auto"
    >
      {PROFILE_ROLE_OPTIONS.map((roleOption) => {
        const isActive = activeRole === roleOption.id;
        const isUploaded = Boolean(profiles[roleOption.id]?.resumeFileName);
        const isUploading = uploadingRoles[roleOption.id];

        return (
          <button
            key={roleOption.id}
            type="button"
            onClick={() => onSelectRole(roleOption.id)}
            aria-current={isActive ? "page" : undefined}
            className={`relative py-3 text-sm font-medium whitespace-nowrap transition-colors inline-flex items-center gap-2 border-b-2 -mb-px ${
              isActive
                ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>{roleOption.resumeLabel}</span>
            {isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isUploaded ? (
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                title="Resume uploaded"
              />
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
