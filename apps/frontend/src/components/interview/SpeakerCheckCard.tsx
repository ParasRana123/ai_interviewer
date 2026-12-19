import { CheckCircle2, Loader2, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SpeakerCheckCardProps {
  speakerTesting: boolean;
  speakerChecked: boolean;
  onPlayTestSound: () => void;
}

export function SpeakerCheckCard({
  speakerTesting,
  speakerChecked,
  onPlayTestSound,
}: SpeakerCheckCardProps) {
  return (
    <div
      className={`bg-card border rounded-2xl p-5 shadow-sm transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
        speakerChecked ? "border-emerald-500/40" : "border-border"
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
            speakerChecked
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
              : "bg-muted text-muted-foreground border-border"
          }`}
        >
          <Volume2 className="w-5 h-5" />
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-semibold text-foreground">
              Speakers or headphones
            </h2>
            {speakerChecked && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <CheckCircle2 className="w-3 h-3" />
                <span>Tested</span>
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Play a quick sound to verify your audio output and volume level.
          </p>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={speakerTesting}
        onClick={onPlayTestSound}
        className="shrink-0 gap-2"
      >
        {speakerTesting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Playing...</span>
          </>
        ) : (
          <>
            <Volume2 className="w-4 h-4" />
            <span>Play test sound</span>
          </>
        )}
      </Button>
    </div>
  );
}
