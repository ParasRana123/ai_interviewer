import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useUser } from "@clerk/react";
import {
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Code2,
  Database,
  FileUp,
  History,
  Server,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { BackendSettingsModal } from "./BackendSettingsModal";
import { fetchAllProfiles } from "@/lib/profileApi";
import { getBackendUrl } from "@/lib/config";
import { isRoleProfileConfigured, type ProfileMap, type ProfileRole } from "@/types/profile";
import axios from "axios";

interface RoleCardConfig {
  role: ProfileRole;
  slug: string;
  title: string;
  subtitle: string;
  focus: string;
  icon: LucideIcon;
  accent: string;
  iconBg: string;
}

export const INTERVIEW_ROLE_CARDS: RoleCardConfig[] = [
  {
    role: "SDE",
    slug: "sde",
    title: "SDE Interview",
    subtitle: "Software Development Engineer",
    focus: "System design, data structures, backend/frontend APIs, concurrency & reliability.",
    icon: Code2,
    accent: "hover:border-blue-500/50 hover:shadow-blue-500/10",
    iconBg: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  },
  {
    role: "ML",
    slug: "ml",
    title: "ML Interview",
    subtitle: "Machine Learning Engineer",
    focus: "Model training, feature engineering, evaluation metrics, deep learning & MLOps.",
    icon: BrainCircuit,
    accent: "hover:border-purple-500/50 hover:shadow-purple-500/10",
    iconBg: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  },
  {
    role: "DATA_ENGINEER",
    slug: "data-engineer",
    title: "Data Engineer Interview",
    subtitle: "Data & Analytics Engineering",
    focus: "Distributed ETL pipelines, Spark/Kafka/Airflow, data modeling & SQL optimization.",
    icon: Database,
    accent: "hover:border-emerald-500/50 hover:shadow-emerald-500/10",
    iconBg: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  },
];

export function InterviewRoleSelect() {
  const navigate = useNavigate();
  const { user, isLoaded } = useUser();
  const [profiles, setProfiles] = useState<ProfileMap>({
    SDE: null,
    ML: null,
    DATA_ENGINEER: null,
  });
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState<"checking" | "online" | "not-found" | "offline">("checking");

  const currentBackendUrl = getBackendUrl();

  useEffect(() => {
    let mounted = true;
    axios
      .get(`${currentBackendUrl}/health`, { timeout: 15000 })
      .then((res) => {
        if (mounted && (res.data?.status === "healthy" || res.status === 200)) {
          setBackendStatus("online");
        }
      })
      .catch((err) => {
        if (mounted) {
          setBackendStatus(err.response?.status === 404 ? "not-found" : "offline");
        }
      });
    return () => {
      mounted = false;
    };
  }, [currentBackendUrl]);

  useEffect(() => {
    if (!isLoaded || !user) return;
    let active = true;
    setLoadingProfiles(true);

    fetchAllProfiles(user.id)
      .then(({ profiles: loaded }) => {
        if (active) setProfiles(loaded);
      })
      .catch(() => {
        // Ignore fetch errors; cards cleanly fall back to upload prompt
      })
      .finally(() => {
        if (active) setLoadingProfiles(false);
      });

    return () => {
      active = false;
    };
  }, [isLoaded, user]);

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex flex-col justify-center items-center p-4 sm:p-8 bg-gradient-to-b from-background via-background/95 to-muted/20 relative">
      {/* Top Bar */}
      <div className="w-full max-w-5xl flex items-center justify-between mb-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to="/ai-interview/history"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border bg-card/80 hover:bg-card border-border text-muted-foreground hover:text-foreground shadow-sm transition-all"
          >
            <History className="w-3.5 h-3.5 text-primary" />
            <span>Interview History</span>
          </Link>

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border shadow-sm transition-all ${
            backendStatus === "not-found"
              ? "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
              : "bg-card/80 hover:bg-card border-border text-muted-foreground hover:text-foreground"
          }`}
          title="Configure backend target URL"
        >
          <Server
            className={`w-3.5 h-3.5 ${
              backendStatus === "not-found"
                ? "text-amber-600 dark:text-amber-400 animate-pulse"
                : "text-blue-500"
            }`}
          />
          <span className="hidden sm:inline">
            {backendStatus === "not-found" ? "Configure Render URL" : "Backend API"}
          </span>
            <Settings className="w-3 h-3 ml-0.5 opacity-70" />
          </button>
        </div>
      </div>

      <BackendSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      <div className="w-full max-w-5xl space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Choose Interview Track</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Select Your AI Technical Interview
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
            Pick a role below. If you already saved a profile for that role, your details will load
            automatically for review—otherwise you can upload a resume directly.
          </p>
        </div>

        {/* 3 Role Interview Options */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {INTERVIEW_ROLE_CARDS.map((card) => {
            const Icon = card.icon;
            const roleProfile = profiles[card.role];
            const hasSavedProfile = isRoleProfileConfigured(roleProfile);

            return (
              <button
                key={card.role}
                type="button"
                onClick={() => navigate(`/ai-interview/${card.slug}`)}
                className={`group relative text-left bg-card border rounded-2xl p-6 shadow-md transition-all duration-200 hover:-translate-y-1 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring flex flex-col gap-5 ${card.accent}`}
              >
                {/* Status Badge */}
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center transition-transform duration-200 group-hover:scale-110 ${card.iconBg}`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>

                  {!loadingProfiles && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                        hasSavedProfile
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                          : "bg-muted text-muted-foreground border-border"
                      }`}
                    >
                      {hasSavedProfile ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Profile Ready</span>
                        </>
                      ) : (
                        <>
                          <FileUp className="w-3 h-3" />
                          <span>Upload Resume</span>
                        </>
                      )}
                    </span>
                  )}
                </div>

                {/* Content */}
                <div className="space-y-2 flex-1">
                  <div>
                    <h2 className="text-lg font-semibold text-foreground">{card.title}</h2>
                    <p className="text-xs font-medium text-muted-foreground">{card.subtitle}</p>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">{card.focus}</p>
                  {hasSavedProfile && roleProfile?.resumeFileName && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 truncate pt-1">
                      Resume: {roleProfile.resumeFileName}
                    </p>
                  )}
                </div>

                {/* CTA */}
                <div className="flex items-center gap-1.5 text-sm font-medium text-foreground pt-1 border-t border-border/60">
                  <span>
                    {hasSavedProfile ? "Preview Profile & Start" : "Upload Resume & Start"}
                  </span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Interview History Card */}
        <button
          type="button"
          onClick={() => navigate("/ai-interview/history")}
          className="group w-full text-left bg-card border rounded-2xl p-5 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl border bg-primary/10 text-primary border-primary/20 flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Past Interview History
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Review all interviews you have taken with role, date &amp; time, scores, AI feedback, and full transcripts.
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-primary shrink-0">
            <span>View history</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </div>
        </button>

        <p className="text-center text-xs text-muted-foreground">
          Want to pre-load or update your saved resumes?{" "}
          <Link to="/profile" className="text-primary font-medium hover:underline">
            Manage your Candidate Profiles
          </Link>
        </p>
      </div>
    </div>
  );
}
