import React, { useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { useUser } from "@clerk/react";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Mic, Sparkles } from "lucide-react";
import { Button } from "./ui/button";
import { MicCheckCard } from "./interview/MicCheckCard";
import { SpeakerCheckCard } from "./interview/SpeakerCheckCard";
import { InterviewSettingsCard } from "./interview/InterviewSettingsCard";
import { useAudioPrecheck } from "@/lib/useAudioPrecheck";
import {
  clearInterviewDraftFromSession,
  createInterviewFromProfile,
  readInterviewDraftFromSession,
  type InterviewDuration,
  type InterviewerStyle,
} from "@/lib/interviewApi";
import { saveProfile } from "@/lib/profileApi";
import { extractApiErrorMessage } from "@/lib/api";
import type { ProfileRole, UserProfile } from "@/types/profile";

const SLUG_TO_ROLE: Record<string, ProfileRole> = {
  sde: "SDE",
  ml: "ML",
  "data-engineer": "DATA_ENGINEER",
};

const DEFAULT_TARGET_ROLE_LABEL: Record<ProfileRole, string> = {
  SDE: "Software Development Engineer (SDE)",
  ML: "Machine Learning Engineer",
  DATA_ENGINEER: "Data Engineer",
};

interface LocationDraftState {
  draftProfile?: UserProfile;
  saveBackToProfile?: boolean;
}

export function InterviewPreCheck() {
  const { role: roleSlug } = useParams<{ role: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useUser();

  const resolvedRole = roleSlug ? SLUG_TO_ROLE[roleSlug.toLowerCase()] : undefined;

  const routeState = (location.state as LocationDraftState | null) ?? null;

  const draftProfile = useMemo(() => {
    if (!resolvedRole) return null;
    return routeState?.draftProfile ?? readInterviewDraftFromSession(resolvedRole);
  }, [resolvedRole, routeState?.draftProfile]);

  const [targetRole, setTargetRole] = useState<string>(() =>
    resolvedRole ? DEFAULT_TARGET_ROLE_LABEL[resolvedRole] : ""
  );
  const [durationMinutes, setDurationMinutes] = useState<InterviewDuration>(30);
  const [interviewerStyle, setInterviewerStyle] = useState<InterviewerStyle>("REALISTIC");
  const [starting, setStarting] = useState(false);

  const {
    micStatus,
    micError,
    micLevel,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    requestMicrophone,
    stopMicrophone,
    speakerTesting,
    speakerChecked,
    playTestSound,
  } = useAudioPrecheck();

  if (!resolvedRole || !roleSlug) {
    return <Navigate to="/ai-interview" replace />;
  }

  if (!draftProfile) {
    return <Navigate to={`/ai-interview/${roleSlug}`} replace />;
  }

  const activeDraft = draftProfile;
  const resumeSourceText = activeDraft.resumeFileName
    ? activeDraft.resumeFileName
    : `your ${DEFAULT_TARGET_ROLE_LABEL[resolvedRole]} profile`;

  async function handleStartCall(e: React.FormEvent) {
    e.preventDefault();
    if (!resolvedRole) return;

    setStarting(true);
    // Release preview mic stream before entering the live interview call room
    stopMicrophone();

    try {
      const payload: UserProfile = {
        ...activeDraft,
        userId: user?.id || activeDraft.userId,
        role: resolvedRole,
        fullName: activeDraft.fullName.trim() || user?.fullName?.trim() || "Candidate",
      };

      if (routeState?.saveBackToProfile && payload.userId) {
        await saveProfile(payload).catch(() => {});
      }

      const { interviewId } = await createInterviewFromProfile(payload, {
        targetRole: targetRole.trim() || DEFAULT_TARGET_ROLE_LABEL[resolvedRole],
        durationMinutes,
        interviewerStyle,
      });

      clearInterviewDraftFromSession(resolvedRole);
      toast.success("Audio check complete. Starting your live interview...");
      navigate(`/interview/${interviewId}`);
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err, "Failed to start interview session."));
    } finally {
      setStarting(false);
    }
  }

  const isMicReady = micStatus === "granted";

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full py-8 px-4 sm:px-6 bg-gradient-to-b from-background via-background/95 to-muted/20">
      <form onSubmit={handleStartCall} className="mx-auto max-w-2xl space-y-5 pb-10">
        {/* Back Link */}
        <div className="flex items-center justify-between">
          <Link
            to={`/ai-interview/${roleSlug}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Profile Preview</span>
          </Link>
        </div>

        {/* Page Heading */}
        <div className="space-y-2 pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Pre-Interview Check</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Quick check before we start
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Your AI interviewer will speak with you out loud and ask questions based on{" "}
            <span className="font-medium text-foreground">{resumeSourceText}</span>. Make sure it
            can hear you.
          </p>
        </div>

        {/* Microphone Check (Required) */}
        <MicCheckCard
          micStatus={micStatus}
          micError={micError}
          micLevel={micLevel}
          devices={devices}
          selectedDeviceId={selectedDeviceId}
          onSelectDevice={setSelectedDeviceId}
          onRequestMic={(deviceId) => void requestMicrophone(deviceId)}
        />

        {/* Speakers or Headphones Check */}
        <SpeakerCheckCard
          speakerTesting={speakerTesting}
          speakerChecked={speakerChecked}
          onPlayTestSound={() => void playTestSound()}
        />

        {/* Interview Settings */}
        <InterviewSettingsCard
          targetRole={targetRole}
          durationMinutes={durationMinutes}
          interviewerStyle={interviewerStyle}
          onChangeTargetRole={setTargetRole}
          onChangeDuration={setDurationMinutes}
          onChangeStyle={setInterviewerStyle}
        />

        {/* Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <p className="text-xs text-muted-foreground">
            {isMicReady
              ? "Microphone is ready. Click Start Interview whenever you are set."
              : "Tip: Allow microphone access above for voice mode, or use in-call text chat."}
          </p>

          <Button type="submit" size="lg" disabled={starting} className="gap-2 shrink-0">
            {starting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Joining Interview...</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>Start Interview</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
