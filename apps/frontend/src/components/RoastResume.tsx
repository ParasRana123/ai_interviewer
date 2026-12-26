import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from "react";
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
  Terminal,
  UploadCloud,
  UserCheck,
  X,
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
type ReportSectionTab = "all" | "lines" | "signals" | "sections";

const ROAST_LOADING_LINES = [
  "Auditing bullet points for inflated numbers and empty filler...",
  "Cross-checking claimed stack against actual shipped projects...",
  "Translating corporate buzzwords into plain engineering English...",
  "Compiling hiring-committee red flags and section notes...",
  "Measuring how fast a technical recruiter stops skimming...",
];

const ROLE_ICONS: Record<ProfileRole, typeof Code2> = {
  SDE: Code2,
  ML: BrainCircuit,
  DATA_ENGINEER: Database,
};

const REPORT_TABS: Array<{ id: ReportSectionTab; label: string }> = [
  { id: "all", label: "All Sections" },
  { id: "lines", label: "Line-by-Line" },
  { id: "signals", label: "Buzzwords & Flags" },
  { id: "sections", label: "Section Breakdown" },
];

const textareaClasses =
  "border-input placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground ring-ring/10 dark:ring-ring/20 outline-ring/50 flex min-h-[210px] w-full rounded-lg border bg-background px-3.5 py-3 text-sm shadow-xs transition-[color,box-shadow] focus-visible:ring-4 focus-visible:outline-1 disabled:cursor-not-allowed disabled:opacity-50";

function getSurvivalBarColor(score: number): string {
  if (score <= 25) return "bg-rose-500";
  if (score <= 55) return "bg-amber-500";
  return "bg-emerald-500";
}

function getSurvivalLabel(score: number): string {
  if (score <= 20) return "Critical Risk";
  if (score <= 45) return "Low Odds";
  if (score <= 70) return "Borderline";
  return "Competitive";
}

function getCringeBarColor(cringe: number): string {
  if (cringe >= 75) return "bg-rose-500";
  if (cringe >= 50) return "bg-amber-500";
  return "bg-emerald-500";
}

function getCringeLabel(cringe: number): string {
  if (cringe >= 75) return "Severe Fluff";
  if (cringe >= 50) return "Elevated";
  return "Controlled";
}

