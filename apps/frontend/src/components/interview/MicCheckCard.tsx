import { AlertCircle, CheckCircle2, Loader2, Mic, MicOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AudioDeviceOption, MicPermissionStatus } from "@/lib/useAudioPrecheck";

interface MicCheckCardProps {
  micStatus: MicPermissionStatus;
  micError: string | null;
  micLevel: number;
  devices: AudioDeviceOption[];
  selectedDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
  onRequestMic: (deviceId?: string) => void;
}

export function MicCheckCard({
  micStatus,
  micError,
  micLevel,
  devices,
  selectedDeviceId,
  onSelectDevice,
  onRequestMic,
}: MicCheckCardProps) {
  const isGranted = micStatus === "granted";
  const isRequesting = micStatus === "requesting";
  const isDenied = micStatus === "denied" || micStatus === "unsupported";

  return (
    <div
      className={`bg-card border rounded-2xl p-5 shadow-sm transition-colors space-y-4 ${
        isGranted
          ? "border-emerald-500/40"
          : isDenied
          ? "border-amber-500/40"
          : "border-border"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              isGranted
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                : isDenied
                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                : "bg-primary/10 text-primary border-primary/20"
            }`}
          >
            {isDenied ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-semibold text-foreground">Microphone</h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide border ${
                  isGranted
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                    : "bg-primary/10 text-primary border-primary/20"
                }`}
              >
                {isGranted ? "Ready" : "Required"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {isGranted
                ? "Speak a few words to verify your microphone input level below."
                : "Your AI interviewer needs to hear your spoken answers. Your browser will ask for permission."}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant={isGranted ? "outline" : "default"}
          size="sm"
          disabled={isRequesting}
          onClick={() => onRequestMic()}
          className="shrink-0 gap-2"
        >
          {isRequesting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Checking...</span>
            </>
          ) : isGranted ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <span>Re-test Microphone</span>
            </>
          ) : (
            <span>Allow Microphone</span>
          )}
        </Button>
      </div>

      {/* Live Audio Input Level Meter & Device Selector */}
      {isGranted && (
        <div className="pt-3 border-t border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1">
            <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              Input level
            </span>
            <div
              className="flex-1 h-2 rounded-full bg-muted overflow-hidden"
              role="progressbar"
              aria-valuenow={micLevel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Microphone input level"
            >
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-75"
                style={{ width: `${Math.max(4, micLevel)}%` }}
              />
            </div>
          </div>

          {devices.length > 1 && (
            <select
              aria-label="Select microphone input device"
              value={selectedDeviceId}
              onChange={(e) => {
                onSelectDevice(e.target.value);
                onRequestMic(e.target.value);
              }}
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring max-w-xs"
            >
              {devices.map((dev) => (
                <option key={dev.deviceId} value={dev.deviceId}>
                  {dev.label}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Denied / Fallback Guidance */}
      {micError && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{micError}</span>
        </div>
      )}
    </div>
  );
}
