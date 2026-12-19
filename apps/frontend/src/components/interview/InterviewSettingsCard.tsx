import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { InterviewDuration, InterviewerStyle } from "@/lib/interviewApi";

interface InterviewSettingsCardProps {
  targetRole: string;
  durationMinutes: InterviewDuration;
  interviewerStyle: InterviewerStyle;
  onChangeTargetRole: (value: string) => void;
  onChangeDuration: (duration: InterviewDuration) => void;
  onChangeStyle: (style: InterviewerStyle) => void;
}

const DURATION_OPTIONS: InterviewDuration[] = [15, 30, 45];

const STYLE_OPTIONS: Array<{
  id: InterviewerStyle;
  label: string;
  hint: string;
}> = [
  {
    id: "FRIENDLY",
    label: "Friendly",
    hint: "Warm, collaborative tone with supportive follow-up nudges.",
  },
  {
    id: "REALISTIC",
    label: "Realistic",
    hint: "Balanced senior engineer probing architecture and real trade-offs.",
  },
  {
    id: "TOUGH",
    label: "Tough",
    hint: "High-bar principal engineer pressing for scale metrics and failure modes.",
  },
];

export function InterviewSettingsCard({
  targetRole,
  durationMinutes,
  interviewerStyle,
  onChangeTargetRole,
  onChangeDuration,
  onChangeStyle,
}: InterviewSettingsCardProps) {
  const activeStyleMeta = STYLE_OPTIONS.find((s) => s.id === interviewerStyle);

  return (
    <div className="bg-card border rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Interview Settings
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="target-role-input">Role you&apos;re interviewing for</Label>
        <Input
          id="target-role-input"
          value={targetRole}
          onChange={(e) => onChangeTargetRole(e.target.value)}
          placeholder="e.g. Senior Backend Software Engineer"
          maxLength={120}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Length */}
        <div className="space-y-2">
          <Label>Length</Label>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Interview length">
            {DURATION_OPTIONS.map((mins) => {
              const active = durationMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChangeDuration(mins)}
                  className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-medium border transition-all ${
                    active
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-muted/50 text-muted-foreground border-transparent hover:text-foreground hover:bg-muted"
                  }`}
                >
                  {mins} min
                </button>
              );
            })}
          </div>
        </div>

        {/* Interviewer Style */}
        <div className="space-y-2">
          <Label>Interviewer style</Label>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Interviewer style">
            {STYLE_OPTIONS.map((style) => {
              const active = interviewerStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChangeStyle(style.id)}
                  className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-medium border transition-all ${
                    active
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-muted/50 text-muted-foreground border-transparent hover:text-foreground hover:bg-muted"
                  }`}
                >
                  {style.label}
                </button>
              );
            })}
          </div>
          {activeStyleMeta && (
            <p className="text-xs text-muted-foreground">{activeStyleMeta.hint}</p>
          )}
        </div>
      </div>
    </div>
  );
}