export function RoastResume() {
  const navigate = useNavigate();
  const { user, isLoaded } = useUser();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [persona, setPersona] = useState<RoastPersona>("SCORCHED_EARTH");
  const [inputMode, setInputMode] = useState<InputMode>("upload");
  const [reportTab, setReportTab] = useState<ReportSectionTab>("all");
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

  const selectedPersonaMeta = useMemo(
    () => ROAST_PERSONAS.find((p) => p.id === persona) ?? ROAST_PERSONAS[0]!,
    [persona]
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

  function handleDropzoneKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInputRef.current?.click();
    }
  }

  function clearSelectedFile() {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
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
      setReportTab("all");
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
      setReportTab("all");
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
      setReportTab("all");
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
    setReportTab("all");
  }

  const activePersonaMeta = ROAST_PERSONAS.find((p) => p.id === (roast?.persona ?? persona));

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full px-4 sm:px-6 py-8 sm:py-10">
      <div className="mx-auto max-w-4xl space-y-6 pb-12">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground border">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
            <span>Unfiltered AI Critique</span>
          </span>
        </div>

        {/* Page Title */}
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Resume Roast
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
            No generic formatting tips or polite encouragement. Submit a resume to get a sharp,
            candid breakdown of weak bullets, empty buzzwords, and suspicious project claims.
          </p>
        </div>

        {roast ? (
          /* Roast Report Stage */
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Report Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-md bg-muted font-medium text-foreground">
                  {roast.sourceLabel}
                </span>
                <span className="px-2.5 py-1 rounded-md border bg-background text-muted-foreground font-medium">
                  {activePersonaMeta?.label ?? roast.persona}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleCopyRoast}>
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <ClipboardCopy className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownloadRoast}>
                  <Download className="w-3.5 h-3.5" />
                  <span>Export .md</span>
                </Button>
                <Button size="sm" onClick={resetRoast}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>New Roast</span>
                </Button>
              </div>
            </div>

            {/* Split Scorecard & Opening Burn Dossier */}
            <Card className="overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-12">
                {/* Left Narrative Column */}
                <div className="md:col-span-8 p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-muted text-foreground border">
                      <Flame className="w-3.5 h-3.5 text-orange-500" />
                      <span>{roast.verdictBadge}</span>
                    </span>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Opening Assessment
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground leading-snug">
                    {roast.headline}
                  </h2>

                  <div className="border-t pt-4 space-y-3">
                    <div className="space-y-3 text-sm sm:text-[15px] text-foreground/90 leading-relaxed whitespace-pre-line">
                      {roast.openingMonologue}
                    </div>
                  </div>
                </div>

                {/* Right Telemetry Column */}
                <div className="md:col-span-4 border-t md:border-t-0 md:border-l bg-muted/25 p-6 flex flex-col justify-between gap-6">
                  <div className="space-y-5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Screening Metrics
                    </p>

                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          ATS Survival Odds
                        </span>
                        <span className="text-xs font-medium text-foreground">
                          {getSurvivalLabel(roast.survivalScore)}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
                          {roast.survivalScore}
                        </span>
                        <span className="text-xs text-muted-foreground">/ 100</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${getSurvivalBarColor(roast.survivalScore)}`}
                          style={{ width: `${roast.survivalScore}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-border/60">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          Fluff &amp; Buzzword Index
                        </span>
                        <span className="text-xs font-medium text-foreground">
                          {getCringeLabel(roast.cringeMeter)}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
                          {roast.cringeMeter}
                        </span>
                        <span className="text-xs text-muted-foreground">/ 100</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${getCringeBarColor(roast.cringeMeter)}`}
                          style={{ width: `${roast.cringeMeter}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-border/60 pt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{roast.lineByLineCrimeScene.length} flagged lines</span>
                    <span>{roast.redFlags.length} red flags</span>
                  </div>
                </div>
              </div>
            </Card>

            {/* Section View Filter Bar */}
            <nav
              aria-label="Roast report sections"
              className="w-full border-b border-border flex items-center gap-6 overflow-x-auto"
            >
              {REPORT_TABS.map((tab) => {
                const active = reportTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setReportTab(tab.id)}
                    aria-current={active ? "page" : undefined}
                    className={`relative py-2.5 text-sm font-medium whitespace-nowrap transition-colors border-b-2 -mb-px ${
                      active
                        ? "border-primary text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            {/* Line-by-Line Crime Scene */}
            {(reportTab === "all" || reportTab === "lines") && (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Terminal className="w-4 h-4 text-muted-foreground" />
                      <CardTitle className="text-base">Line-by-Line Audit</CardTitle>
                    </div>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {roast.lineByLineCrimeScene.length} entries
                    </span>
                  </div>
                  <CardDescription>
                    Specific claims, bullets, and metrics pulled verbatim from your resume
                  </CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-border pt-0">
                  {roast.lineByLineCrimeScene.map((item, idx) => (
                    <div
                      key={`${item.crime}-${idx}`}
                      className="py-4 first:pt-2 last:pb-0 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                          {item.crime}
                        </span>
                      </div>
                      <blockquote className="rounded-r-md border-l-2 border-foreground/25 bg-muted/30 px-3.5 py-2 font-mono text-xs sm:text-sm text-muted-foreground">
                        &ldquo;{item.quote}&rdquo;
                      </blockquote>
                      <p className="text-sm text-foreground/90 leading-relaxed">{item.burn}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Buzzword Translator + Red Flags */}
            {(reportTab === "all" || reportTab === "signals") && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-2">
                      <MessageSquareWarning className="w-4 h-4 text-muted-foreground" />
                      <CardTitle className="text-base">Buzzword Translation</CardTitle>
                    </div>
                    <CardDescription>Phrasing on the page vs. reviewer takeaway</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="divide-y divide-border">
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
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-muted-foreground" />
                      <CardTitle className="text-base">Interviewer Red Flags</CardTitle>
                    </div>
                    <CardDescription>Issues likely to surface during screening</CardDescription>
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
            )}

            {/* Section-by-Section Breakdown */}
            {(reportTab === "all" || reportTab === "sections") && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Section-by-Section Critique</CardTitle>
                  <CardDescription>
                    Targeted teardown across the individual parts of your resume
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
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-background text-muted-foreground border">
                            {sec.verdict}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">{sec.roast}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Closing Parting Shot & Next Step Card */}
            <div className="bg-card border rounded-xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1">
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
          /* Unified Submission Workspace */
          <div className="space-y-6 animate-in fade-in duration-200">
            <Card className="overflow-hidden">
              {/* Compact Segmented Critique Lens Selector */}
              <div className="p-5 sm:p-6 border-b bg-muted/15 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Critique Lens
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {selectedPersonaMeta.tagline}
                  </span>
                </div>

                <div
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                  role="radiogroup"
                  aria-label="Roast lens"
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
                        className={`py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-medium border transition-all flex items-center justify-between gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          active
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted/40"
                        }`}
                      >
                        <span>{item.label}</span>
                        <span
                          className={`text-[10px] font-medium uppercase tracking-wide px-1.5 py-0.5 rounded ${
                            active
                              ? "bg-primary-foreground/15 text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {item.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Source Mode Underline Tabs (matching ProfileRoleNavbar) */}
              <div className="px-5 sm:px-6 pt-2">
                <nav
                  aria-label="Resume input method"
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
              </div>

              <CardContent className="p-5 sm:p-6 space-y-5">
                {errorMsg && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    {errorMsg}
                  </div>
                )}

                {roasting ? (
                  <div className="rounded-xl border border-dashed py-14 px-6 text-center space-y-3 bg-muted/20">
                    <div className="mx-auto w-11 h-11 rounded-xl border bg-background text-foreground flex items-center justify-center shadow-xs">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-semibold text-sm text-foreground">
                        Generating Resume Critique
                      </p>
                      <p className="text-xs sm:text-sm text-muted-foreground">
                        {ROAST_LOADING_LINES[loadingMsgIdx]}
                      </p>
                    </div>
                  </div>
                ) : inputMode === "upload" ? (
                  <div className="space-y-4">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <div
                      role="button"
                      tabIndex={0}
                      onKeyDown={handleDropzoneKeyDown}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`group cursor-pointer rounded-xl border-2 border-dashed p-8 sm:p-10 text-center transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isDragging
                          ? "border-primary bg-muted/40"
                          : "border-border hover:border-foreground/30 hover:bg-muted/25"
                      }`}
                    >
                      <div className="mx-auto w-11 h-11 rounded-xl border bg-background text-foreground shadow-xs flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-105">
                        <UploadCloud className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-sm text-foreground">
                          {selectedFile
                            ? "Click or drop another PDF to replace"
                            : "Drop your resume PDF here, or click to browse"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Supports text-based PDFs up to 10MB
                        </p>
                      </div>
                    </div>

                    {selectedFile && (
                      <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 px-3.5 py-2.5 text-sm">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                          <span className="font-medium text-foreground truncate">
                            {selectedFile.name}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                            {(selectedFile.size / 1024).toFixed(1)} KB
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={clearSelectedFile}
                          className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                          aria-label="Remove selected file"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      <Button onClick={handleRoastPdf} disabled={!selectedFile}>
                        <Flame className="w-4 h-4 text-orange-400" />
                        <span>Run Resume Roast</span>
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
                            className="rounded-xl border bg-background p-4 flex flex-col justify-between gap-4 transition-colors hover:border-foreground/25"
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
                                  {ready ? "Configured" : "Empty"}
                                </span>
                              </div>
                              <div>
                                <h3 className="font-semibold text-sm text-foreground">
                                  {opt.label}
                                </h3>
                                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                                  {ready
                                    ? saved?.resumeFileName || opt.description
                                    : "Upload a resume for this role on your Profile page first."}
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
                      rows={9}
                      placeholder="Paste your resume text here—summary, work experience bullets, projects, skills, and achievements..."
                      className={textareaClasses}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                        <span>{pastedText.trim().length} / 25,000 characters</span>
                        {pastedText.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setPastedText("")}
                            className="text-muted-foreground hover:text-foreground underline underline-offset-2"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <Button
                        onClick={handleRoastText}
                        disabled={pastedText.trim().length < 40}
                      >
                        <Flame className="w-4 h-4 text-orange-400" />
                        <span>Run Resume Roast</span>
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quiet Feature Breakdown Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div className="rounded-xl border bg-card/60 p-4 space-y-1">
                <p className="text-xs font-semibold text-foreground">Line-by-Line Audit</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Flags weak verbs, unverified metrics, and hollow bullet points verbatim.
                </p>
              </div>
              <div className="rounded-xl border bg-card/60 p-4 space-y-1">
                <p className="text-xs font-semibold text-foreground">Buzzword Translation</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Decodes exaggerated claims into what engineers and recruiters actually infer.
                </p>
              </div>
              <div className="rounded-xl border bg-card/60 p-4 space-y-1">
                <p className="text-xs font-semibold text-foreground">Section Teardown</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Evaluates experience, project originality, and skill credibility together.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
