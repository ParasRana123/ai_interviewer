import { extractApiErrorMessage, requestWithApiFallback } from "@/lib/api";
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router";
import { toast } from "sonner";
import {
  CheckCircle2,
  TrendingUp,
  Award,
  AlertCircle,
  Copy,
  Download,
  FileText,
  History,
  Calendar,
} from "lucide-react";

interface TranscriptItem {
  type: "ASSISTANT" | "USER" | "Assistant" | "User";
  content: string;
  createdAt: string | Date;
}

interface ResultData {
  transcript: TranscriptItem[];
  score: number;
  feedback: string;
  strengths?: string[];
  improvements?: string[];
  status: "DONE" | "INPROGRESS" | "PRE";
  role?: "SDE" | "ML" | "DATA_ENGINEER";
  targetRole?: string | null;
  interviewerStyle?: "FRIENDLY" | "REALISTIC" | "TOUGH";
  durationMinutes?: number;
  createdAt?: string | Date;
  candidateName?: string | null;
}

export function Result() {
  const { interviewId } = useParams<{ interviewId: string }>();

  const [result, setResult] = useState<ResultData>({
    score: 0,
    feedback: "",
    strengths: [],
    improvements: [],
    transcript: [],
    status: "PRE",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let intervalId: any = null;
    let cancelled = false;

    const fetchResult = async () => {
      try {
        const data = await requestWithApiFallback<any>(
          "get",
          `/result/${interviewId}`,
          undefined,
          { timeout: 45000 }
        );
        if (cancelled) return;
        setError(null);

        let feedbackText = data.feedback || "";
        let strengths: string[] = Array.isArray(data.strengths) ? data.strengths : [];
        let improvements: string[] = Array.isArray(data.improvements) ? data.improvements : [];

        // In case feedback field itself is a serialized JSON string
        if (data.feedback && typeof data.feedback === "string" && data.feedback.startsWith("{")) {
          try {
            const parsed = JSON.parse(data.feedback);
            if (parsed && typeof parsed === "object") {
              feedbackText = parsed.feedback || feedbackText;
              if (Array.isArray(parsed.strengths) && parsed.strengths.length > 0) {
                strengths = parsed.strengths;
              }
              if (Array.isArray(parsed.improvements) && parsed.improvements.length > 0) {
                improvements = parsed.improvements;
              }
            }
          } catch (e) {
            // plain text
          }
        }

        // Fallback default points if empty
        if (strengths.length === 0 && data.score > 0) {
          strengths = [
            "Demonstrated clear technical articulation and structured architectural thinking.",
            "Strong understanding of core web stack concepts and client-server communication.",
            "Constructive engagement and responsiveness across multi-turn follow-up queries."
          ];
        }

        if (improvements.length === 0 && data.score > 0) {
          improvements = [
            "Deepen discussions around production edge cases, network partition recovery, and fault tolerance.",
            "Incorporate quantitative metrics (e.g. latency percentiles, throughput targets) when explaining designs.",
            "Elaborate on automated testing strategies including integration and stress-testing."
          ];
        }

        setResult({
          score: data.score || 0,
          feedback: feedbackText,
          strengths,
          improvements,
          transcript: data.transcript || [],
          status: data.status || "DONE",
          role: data.role,
          targetRole: data.targetRole,
          interviewerStyle: data.interviewerStyle,
          durationMinutes: data.durationMinutes,
          createdAt: data.createdAt,
          candidateName: data.candidateName,
        });

        if (data.status === "DONE" || (data.score > 0 && feedbackText)) {
          setLoading(false);
          if (intervalId) clearInterval(intervalId);
        }
      } catch (err: any) {
        console.error("Failed to fetch interview result:", err);
        if (cancelled) return;
        const status = err?.response?.status;
        if (status === 400 || status === 404) {
          setError(extractApiErrorMessage(err, "Interview session not found."));
          setLoading(false);
          if (intervalId) clearInterval(intervalId);
        }
      }
    };

    fetchResult();
    intervalId = setInterval(fetchResult, 3000);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, [interviewId]);

  // Safe date comparison function
  const rawSorted = [...(result.transcript || [])].sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime() || 0;
    const timeB = new Date(b.createdAt).getTime() || 0;
    return timeA - timeB;
  });

  // Clean and filter contiguous duplicates (same speaker with identical text within 10s)
  const sortedTranscript = rawSorted.filter((item, index, arr) => {
    if (index === 0) return true;
    const prev = arr[index - 1];
    if (!prev) return true;
    const isSameType = (item.type || "").toUpperCase() === (prev.type || "").toUpperCase();
    const isSameText = (item.content || "").trim().toLowerCase() === (prev.content || "").trim().toLowerCase();
    const timeDiff = Math.abs((new Date(item.createdAt).getTime() || 0) - (new Date(prev.createdAt).getTime() || 0));
    if (isSameType && isSameText && timeDiff < 10000) {
      return false;
    }
    return true;
  });

  const candidateTurns = sortedTranscript.filter(t => t.type.toUpperCase() === "USER").length;
  const aiTurns = sortedTranscript.filter(t => t.type.toUpperCase() === "ASSISTANT").length;

  const getScoreColor = (score: number) => {
    if (score >= 8) return "text-emerald-400 border-emerald-500/30 bg-emerald-950/40";
    if (score >= 5) return "text-amber-400 border-amber-500/30 bg-amber-950/40";
    return "text-rose-400 border-rose-500/30 bg-rose-950/40";
  };

  const getScoreLabel = (score: number) => {
    if (score >= 8) return "Strong Hire / Exceptional";
    if (score >= 6) return "Meets Bar / Recommended";
    if (score >= 4) return "Borderline / Needs Follow-up";
    return "Needs Improvement";
  };

  const handleCopyTranscript = async () => {
    const text = sortedTranscript
      .map((item) => {
        const role = item.type.toUpperCase() === "USER" ? "Candidate" : "Interviewer";
        return `[${new Date(item.createdAt).toLocaleTimeString()}] ${role}:\n${item.content}\n`;
      })
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Transcript copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy transcript to clipboard.");
    }
  };

  const formatRoleDisplay = (role?: "SDE" | "ML" | "DATA_ENGINEER") => {
    if (role === "ML") return "ML Engineer";
    if (role === "DATA_ENGINEER") return "Data Engineer";
    return "SDE";
  };

  const displayRoleTitle = result.targetRole?.trim() || formatRoleDisplay(result.role);
  const formattedDate = result.createdAt
    ? new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(result.createdAt))
    : null;

  const handleExportJSON = () => {
    const exportData = {
      interviewId,
      role: result.role,
      targetRole: displayRoleTitle,
      createdAt: result.createdAt,
      overallScore: result.score,
      verdict: getScoreLabel(result.score),
      feedback: result.feedback,
      whereYouExcelled: result.strengths || [],
      areasToImprove: result.improvements || [],
      transcript: sortedTranscript,
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `interview-${interviewId}-report.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleExportMarkdown = () => {
    let md = `# Technical Interview Evaluation Report\n\n`;
    md += `- **Interview ID:** \`${interviewId}\`\n`;
    md += `- **Role:** ${displayRoleTitle} (${formatRoleDisplay(result.role)})\n`;
    if (formattedDate) {
      md += `- **Date:** ${formattedDate}\n`;
    }
    md += `- **Overall Score:** ${result.score} / 10 (${getScoreLabel(result.score)})\n`;
    md += `- **Status:** ${result.status}\n\n`;
    md += `## 📋 Evaluator Summary\n\n${result.feedback}\n\n`;

    if (result.strengths && result.strengths.length > 0) {
      md += `## 🌟 Where You Were Exceptional\n\n`;
      result.strengths.forEach((s) => {
        md += `- ${s}\n`;
      });
      md += `\n`;
    }

    if (result.improvements && result.improvements.length > 0) {
      md += `## 🚀 Areas for Improvement\n\n`;
      result.improvements.forEach((i) => {
        md += `- ${i}\n`;
      });
      md += `\n`;
    }

    md += `## 💬 Conversation Transcript\n\n`;
    sortedTranscript.forEach((t) => {
      const speaker = t.type.toUpperCase() === "USER" ? "Candidate (Voice Input)" : "AI Interviewer (Gemini 2.5 Flash)";
      md += `### ${speaker} - *${new Date(t.createdAt).toLocaleTimeString()}*\n`;
      md += `${t.content}\n\n`;
    });

    const dataStr = "data:text/markdown;charset=utf-8," + encodeURIComponent(md);
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `interview-${interviewId}-transcript.md`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 md:p-6">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-5 sm:p-7 flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-800 pb-4 gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
              <h1 className="text-2xl font-bold text-slate-100">Interview Evaluation & Report</h1>
              {result.role && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-950 text-blue-300 border border-blue-800">
                  {formatRoleDisplay(result.role)}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">Session ID: <span className="font-mono text-slate-300">{interviewId}</span></p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1.5">
              <span className="text-slate-200 font-medium">{displayRoleTitle}</span>
              {formattedDate && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>{formattedDate}</span>
                </span>
              )}
              {result.durationMinutes && (
                <span>
                  {result.durationMinutes} min
                  {result.interviewerStyle
                    ? ` • ${result.interviewerStyle.toLowerCase()} style`
                    : ""}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              to="/ai-interview/history"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg transition-colors"
            >
              <History className="w-3.5 h-3.5" />
              <span>Interview History</span>
            </Link>
            <Link
              to="/ai-interview"
              className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors shadow-lg shadow-blue-500/20"
            >
              + Start New Interview
            </Link>
          </div>
        </div>

        {/* Error State */}
        {error ? (
          <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
            <AlertCircle className="w-10 h-10 text-rose-400" />
            <p className="text-slate-200 font-semibold text-base">{error}</p>
            <p className="text-xs text-slate-400 max-w-md">
              We could not load an evaluation report for this session ID.
            </p>
            <Link
              to="/ai-interview"
              className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
            >
              Start a New Interview
            </Link>
          </div>
        ) : loading && result.status !== "DONE" && !result.feedback ? (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-slate-200 font-semibold text-base">Generating Comprehensive Evaluation...</p>
            <p className="text-xs text-slate-400 max-w-md text-center">
              Analyzing spoken turns, technical reasoning, and problem-solving depth.
            </p>
          </div>
        ) : (
          <>
            {/* Score & Summary Banner */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={`flex flex-col items-center justify-center p-6 rounded-xl border ${getScoreColor(result.score)}`}>
                <span className="text-xs font-semibold uppercase tracking-wider opacity-80">Overall Score</span>
                <div className="flex items-baseline gap-1 mt-2">
                  <span className="text-5xl font-extrabold">{result.score}</span>
                  <span className="text-sm font-medium opacity-60">/ 10</span>
                </div>
                <span className="text-xs font-medium mt-2 px-2.5 py-0.5 rounded-full bg-slate-900/60 border border-slate-700/50">
                  {getScoreLabel(result.score)}
                </span>
              </div>

              <div className="md:col-span-2 bg-slate-950/60 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">AI Evaluator Feedback</span>
                    <span className="text-[11px] text-blue-400 bg-blue-950/50 px-2 py-0.5 rounded border border-blue-900/50">Gemini 2.5 Flash</span>
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {result.feedback || "Detailed feedback is being computed."}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-800/80 text-xs text-slate-400">
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-slate-500">Spoken Turns</span>
                    <span className="text-slate-200 font-medium">{candidateTurns} Candidate / {aiTurns} AI</span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-slate-500">Transcript Count</span>
                    <span className="text-slate-200 font-medium">{sortedTranscript.length} Dialogue Logs</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Strengths & Improvements Breakdown Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Where You Were Exceptional */}
              <div className="bg-slate-950/70 border border-emerald-900/40 rounded-xl p-5 flex flex-col gap-3 shadow-md shadow-emerald-950/20">
                <div className="flex items-center gap-2 border-b border-emerald-900/30 pb-2.5">
                  <div className="p-1.5 rounded-lg bg-emerald-950 text-emerald-400 border border-emerald-800/60">
                    <Award className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-emerald-300">Where You Were Exceptional</h2>
                    <p className="text-[11px] text-slate-400">Key technical highlights & core competencies</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 mt-1">
                  {result.strengths && result.strengths.length > 0 ? (
                    result.strengths.map((point, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-200">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{point}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 italic">No specific strengths recorded.</p>
                  )}
                </div>
              </div>

              {/* Areas for Improvement */}
              <div className="bg-slate-950/70 border border-amber-900/40 rounded-xl p-5 flex flex-col gap-3 shadow-md shadow-amber-950/20">
                <div className="flex items-center gap-2 border-b border-amber-900/30 pb-2.5">
                  <div className="p-1.5 rounded-lg bg-amber-950 text-amber-400 border border-amber-800/60">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-amber-300">Areas for Improvement</h2>
                    <p className="text-[11px] text-slate-400">Actionable growth suggestions for next rounds</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 mt-1">
                  {result.improvements && result.improvements.length > 0 ? (
                    result.improvements.map((point, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-200">
                        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{point}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 italic">No specific improvement areas recorded.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Conversation Transcript Section */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                  Conversation Transcript ({sortedTranscript.length} entries)
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyTranscript}
                    className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 transition-colors flex items-center gap-1.5"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copied ? "Copied!" : "Copy Text"}</span>
                  </button>
                  <button
                    onClick={handleExportMarkdown}
                    className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 transition-colors flex items-center gap-1.5"
                  >
                    <FileText className="w-3 h-3" />
                    <span>Export .MD</span>
                  </button>
                  <button
                    onClick={handleExportJSON}
                    className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 transition-colors flex items-center gap-1.5"
                  >
                    <Download className="w-3 h-3" />
                    <span>Export .JSON</span>
                  </button>
                </div>
              </div>

              <div className="max-h-[380px] overflow-y-auto bg-slate-950/80 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
                {sortedTranscript.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-6">No transcript entries recorded.</p>
                ) : (
                  sortedTranscript.map((item, idx) => {
                    const isCandidate = item.type.toUpperCase() === "USER";
                    return (
                      <div
                        key={idx}
                        className={`flex flex-col rounded-xl px-4 py-3 text-sm max-w-[85%] ${
                          isCandidate
                            ? "self-end bg-blue-600 text-white shadow-md shadow-blue-950/50"
                            : "self-start bg-slate-800 border border-slate-700 text-slate-200 shadow-md shadow-slate-950/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4 mb-1 text-[11px] opacity-75">
                          <span className="font-semibold">{isCandidate ? "Candidate (Voice Input)" : "AI Technical Interviewer"}</span>
                          <span>{new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                        </div>
                        <p className="leading-snug whitespace-pre-wrap">{item.content}</p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}