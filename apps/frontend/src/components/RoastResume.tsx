import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useUser } from "@clerk/react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Check,
  ClipboardCopy,
  Code2,
  Database,
  Download,
  FileText,
  FileUp,
  Flame,
  Loader2,
  MessageSquareWarning,
  Mic,
  RotateCcw,
  Skull,
  Terminal,
  UploadCloud,
  UserCheck,
} from "lucide-react";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { extractApiErrorMessage } from "@/lib/api";
import { fetchAllProfiles } from "@/lib/profileApi";
import {
  formatRoastAsMarkdown,
  roastRawResumeText,
  roastSavedProfile,
  roastUploadedPdf,
} from "@/lib/roastApi";
import {
  PROFILE_ROLE_OPTIONS,
  isRoleProfileConfigured,
  type ProfileMap,
  type ProfileRole,
} from "@/types/profile";
import { ROAST_PERSONAS, type ResumeRoast, type RoastPersona } from "@/types/roast";

type InputMode = "upload" | "profile" | "text";

const ROAST_LOADING_LINES = [
  "Scanning for inflated metrics and empty buzzwords...",
  "Cross-examining your project titles against reality...",
  "Counting how many generic claims are carrying the page...",
  "Drafting an unfiltered hiring-committee postmortem...",
  "Estimating recruiter skim time before rejection...",
];

const ROLE_ICONS: Record<ProfileRole, typeof Code2> = {
  SDE: Code2,
  ML: BrainCircuit,
  DATA_ENGINEER: Database,
};

const textareaClasses =
  "border-input placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground ring-ring/10 dark:ring-ring/20 outline-ring/50 flex min-h-[220px] w-full rounded-lg border bg-background px-3.5 py-3 text-sm shadow-xs transition-[color,box-shadow] focus-visible:ring-4 focus-visible:outline-1 disabled:cursor-not-allowed disabled:opacity-50";

function getSurvivalBarColor(score: number): string {
  if (score <= 25) return "bg-rose-500";
  if (score <= 55) return "bg-orange-500";
  return "bg-emerald-500";
}

function getCringeBarColor(cringe: number): string {
  if (cringe >= 75) return "bg-rose-500";
  if (cringe >= 50) return "bg-orange-500";
  return "bg-amber-500";
}

