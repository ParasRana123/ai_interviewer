import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useUser } from "@clerk/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Calendar,
  Clock,
  Code2,
  Database,
  History,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
} from "lucide-react";
import { Button } from "./ui/button";
import { extractApiErrorMessage } from "@/lib/api";
import { fetchInterviewHistory, type InterviewHistoryItem } from "@/lib/interviewApi";
import type { ProfileRole } from "@/types/profile";

type RoleFilter = "ALL" | ProfileRole;

const ROLE_META: Record<
  ProfileRole,
  { label: string; icon: typeof Code2; badgeClass: string; iconBg: string }
> = {
  SDE: {
    label: "SDE",
    icon: Code2,
    badgeClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    iconBg: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  },
  ML: {
    label: "ML",
    icon: BrainCircuit,
    badgeClass: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
    iconBg: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  },
  DATA_ENGINEER: {
    label: "Data Engineer",
    icon: Database,
    badgeClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    iconBg: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
  },
};

function formatDateAndTime(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getScoreBadgeClasses(score: number): string {
  if (score >= 8) {
    return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25";
  }
  if (score >= 5) {
    return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25";
  }
  return "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25";
}

export function InterviewHistory() {
  const navigate = useNavigate();
  const { user, isLoaded } = useUser();
  const [interviews, setInterviews] = useState<InterviewHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");

  const loadHistory = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const items = await fetchInterviewHistory(user.id);
      setInterviews(items);
    } catch (err: any) {
      setError(extractApiErrorMessage(err, "Failed to load your interview history."));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!isLoaded || !user?.id) return;
    void loadHistory();
  }, [isLoaded, user?.id, loadHistory]);

  const filteredInterviews = useMemo(() => {
    if (roleFilter === "ALL") return interviews;
    return interviews.filter((item) => item.role === roleFilter);
  }, [interviews, roleFilter]);

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full py-8 px-4 sm:px-6 bg-gradient-to-b from-background via-background/95 to-muted/20">
      <div className="mx-auto max-w-5xl space-y-6 pb-12">
        {/* Top Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/ai-interview"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to AI Interview</span>
          </Link>

          <Button type="button" size="sm" onClick={() => navigate("/ai-interview")} className="gap-1.5">
            <Plus className="w-4 h-4" />
            <span>New Interview</span>
          </Button>
        </div>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
              <History className="w-3.5 h-3.5" />
              <span>Past Sessions</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground pt-1">
              Interview History
            </h1>
            <p className="text-sm text-muted-foreground">
              Select any past interview to view its role details, score, AI feedback, and full
              conversation transcript.
            </p>
          </div>
        </div>

        {/* Role Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter interviews by role"
          className="border-b border-border flex items-center gap-6 overflow-x-auto"
        >
          {(
            [
              { id: "ALL", label: `All (${interviews.length})` },
              {
                id: "SDE",
                label: `SDE (${interviews.filter((i) => i.role === "SDE").length})`,
              },
              {
                id: "ML",
                label: `ML (${interviews.filter((i) => i.role === "ML").length})`,
              },
              {
                id: "DATA_ENGINEER",
                label: `Data Engineer (${interviews.filter((i) => i.role === "DATA_ENGINEER").length})`,
              },
            ] as Array<{ id: RoleFilter; label: string }>
          ).map((tab) => {
            const active = roleFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRoleFilter(tab.id)}
                className={`py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors ${
                  active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content Area */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading your past interviews...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-4">
            <AlertCircle className="w-8 h-8 text-destructive mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">{error}</p>
              <p className="text-xs text-muted-foreground">
                Please verify your connection and try again.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadHistory()} className="gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </Button>
          </div>
        ) : filteredInterviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card/50 p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-muted mx-auto flex items-center justify-center text-muted-foreground">
              <History className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                {interviews.length === 0
                  ? "No past interviews yet"
                  : "No interviews match this role filter"}
              </h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                {interviews.length === 0
                  ? "Start your first SDE, ML, or Data Engineer interview to see your scores, AI feedback, and transcripts here."
                  : "Try selecting All above or start a new interview for this role."}
              </p>
            </div>
            <Button type="button" onClick={() => navigate("/ai-interview")} className="gap-1.5">
              <Plus className="w-4 h-4" />
              <span>Start an Interview</span>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredInterviews.map((item) => {
              const meta = ROLE_META[item.role];
              const Icon = meta.icon;
              const isDone = item.status === "DONE" || item.score > 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/ai-interview/history/${item.id}`)}
                  className="group w-full text-left bg-card border rounded-2xl p-5 shadow-sm transition-all duration-150 hover:border-primary/40 hover:shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${meta.iconBg}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>

                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-semibold text-foreground truncate">
                          {item.targetRole}
                        </h2>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{formatDateAndTime(item.createdAt)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            {item.durationMinutes} min &bull;{" "}
                            {item.interviewerStyle.toLowerCase()}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{item.messageCount} messages</span>
                        </span>
                      </div>

                      {item.feedbackSummary && (
                        <p className="text-xs text-muted-foreground line-clamp-2 pt-0.5">
                          {item.feedbackSummary}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/60">
                    {isDone ? (
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold border ${getScoreBadgeClasses(
                          item.score
                        )}`}
                      >
                        Score: {item.score} / 10
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground border">
                        {item.status === "INPROGRESS" ? "In Progress" : "Not Started"}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                      <span>View Report & Transcript</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
