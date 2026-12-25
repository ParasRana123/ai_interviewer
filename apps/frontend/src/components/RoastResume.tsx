import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useUser } from "@clerk/react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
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
  UserCheck,
} from "lucide-react";
import { Button } from "./ui/button";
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
  "Scanning for 'passionate fast learner' clichés...",
  "Fact-checking that suspicious 'improved latency by 400%' bullet...",
  "Counting how many Todo & Weather apps are disguised as microservices...",
  "Consulting a sleep-deprived Staff Engineer for maximum emotional damage...",
  "Calculating how fast HR slams the Reject button...",
];

const ROLE_ICONS: Record<ProfileRole, typeof Code2> = {
  SDE: Code2,
  ML: BrainCircuit,
  DATA_ENGINEER: Database,
};

function getSurvivalBarColor(score: number): string {
  if (score <= 25) return "bg-rose-500";
  if (score <= 55) return "bg-orange-500";
  return "bg-amber-500";
}

function getCringeBarColor(cringe: number): string {
  if (cringe >= 75) return "bg-rose-600";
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
    () =>
      PROFILE_ROLE_OPTIONS.filter((opt) => isRoleProfileConfigured(profiles[opt.id])).length,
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
      toast.success("Roast copied to clipboard. Share the pain responsibly.");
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
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full px-4 sm:px-6 py-8 sm:py-10">
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/25">
            <Flame className="w-3.5 h-3.5" />
            <span>Zero-Mercy Resume Roast</span>
          </span>
        </div>

        {/* Hero Heading */}
        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl bg-orange-500/10 border border-orange-500/25 text-orange-500 flex items-center justify-center shrink-0">
              <Flame className="w-6 h-6" />
            </span>
            <span>Roast My Resume</span>
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-3xl">
            No polite career coaching, no "try quantifying your impact," and zero sugarcoating. Drop
            your resume below to watch AI tear apart every weak bullet, inflated percentage,
            tutorial-clone project, and shameless buzzword.
          </p>
        </div>

        {/* Roast Stage (when output is ready) */}
        {roast ? (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-card border rounded-2xl p-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="px-2.5 py-1 rounded-full bg-muted border font-medium text-foreground">
                  {roast.sourceLabel}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-orange-500/10 border border-orange-500/25 text-orange-600 dark:text-orange-400 font-medium">
                  {ROAST_PERSONAS.find((p) => p.id === roast.persona)?.label ?? roast.persona}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleCopyRoast} className="gap-1.5">
                  <ClipboardCopy className="w-3.5 h-3.5" />
                  <span>Copy Roast</span>
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownloadRoast} className="gap-1.5">
                  <Download className="w-3.5 h-3.5" />
                  <span>Export .md</span>
                </Button>
                <Button size="sm" onClick={resetRoast} className="gap-1.5 bg-orange-600 hover:bg-orange-700 text-white">
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Roast Another</span>
                </Button>
              </div>
            </div>

            {/* Hero Burn Card */}
            <div className="relative overflow-hidden bg-card border border-orange-500/30 rounded-2xl p-6 sm:p-8 shadow-lg space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                  <Skull className="w-3.5 h-3.5" />
                  <span>{roast.verdictBadge}</span>
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground leading-snug">
                {roast.headline}
              </h2>

              {/* Meters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-muted-foreground uppercase tracking-wider">
                      ATS Survival Odds
                    </span>
                    <span className="font-bold text-foreground">{roast.survivalScore}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getSurvivalBarColor(roast.survivalScore)}`}
                      style={{ width: `${roast.survivalScore}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-muted-foreground uppercase tracking-wider">
                      Cringe &amp; Buzzword Index
                    </span>
                    <span className="font-bold text-foreground">{roast.cringeMeter}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getCringeBarColor(roast.cringeMeter)}`}
                      style={{ width: `${roast.cringeMeter}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Opening Monologue */}
              <div className="border-t pt-5 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  The Opening Burn
                </h3>
                <div className="space-y-3 text-sm sm:text-base text-foreground/90 leading-relaxed whitespace-pre-line">
                  {roast.openingMonologue}
                </div>
              </div>
            </div>

            {/* Line-by-Line Crime Scene */}
            <div className="bg-card border rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Terminal className="w-5 h-5 text-rose-500" />
                <h3 className="text-lg font-semibold text-foreground">
                  Line-by-Line Crime Scene
                </h3>
              </div>
              <div className="space-y-4">
                {roast.lineByLineCrimeScene.map((item, idx) => (
                  <div
                    key={`${item.crime}-${idx}`}
                    className="rounded-xl border bg-muted/30 p-4 space-y-2.5"
                  >
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                      Crime: {item.crime}
                    </span>
                    <blockquote className="text-xs sm:text-sm font-mono bg-background border rounded-lg px-3 py-2 text-muted-foreground">
                      "{item.quote}"
                    </blockquote>
                    <p className="text-sm text-foreground leading-relaxed">{item.burn}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Buzzword Graveyard & Red Flags */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-card border rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                  <MessageSquareWarning className="w-5 h-5 text-orange-500" />
                  <h3 className="text-lg font-semibold text-foreground">
                    Buzzword-to-English Translator
                  </h3>
                </div>
                <div className="space-y-3">
                  {roast.buzzwordGraveyard.map((item, idx) => (
                    <div
                      key={`${item.phrase}-${idx}`}
                      className="rounded-xl border bg-muted/30 p-3.5 space-y-1"
                    >
                      <div className="text-xs font-semibold uppercase tracking-wide text-orange-600 dark:text-orange-400">
                        "{item.phrase}"
                      </div>
                      <p className="text-sm text-foreground/90">{item.translation}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-card border rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-500" />
                  <h3 className="text-lg font-semibold text-foreground">
                    Instant Interviewer Red Flags
                  </h3>
                </div>
                <ul className="space-y-3">
                  {roast.redFlags.map((flag, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm text-foreground/90 bg-rose-500/5 border border-rose-500/15 rounded-xl p-3.5"
                    >
                      <span className="text-rose-500 font-bold shrink-0">#{idx + 1}</span>
                      <span>{flag}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Section-by-Section Demolition */}
            <div className="bg-card border rounded-2xl p-6 shadow-sm space-y-4">
              <h3 className="text-lg font-semibold text-foreground">
                Section-by-Section Demolition
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {roast.sectionRoasts.map((sec, idx) => (
                  <div
                    key={`${sec.section}-${idx}`}
                    className="rounded-xl border bg-muted/25 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-foreground">{sec.section}</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                        {sec.verdict}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{sec.roast}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Final Mic Drop */}
            <div className="bg-gradient-to-r from-orange-500/10 via-rose-500/10 to-card border border-orange-500/30 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  Final Parting Shot
                </span>
                <p className="text-base sm:text-lg font-semibold text-foreground">
                  "{roast.finalPartingShot}"
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => navigate("/ai-interview")}
                className="shrink-0 gap-2 border-orange-500/30 hover:bg-orange-500/10"
              >
                <Mic className="w-4 h-4 text-orange-500" />
                <span>Dare to try an AI Interview</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ) : (
          /* Input & Configuration Stage */
          <div className="space-y-6">
            {/* Step 1: Roast Persona */}
            <div className="bg-card border rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  1. Pick Your Executioner
                </h2>
                <span className="text-xs text-muted-foreground">
                  All modes are unfiltered and brutal
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {ROAST_PERSONAS.map((item) => {
                  const active = persona === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPersona(item.id)}
                      className={`text-left rounded-xl border p-4 transition-all ${
                        active
                          ? "border-orange-500 bg-orange-500/10 shadow-sm"
                          : "bg-background hover:border-orange-500/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-semibold text-sm text-foreground">{item.label}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium uppercase ${
                            active
                              ? "bg-orange-500 text-white"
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
            </div>

            {/* Step 2: Source Selector */}
            <div className="bg-card border rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  2. Hand Over the Evidence
                </h2>
                <div className="inline-flex rounded-xl border bg-muted/40 p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => setInputMode("upload")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 ${
                      inputMode === "upload"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>Upload PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode("profile")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 ${
                      inputMode === "profile"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Saved Profiles ({configuredRoleCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode("text")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 ${
                      inputMode === "text"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Paste Text</span>
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-400">
                  {errorMsg}
                </div>
              )}

              {roasting ? (
                <div className="rounded-2xl border border-orange-500/30 bg-orange-500/5 py-12 px-6 text-center space-y-4">
                  <div className="mx-auto w-12 h-12 rounded-2xl bg-orange-500/15 text-orange-500 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin" />
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">
                      Preheating the roast oven...
                    </p>
                    <p className="text-sm text-muted-foreground">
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
                    className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
                      isDragging
                        ? "border-orange-500 bg-orange-500/10"
                        : "border-border hover:border-orange-500/50 hover:bg-muted/30"
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <div className="mx-auto w-12 h-12 rounded-xl bg-orange-500/10 text-orange-500 border border-orange-500/20 flex items-center justify-center mb-3">
                      <FileUp className="w-6 h-6" />
                    </div>
                    {selectedFile ? (
                      <div className="space-y-1">
                        <p className="font-semibold text-foreground">{selectedFile.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {(selectedFile.size / 1024).toFixed(1)} KB • Click to swap PDF
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">
                          Drop your resume PDF here, or click to browse
                        </p>
                        <p className="text-xs text-muted-foreground">
                          PDF up to 10MB • Nothing inside is safe
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <Button
                      onClick={handleRoastPdf}
                      disabled={!selectedFile}
                      className="gap-2 bg-orange-600 hover:bg-orange-700 text-white"
                    >
                      <Flame className="w-4 h-4" />
                      <span>Incinerate This Resume</span>
                    </Button>
                  </div>
                </div>
              ) : inputMode === "profile" ? (
                loadingProfiles ? (
                  <div className="py-10 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Checking your saved profile tracks...</span>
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
                          className="rounded-xl border bg-background p-4 flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="w-9 h-9 rounded-lg bg-orange-500/10 text-orange-500 border border-orange-500/20 flex items-center justify-center">
                                <Icon className="w-4 h-4" />
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                  ready
                                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {ready ? "Ready" : "Empty"}
                              </span>
                            </div>
                            <h3 className="font-semibold text-sm text-foreground">{opt.label}</h3>
                            <p className="text-xs text-muted-foreground">
                              {ready
                                ? saved?.resumeFileName || opt.description
                                : "No resume saved for this track yet."}
                            </p>
                          </div>

                          {ready ? (
                            <Button
                              size="sm"
                              onClick={() => handleRoastProfile(opt.id)}
                              className="w-full gap-1.5 bg-orange-600 hover:bg-orange-700 text-white"
                            >
                              <Flame className="w-3.5 h-3.5" />
                              <span>Roast {opt.label}</span>
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => navigate("/profile")}
                              className="w-full"
                            >
                              Upload in Profile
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
                    placeholder="Paste your entire resume here—summary, bloated bullet points, suspicious percentages, and all..."
                    className="w-full rounded-xl border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-orange-500/50"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">
                      {pastedText.trim().length} / 25,000 characters
                    </span>
                    <Button
                      onClick={handleRoastText}
                      disabled={pastedText.trim().length < 40}
                      className="gap-2 bg-orange-600 hover:bg-orange-700 text-white"
                    >
                      <Flame className="w-4 h-4" />
                      <span>Roast Pasted Text</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