export function RoastResume() {
  const navigate = useNavigate();
  const { user, isLoaded } = useUser();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [persona, setPersona] = useState<RoastPersona>("SCORCHED_EARTH");
  const [inputMode, setInputMode] = useState<InputMode>("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [profiles, setProfiles] = useState<ProfileMap>({
    SDE: null,
    ML: null,
    DATA_ENGINEER: null,
  });
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [roasting, setRoasting] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [roast, setRoast] = useState<ResumeRoast | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !user?.id) {
      setLoadingProfiles(false);
      return;
    }
    let mounted = true;
    setLoadingProfiles(true);
    fetchAllProfiles(user.id)
      .then(({ profiles: loaded }) => {
        if (mounted) setProfiles(loaded);
      })
      .catch(() => {
        // Non-blocking: user can still upload PDF or paste text
      })
      .finally(() => {
        if (mounted) setLoadingProfiles(false);
      });
    return () => {
      mounted = false;
    };
  }, [isLoaded, user?.id]);

  useEffect(() => {
    if (!roasting) return;
    setLoadingMsgIdx(0);
    const id = window.setInterval(() => {
      setLoadingMsgIdx((prev) => (prev + 1) % ROAST_LOADING_LINES.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, [roasting]);

  const configuredRoleCount = useMemo(
    () => PROFILE_ROLE_OPTIONS.filter((opt) => isRoleProfileConfigured(profiles[opt.id])).length,
    [profiles]
  );

  function validateAndPickFile(file: File | undefined) {
    if (!file) return;
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      toast.error("Please upload a PDF file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Resume file must be under 10MB.");
      return;
    }
    setSelectedFile(file);
    setErrorMsg(null);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    validateAndPickFile(e.target.files?.[0]);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    validateAndPickFile(e.dataTransfer.files?.[0]);
  }

  async function handleRoastPdf() {
    if (!selectedFile) {
      toast.error("Pick a PDF resume first so the AI has someone to roast.");
      return;
    }
    setRoasting(true);
    setErrorMsg(null);
    try {
      const result = await roastUploadedPdf(selectedFile, persona);
      setRoast(result);
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to roast uploaded resume.");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setRoasting(false);
    }
  }

  async function handleRoastProfile(role: ProfileRole) {
    if (!user?.id) {
      toast.error("Please sign in to roast your saved profile.");
      return;
    }
    setRoasting(true);
    setErrorMsg(null);
    try {
      const result = await roastSavedProfile(user.id, role, persona);
      setRoast(result);
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to roast saved profile.");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setRoasting(false);
    }
  }

  async function handleRoastText() {
    const trimmed = pastedText.trim();
    if (trimmed.length < 40) {
      toast.error("Paste at least 40 characters of resume text—give us some ammo first.");
      return;
    }
    setRoasting(true);
    setErrorMsg(null);
    try {
      const result = await roastRawResumeText(trimmed, persona, "Pasted Resume");
      setRoast(result);
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to roast pasted resume text.");
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setRoasting(false);
    }
  }

  async function handleCopyRoast() {
    if (!roast) return;
    try {
      await navigator.clipboard.writeText(formatRoastAsMarkdown(roast));
      setCopied(true);
      toast.success("Roast copied to clipboard.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  function handleDownloadRoast() {
    if (!roast) return;
    const md = formatRoastAsMarkdown(roast);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `resume-roast-${Date.now()}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function resetRoast() {
    setRoast(null);
    setErrorMsg(null);
    setCopied(false);
  }

  const activePersonaMeta = ROAST_PERSONAS.find((p) => p.id === (roast?.persona ?? persona));

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full px-4 sm:px-6 py-8 sm:py-10">
      <div className="mx-auto max-w-5xl space-y-6 pb-12">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
            <Flame className="w-3.5 h-3.5" />
            <span>Unfiltered Resume Roast</span>
          </span>
        </div>

        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b pb-6">
          <div className="w-12 h-12 rounded-xl border bg-orange-500/10 text-orange-500 border-orange-500/20 flex items-center justify-center shrink-0">
            <Flame className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Roast My Resume
            </h1>
            <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
              Skip the polite HR advice. Submit your resume for a sharp, unforgiving breakdown of
              every weak bullet, hollow buzzword, and questionable project claim.
            </p>
          </div>
        </div>

        {roast ? (
          /* Roast Output Stage */
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Utility Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-md bg-muted font-medium text-foreground">
                  {roast.sourceLabel}
                </span>
                <span className="px-2.5 py-1 rounded-md bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 font-medium">
                  {activePersonaMeta?.label ?? roast.persona}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleCopyRoast}>
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownloadRoast}>
                  <Download className="w-3.5 h-3.5" />
                  <span>Export .md</span>
                </Button>
                <Button size="sm" onClick={resetRoast}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Roast Another</span>
                </Button>
              </div>
            </div>

            {/* Primary Verdict & Opening Burn Card */}
            <Card className="overflow-hidden">
              <CardHeader className="space-y-4 pb-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                    <Skull className="w-3.5 h-3.5" />
                    <span>{roast.verdictBadge}</span>
                  </span>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Roast Verdict
                  </span>
                </div>

                <CardTitle className="text-xl sm:text-2xl leading-snug">
                  {roast.headline}
                </CardTitle>

                {/* Metrics Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="rounded-lg border bg-muted/30 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-muted-foreground">ATS Survival Odds</span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {roast.survivalScore}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${getSurvivalBarColor(roast.survivalScore)}`}
                        style={{ width: `${roast.survivalScore}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-lg border bg-muted/30 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-muted-foreground">
                        Fluff &amp; Buzzword Index
                      </span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {roast.cringeMeter}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${getCringeBarColor(roast.cringeMeter)}`}
                        style={{ width: `${roast.cringeMeter}%` }}
                      />
                    </div>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="border-t pt-5 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Opening Burn
                </p>
                <div className="space-y-3 text-sm sm:text-[15px] text-foreground/90 leading-relaxed whitespace-pre-line">
                  {roast.openingMonologue}
                </div>
              </CardContent>
            </Card>

            {/* Line-by-Line Crime Scene */}
            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-500 border border-rose-500/20 flex items-center justify-center shrink-0">
                    <Terminal className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Line-by-Line Crime Scene</CardTitle>
                    <CardDescription>
                      Exact lines, boasts, and phrasing pulled straight from the evidence
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="divide-y divide-border pt-0">
                {roast.lineByLineCrimeScene.map((item, idx) => (
                  <div
                    key={`${item.crime}-${idx}`}
                    className="py-4 first:pt-2 last:pb-0 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono text-muted-foreground">
                        #{String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                        {item.crime}
                      </span>
                    </div>
                    <blockquote className="border-l-2 border-orange-500/50 pl-3.5 py-0.5 font-mono text-xs sm:text-sm text-muted-foreground">
                      &ldquo;{item.quote}&rdquo;
                    </blockquote>
                    <p className="text-sm text-foreground leading-relaxed">{item.burn}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Buzzword Translator + Red Flags */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-500 border border-orange-500/20 flex items-center justify-center shrink-0">
                      <MessageSquareWarning className="w-4 h-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base">Buzzword-to-English</CardTitle>
                      <CardDescription>What you wrote vs. what reviewers read</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="divide-y divide-border pt-0">
                  {roast.buzzwordGraveyard.map((item, idx) => (
                    <div
                      key={`${item.phrase}-${idx}`}
                      className="py-3 first:pt-1 last:pb-0 space-y-1"
                    >
                      <div className="text-xs font-semibold text-foreground">
                        &ldquo;{item.phrase}&rdquo;
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {item.translation}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-500 border border-rose-500/20 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base">Interviewer Red Flags</CardTitle>
                      <CardDescription>Triggers likely to derail screening calls</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <ul className="divide-y divide-border">
                    {roast.redFlags.map((flag, idx) => (
                      <li
                        key={idx}
                        className="py-3 first:pt-1 last:pb-0 flex items-start gap-3 text-sm text-foreground/90 leading-relaxed"
                      >
                        <span className="mt-0.5 w-5 h-5 rounded-md bg-muted text-muted-foreground font-mono text-[11px] font-semibold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span>{flag}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>

            {/* Section-by-Section Demolition */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-base">Section-by-Section Breakdown</CardTitle>
                <CardDescription>
                  Focused critiques across individual areas of your resume
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {roast.sectionRoasts.map((sec, idx) => (
                    <div
                      key={`${sec.section}-${idx}`}
                      className="rounded-xl border bg-muted/20 p-4 space-y-2 transition-colors hover:bg-muted/35"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-foreground">
                          {sec.section}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-muted text-muted-foreground border">
                          {sec.verdict}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">{sec.roast}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Closing Parting Shot & Next Step Card */}
            <div className="bg-card border rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Parting Shot
                </p>
                <p className="text-sm sm:text-base font-medium text-foreground leading-relaxed">
                  &ldquo;{roast.finalPartingShot}&rdquo;
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => navigate("/ai-interview")}
                className="shrink-0 group"
              >
                <Mic className="w-4 h-4 text-primary" />
                <span>Try Live AI Interview</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Button>
            </div>
          </div>
        ) : (
          /* Setup & Submission Stage */
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Step 1: Roast Perspective */}
            <Card>
              <CardHeader className="pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    1. Choose Roast Voice
                  </p>
                  <span className="text-xs text-muted-foreground">
                    All modes are unfiltered and brutal
                  </span>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div
                  className="grid grid-cols-1 md:grid-cols-3 gap-3"
                  role="radiogroup"
                  aria-label="Roast voice"
                >
                  {ROAST_PERSONAS.map((item) => {
                    const active = persona === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setPersona(item.id)}
                        className={`text-left rounded-xl border p-4 transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          active
                            ? "border-primary bg-muted/40 shadow-sm"
                            : "border-border bg-background hover:bg-muted/25 hover:border-border/80"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-semibold text-sm text-foreground">{item.label}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide ${
                              active
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-muted-foreground border"
                            }`}
                          >
                            {item.badge}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {item.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Step 2: Resume Input Card */}
            <Card>
              <CardHeader className="pb-0 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    2. Provide Resume
                  </p>
                  <span className="text-xs text-muted-foreground">PDF, saved profile, or text</span>
                </div>

                {/* Underline tab bar matching ProfileRoleNavbar */}
                <nav
                  aria-label="Resume source tabs"
                  className="w-full border-b border-border flex items-center gap-6 overflow-x-auto"
                >
                  <button
                    type="button"
                    onClick={() => setInputMode("upload")}
                    aria-current={inputMode === "upload" ? "page" : undefined}
                    className={`relative py-3 text-sm font-medium whitespace-nowrap transition-colors inline-flex items-center gap-2 border-b-2 -mb-px ${
                      inputMode === "upload"
                        ? "border-primary text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <FileUp className="w-4 h-4" />
                    <span>Upload PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setInputMode("profile")}
                    aria-current={inputMode === "profile" ? "page" : undefined}
                    className={`relative py-3 text-sm font-medium whitespace-nowrap transition-colors inline-flex items-center gap-2 border-b-2 -mb-px ${
                      inputMode === "profile"
                        ? "border-primary text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Saved Profiles ({configuredRoleCount})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setInputMode("text")}
                    aria-current={inputMode === "text" ? "page" : undefined}
                    className={`relative py-3 text-sm font-medium whitespace-nowrap transition-colors inline-flex items-center gap-2 border-b-2 -mb-px ${
                      inputMode === "text"
                        ? "border-primary text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                    <span>Paste Text</span>
                  </button>
                </nav>
              </CardHeader>

              <CardContent className="pt-6 space-y-5">
                {errorMsg && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    {errorMsg}
                  </div>
                )}

                {roasting ? (
                  <div className="rounded-xl border border-dashed py-14 px-6 text-center space-y-3 bg-muted/20">
                    <div className="mx-auto w-11 h-11 rounded-xl border bg-orange-500/10 text-orange-500 border-orange-500/20 flex items-center justify-center">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-semibold text-sm text-foreground">
                        Analyzing resume for roast material...
                      </p>
                      <p className="text-xs sm:text-sm text-muted-foreground">
                        {ROAST_LOADING_LINES[loadingMsgIdx]}
                      </p>
                    </div>
                  </div>
                ) : inputMode === "upload" ? (
                  <div className="space-y-4">
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`group cursor-pointer rounded-xl border-2 border-dashed p-8 sm:p-10 text-center transition-all duration-150 ${
                        isDragging
                          ? "border-primary bg-muted/40"
                          : "border-border hover:border-foreground/30 hover:bg-muted/25"
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <div className="mx-auto w-11 h-11 rounded-xl border bg-orange-500/10 text-orange-500 border-orange-500/20 flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-105">
                        <UploadCloud className="w-5 h-5" />
                      </div>
                      {selectedFile ? (
                        <div className="space-y-1">
                          <p className="font-medium text-sm text-foreground">{selectedFile.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {(selectedFile.size / 1024).toFixed(1)} KB • Click to choose another PDF
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <p className="font-medium text-sm text-foreground">
                            Drop your resume PDF here, or click to browse
                          </p>
                          <p className="text-xs text-muted-foreground">
                            PDF up to 10MB • Parsed and shredded instantly
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end">
                      <Button onClick={handleRoastPdf} disabled={!selectedFile}>
                        <Flame className="w-4 h-4 text-orange-400" />
                        <span>Roast This Resume</span>
                      </Button>
                    </div>
                  </div>
                ) : inputMode === "profile" ? (
                  loadingProfiles ? (
                    <div className="py-12 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading your saved profiles...</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {PROFILE_ROLE_OPTIONS.map((opt) => {
                        const saved = profiles[opt.id];
                        const ready = isRoleProfileConfigured(saved);
                        const Icon = ROLE_ICONS[opt.id];
                        return (
                          <div
                            key={opt.id}
                            className="rounded-xl border bg-background p-4 flex flex-col justify-between gap-4 transition-colors hover:border-border/80"
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="w-9 h-9 rounded-lg bg-muted text-foreground border flex items-center justify-center">
                                  <Icon className="w-4 h-4" />
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                    ready
                                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                      : "bg-muted text-muted-foreground"
                                  }`}
                                >
                                  {ready ? "Ready" : "Not uploaded"}
                                </span>
                              </div>
                              <div>
                                <h3 className="font-semibold text-sm text-foreground">
                                  {opt.label}
                                </h3>
                                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                                  {ready
                                    ? saved?.resumeFileName || opt.description
                                    : "Upload this track's resume on your Profile page first."}
                                </p>
                              </div>
                            </div>

                            {ready ? (
                              <Button
                                size="sm"
                                onClick={() => handleRoastProfile(opt.id)}
                                className="w-full"
                              >
                                <Flame className="w-3.5 h-3.5 text-orange-400" />
                                <span>Roast {opt.label}</span>
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => navigate("/profile")}
                                className="w-full"
                              >
                                Go to Profile
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="space-y-4">
                    <textarea
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      rows={10}
                      placeholder="Paste your entire resume text here—summary, experience bullets, projects, skills, and claims..."
                      className={textareaClasses}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {pastedText.trim().length} / 25,000 characters
                      </span>
                      <Button
                        onClick={handleRoastText}
                        disabled={pastedText.trim().length < 40}
                      >
                        <Flame className="w-4 h-4 text-orange-400" />
                        <span>Roast Pasted Text</span>
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
