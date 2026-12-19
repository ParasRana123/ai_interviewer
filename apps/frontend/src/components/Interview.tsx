import { useParams, useNavigate, Link } from "react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import { toast } from "sonner";
import { extractApiErrorMessage, requestWithApiFallback } from "@/lib/api";
import { useSpeechRecognition } from "@/lib/useSpeechRecognition";
import { useSpeechSynthesis } from "@/lib/useSpeechSynthesis";
import { AiCallTile } from "@/components/AiCallTile";
import { UserCallTile } from "@/components/UserCallTile";
import { LiveCaptionsStrip } from "@/components/LiveCaptionsStrip";
import { CallControlsBar } from "@/components/CallControlsBar";
import { InCallChatDrawer } from "@/components/InCallChatDrawer";
import { Sparkles, Volume2, AlertTriangle, RotateCcw } from "lucide-react";

interface ChatMessage {
  id: string;
  sender: "candidate" | "interviewer";
  text: string;
  timestamp: string;
  intent?: string;
}

export function Interview() {
  const { interviewId } = useParams<{ interviewId: string }>();
  const navigate = useNavigate();
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null);

  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [candidateInfo, setCandidateInfo] = useState<{
    name: string;
    role?: "SDE" | "ML" | "DATA_ENGINEER";
    targetRole?: string;
    durationMinutes?: number;
    interviewerStyle?: "FRIENDLY" | "REALISTIC" | "TOUGH";
    skills: string[];
    education?: any;
    projects?: any;
    codingProfiles?: any;
  } | null>(null);

  const [manualText, setManualText] = useState("");
  const [isMuted, setIsMuted] = useState(false);
  const [isAiVoiceMuted, setIsAiVoiceMuted] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isChatDrawerOpen, setIsChatDrawerOpen] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  // Keep latest mute status in ref for stable turn-taking callbacks
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;

  const isAiVoiceMutedRef = useRef(isAiVoiceMuted);
  isAiVoiceMutedRef.current = isAiVoiceMuted;

  const hasInitializedRef = useRef(false);

  // Synchronous submission lock and candidate transcript deduplication ref
  const isSubmittingRef = useRef(false);
  const lastSubmittedAnswerRef = useRef<{ text: string; time: number }>({ text: "", time: 0 });

  // Speech Synthesis Hook for AI Voice responses
  const {
    isSupported: isTtsSupported,
    isSpeaking: isAiSpeaking,
    isAutoplayBlocked,
    speak,
    cancel: cancelSpeech,
    unlockAudio,
  } = useSpeechSynthesis({
    rate: 1.05,
    pitch: 1.0,
  });

  // Function to send user answer to backend and receive Gemini response
  const sendCandidateAnswer = useCallback(
    async (text: string) => {
      const cleanText = text.trim();
      if (!cleanText || !interviewId) return;

      const now = Date.now();
      // Deduplicate rapid repeat submissions (< 3500ms) or simultaneous concurrent calls
      if (
        isSubmittingRef.current ||
        (cleanText.toLowerCase() === lastSubmittedAnswerRef.current.text.toLowerCase() &&
          now - lastSubmittedAnswerRef.current.time < 3500)
      ) {
        console.warn("Deduplicating duplicate candidate answer submission:", cleanText);
        return;
      }

      isSubmittingRef.current = true;
      lastSubmittedAnswerRef.current = { text: cleanText, time: now };

      // Immediately pause speech recognition so it doesn't process audio echo while waiting for response
      stopListeningRef.current?.();

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        sender: "candidate",
        text: cleanText,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsAiThinking(true);

      try {
        const responseData = await requestWithApiFallback<{
          reply?: string;
          id?: string;
          intent?: string;
        }>("post", `/interview/respond/${interviewId}`, { message: cleanText }, { timeout: 45000 });

        const reply = responseData?.reply;
        if (reply) {
          const aiMsg: ChatMessage = {
            id: responseData?.id || `ai-${Date.now()}`,
            sender: "interviewer",
            text: reply,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
            intent: responseData?.intent,
          };
          setMessages((prev) => [...prev, aiMsg]);

          // Speak AI response out loud if not muted, then resume mic listening
          if (!isAiVoiceMutedRef.current) {
            speak(reply, () => {
              if (!isMutedRef.current) {
                startListeningRef.current?.();
              }
            });
          } else {
            if (!isMutedRef.current) {
              startListeningRef.current?.();
            }
          }
        }
      } catch (err: any) {
        console.error("Failed to generate AI interview response:", err);
        toast.error(extractApiErrorMessage(err, "Failed to get AI response. Please try again."));
        if (!isMutedRef.current) {
          startListeningRef.current?.();
        }
      } finally {
        setIsAiThinking(false);
        isSubmittingRef.current = false;
      }
    },
    [interviewId, speak]
  );

  // Web Speech API Hook for microphone speech transcription
  const {
    isSupported: isSttSupported,
    isListening,
    liveTranscript,
    error: speechError,
    startListening,
    stopListening,
    commitTranscript,
    resetTranscript,
  } = useSpeechRecognition({
    continuous: true,
    interimResults: true,
    lang: "en-US",
    silenceTimeoutMs: 1800,
    onFinalTranscript: sendCandidateAnswer,
  });

  const startListeningRef = useRef(startListening);
  startListeningRef.current = startListening;

  const stopListeningRef = useRef(stopListening);
  stopListeningRef.current = stopListening;

  // Turn-taking coordination: Pause STT when AI is speaking to prevent speaker echo feedback
  useEffect(() => {
    if (isAiSpeaking) {
      stopListening();
    }
  }, [isAiSpeaking, stopListening]);

  // Global user gesture listener to automatically unlock audio if browser autoplay was blocked
  useEffect(() => {
    const handleGesture = () => {
      unlockAudio();
    };

    window.addEventListener("click", handleGesture);
    window.addEventListener("touchstart", handleGesture);
    window.addEventListener("keydown", handleGesture);

    return () => {
      window.removeEventListener("click", handleGesture);
      window.removeEventListener("touchstart", handleGesture);
      window.removeEventListener("keydown", handleGesture);
    };
  }, [unlockAudio]);

  // Initialize Microphone Media Stream and Start Session
  useEffect(() => {
    let isMounted = true;

    if (!interviewId || hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    async function initSession() {
      try {
        setConnectionStatus("connecting");
        setSessionError(null);

        // 1. Acquire microphone stream for live User audio wave visualizer
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          if (isMounted) {
            mediaStreamRef.current = stream;
            setAudioStream(stream);
          } else {
            stream.getTracks().forEach((t) => t.stop());
          }
        } catch (micErr) {
          console.warn("Microphone access notice:", micErr);
        }

        // 2. Fetch detailed interview profile
        if (interviewId) {
          try {
            const detailsData = await requestWithApiFallback<{ interview?: any }>(
              "get",
              `/interview/details/${interviewId}`,
              undefined,
              { timeout: 30000 }
            );
            if (isMounted && detailsData?.interview) {
              setCandidateInfo(detailsData.interview);
            }
          } catch (detailsErr) {
            console.warn("Details fetch notice:", detailsErr);
          }

          // 3. Start Gemini interview session on backend
          const startData = await requestWithApiFallback<{
            success?: boolean;
            message?: string;
            id?: string;
            candidateName?: string;
            role?: "SDE" | "ML" | "DATA_ENGINEER";
            targetRole?: string;
            durationMinutes?: number;
            interviewerStyle?: "FRIENDLY" | "REALISTIC" | "TOUGH";
            skills?: string[];
          }>("post", `/interview/start/${interviewId}`, {}, { timeout: 45000 });

          if (isMounted && startData?.success) {
            const initialGreeting = startData.message || "";
            setCandidateInfo((prev) => ({
              name: startData.candidateName || prev?.name || "Candidate",
              role: startData.role || prev?.role,
              targetRole: startData.targetRole || prev?.targetRole,
              durationMinutes: startData.durationMinutes || prev?.durationMinutes,
              interviewerStyle: startData.interviewerStyle || prev?.interviewerStyle,
              skills: startData.skills || prev?.skills || [],
              ...prev,
            }));

            const initialMsg: ChatMessage = {
              id: startData.id || "initial-ai-msg",
              sender: "interviewer",
              text: initialGreeting,
              timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            };
            setMessages([initialMsg]);
            setConnectionStatus("connected");
            setIsInitialized(true);

            // Speak initial opening greeting out loud, then start microphone listening once speech finishes
            setTimeout(() => {
              if (!isAiVoiceMutedRef.current) {
                speak(initialGreeting, () => {
                  if (!isMutedRef.current) {
                    startListeningRef.current?.();
                  }
                });
              } else {
                if (!isMutedRef.current) {
                  startListeningRef.current?.();
                }
              }
            }, 300);
          }
        }
      } catch (err: any) {
        console.error("Interview session initialization error:", err);
        if (isMounted) {
          setConnectionStatus("disconnected");
          setSessionError(
            extractApiErrorMessage(err, "Failed to initialize interview session. Please retry.")
          );
          setIsInitialized(true);
        }
      }
    }

    initSession();

    return () => {
      isMounted = false;
      stopListeningRef.current?.();
      cancelSpeech();
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
    };
  }, [interviewId, speak, cancelSpeech, retryToken]);

  // Toggle candidate microphone
  const toggleMuteMic = () => {
    if (mediaStreamRef.current) {
      const audioTrack = mediaStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = isMuted;
      }
    }
    if (!isMuted) {
      stopListening();
    } else {
      startListening();
    }
    setIsMuted(!isMuted);
  };

  // Toggle AI speaker voice
  const toggleAiVoice = () => {
    if (!isAiVoiceMuted) {
      cancelSpeech();
    }
    setIsAiVoiceMuted(!isAiVoiceMuted);
  };

  // Replay last AI statement out loud
  const handleReplayQuestion = () => {
    const lastAiMsg = [...messages].reverse().find((m) => m.sender === "interviewer");
    if (lastAiMsg && lastAiMsg.text) {
      unlockAudio();
      speak(lastAiMsg.text, () => {
        if (!isMutedRef.current) {
          startListeningRef.current?.();
        }
      });
    }
  };

  // Manual text submission fallback in drawer
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim() || isAiThinking) return;

    const textToSend = manualText.trim();
    setManualText("");
    resetTranscript();
    await sendCandidateAnswer(textToSend);
  };

  // End the live call and navigate to detailed report / evaluation dashboard
  const endInterview = () => {
    stopListening();
    cancelSpeech();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    navigate(`/result/${interviewId}`);
  };

  const lastAiMessage = [...messages].reverse().find((m) => m.sender === "interviewer")?.text || "";
  const candidateTurnsCount = messages.filter((m) => m.sender === "candidate").length;

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col items-center justify-between p-3 sm:p-5 md:p-6 select-none overflow-x-hidden">
      {/* Top Header Bar */}
      <header className="w-full max-w-6xl flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/80 backdrop-blur-md border border-slate-800/80 rounded-2xl px-4 py-3 shadow-lg">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-950">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-bold text-slate-100">
                  {candidateInfo?.targetRole
                    ? `Live Interview: ${candidateInfo.targetRole}`
                    : candidateInfo?.role === "ML"
                    ? "Live ML Technical Interview"
                    : candidateInfo?.role === "DATA_ENGINEER"
                    ? "Live Data Engineer Interview"
                    : "Live SDE Technical Interview"}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-950 text-blue-300 border border-blue-800">
                  Gemini 2.5 Flash
                </span>
                {candidateInfo?.interviewerStyle && (
                  <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700 capitalize">
                    {candidateInfo.interviewerStyle.toLowerCase()} style
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                {candidateInfo?.name ? `Candidate: ${candidateInfo.name}` : "Real-Time AI Voice Assessment"}
              </p>
            </div>
          </div>

          {/* Status Indicators */}
          <div className="flex items-center gap-2 sm:gap-3">
            {candidateInfo?.skills && candidateInfo.skills.length > 0 && (
              <div className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs">
                <span className="text-[11px] text-slate-400 font-medium">Domain:</span>
                <span className="text-[11px] text-blue-300 font-semibold">{candidateInfo.skills.slice(0, 3).join(", ")}</span>
              </div>
            )}

            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold border ${
                connectionStatus === "connected"
                  ? "bg-emerald-950/80 text-emerald-400 border-emerald-800/80 shadow-sm shadow-emerald-950"
                  : "bg-amber-950/80 text-amber-400 border-amber-800/80 animate-pulse"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  connectionStatus === "connected" ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              <span>
                {connectionStatus === "connected"
                  ? "HD Voice Connected"
                  : connectionStatus === "disconnected"
                  ? "Connection Issue"
                  : "Connecting Call..."}
              </span>
            </div>
          </div>
        </div>

        {/* Session connection error banner */}
        {sessionError && (
          <div
            role="alert"
            className="w-full flex flex-wrap items-center justify-between gap-3 bg-rose-950/80 border border-rose-700/60 rounded-2xl px-4 py-3 text-xs text-rose-200 shadow-lg"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{sessionError}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  hasInitializedRef.current = false;
                  setRetryToken((t) => t + 1);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
              <Link
                to="/ai-interview"
                className="px-3 py-1 rounded-xl border border-rose-700 hover:bg-rose-900/60 text-rose-100 font-medium transition-colors"
              >
                Back to Setup
              </Link>
            </div>
          </div>
        )}

        {/* Unsupported STT / Speech Notice */}
        {(!isSttSupported || speechError) && (
          <div className="w-full flex items-center justify-between gap-3 bg-amber-950/60 border border-amber-700/50 rounded-2xl px-4 py-2 text-xs text-amber-200">
            <span>
              {speechError ||
                "Browser speech recognition is unavailable here. You can open the Text Chat drawer to type your answers."}
            </span>
            <button
              type="button"
              onClick={() => setIsChatDrawerOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold whitespace-nowrap"
            >
              Open Chat
            </button>
          </div>
        )}

        {/* Autoplay blocked banner notification */}
        {isAutoplayBlocked && (
          <div className="w-full flex items-center justify-between gap-3 bg-gradient-to-r from-blue-950 via-indigo-950 to-blue-900 border border-blue-600/60 rounded-2xl px-4 py-2.5 shadow-xl animate-in fade-in">
            <div className="flex items-center gap-2 text-xs text-blue-200">
              <Volume2 className="w-4 h-4 text-cyan-400 animate-pulse" />
              <span>Browser audio autoplay is waiting for interaction. Tap anywhere or click Enable Audio to hear the AI Interviewer.</span>
            </div>
            <button
              onClick={() => {
                unlockAudio();
                handleReplayQuestion();
              }}
              className="px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md transition-colors whitespace-nowrap"
            >
              Enable Audio 🔊
            </button>
          </div>
        )}
      </header>

      {/* Main Calling Stage: 2-Tile Video/Voice Call Grid */}
      <main className="w-full max-w-6xl flex-1 flex flex-col justify-center my-4 gap-4">
        {/* Avatars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Tile 1: AI Senior Technical Interviewer */}
          <AiCallTile
            isSpeaking={isAiSpeaking}
            isThinking={isAiThinking}
            isVoiceMuted={isAiVoiceMuted}
            onToggleVoiceMute={toggleAiVoice}
            onReplaySpeech={handleReplayQuestion}
            lastAiMessage={lastAiMessage}
          />

          {/* Tile 2: Candidate (User) */}
          <UserCallTile
            candidateName={candidateInfo?.name || "Candidate"}
            isMuted={isMuted}
            isListening={isListening}
            audioStream={audioStream}
            onToggleMute={toggleMuteMic}
            turnsCount={candidateTurnsCount}
            liveTranscript={liveTranscript}
          />
        </div>

        {/* Real-time Subtitles / Live Captions Strip */}
        <LiveCaptionsStrip
          isAiSpeaking={isAiSpeaking}
          isAiThinking={isAiThinking}
          isCandidateSpeaking={Boolean(liveTranscript && liveTranscript.trim().length > 0)}
          currentAiText={lastAiMessage}
          liveCandidateTranscript={liveTranscript}
          candidateName={candidateInfo?.name || "You"}
        />
      </main>

      {/* Bottom Floating Call Controls Toolbar */}
      <footer className="w-full max-w-6xl">
        <CallControlsBar
          isMuted={isMuted}
          isAiVoiceMuted={isAiVoiceMuted}
          onToggleMute={toggleMuteMic}
          onToggleAiVoice={toggleAiVoice}
          onReplayQuestion={handleReplayQuestion}
          onEndCall={endInterview}
          onToggleChatDrawer={() => setIsChatDrawerOpen(!isChatDrawerOpen)}
          isChatDrawerOpen={isChatDrawerOpen}
          liveTranscript={liveTranscript}
          onManualCommitTranscript={commitTranscript}
          isAiThinking={isAiThinking}
          durationMinutes={candidateInfo?.durationMinutes}
        />
      </footer>

      {/* Fallback In-Call Text Chat Drawer */}
      <InCallChatDrawer
        isOpen={isChatDrawerOpen}
        onClose={() => setIsChatDrawerOpen(false)}
        messages={messages}
        manualText={manualText}
        setManualText={setManualText}
        onSendMessage={handleManualSubmit}
        isAiThinking={isAiThinking}
      />
    </div>
  );
}