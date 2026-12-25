import { useNavigate } from "react-router";
import { useUser } from "@clerk/react";
import { toast } from "sonner";
import {
  ArrowRight,
  Flame,
  Mic,
  Sparkles,
  UserCircle2,
  Wand2,
  type LucideIcon,
} from "lucide-react";

type HomeOption = {
  id: "roast" | "improve" | "interview";
  title: string;
  description: string;
  icon: LucideIcon;
  accent: string;
  iconBg: string;
  cta: string;
  path?: string;
  badge?: string;
};

const OPTIONS: HomeOption[] = [
  {
    id: "roast",
    title: "Roast My Resume",
    description:
      "Brutal, sarcastic, zero-mercy comedic destruction of your weak bullets, buzzwords, and suspicious projects.",
    icon: Flame,
    accent: "hover:border-orange-500/50 hover:shadow-orange-500/10",
    iconBg: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    cta: "Roast my resume",
    path: "/roast",
  },
  {
    id: "improve",
    title: "Improve My Resume",
    description:
      "Receive actionable, line-by-line suggestions to sharpen impact, keywords and formatting for ATS.",
    icon: Wand2,
    accent: "hover:border-emerald-500/50 hover:shadow-emerald-500/10",
    iconBg: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    cta: "Improve it",
    badge: "Coming soon",
  },
  {
    id: "interview",
    title: "AI Interview",
    description:
      "Choose SDE, ML, or Data Engineer tracks and practice a live voice interview from your saved profile or resume.",
    icon: Mic,
    accent: "hover:border-blue-500/50 hover:shadow-blue-500/10",
    iconBg: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    cta: "Start interview",
    path: "/ai-interview",
  },
];

export function Home() {
  const navigate = useNavigate();
  const { user } = useUser();
  const firstName = user?.firstName?.trim();

  function handleSelect(option: HomeOption) {
    if (option.path) {
      navigate(option.path);
      return;
    }
    toast.info(`${option.title} is coming soon. Stay tuned!`);
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex flex-col justify-center items-center p-4 sm:p-8 bg-gradient-to-b from-background via-background/95 to-muted/20">
      <div className="w-full max-w-5xl space-y-10">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Career Toolkit</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-foreground">
            {firstName ? `Welcome back, ${firstName} 👋` : "Welcome back 👋"}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto">
            What would you like to work on today? Pick a tool below to level up
            your resume or practice for your next interview.
          </p>
        </div>

        {/* Option Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {OPTIONS.map((option) => {
            const Icon = option.icon;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => handleSelect(option)}
                className={`group relative text-left bg-card border rounded-2xl p-6 shadow-md transition-all duration-200 hover:-translate-y-1 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring flex flex-col gap-5 ${option.accent}`}
              >
                {option.badge && (
                  <span className="absolute top-4 right-4 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide bg-muted text-muted-foreground border">
                    {option.badge}
                  </span>
                )}

                <div
                  className={`w-12 h-12 rounded-xl border flex items-center justify-center transition-transform duration-200 group-hover:scale-110 ${option.iconBg}`}
                >
                  <Icon className="w-6 h-6" />
                </div>

                <div className="space-y-2 flex-1">
                  <h2 className="text-lg font-semibold text-foreground">
                    {option.title}
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {option.description}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <span>{option.cta}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Profile Quick Access */}
        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="group w-full text-left bg-card border rounded-2xl p-5 shadow-sm transition-all duration-200 hover:border-primary/40 hover:shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl border bg-primary/10 text-primary border-primary/20 flex items-center justify-center shrink-0">
              <UserCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Your Candidate Profile
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Upload your resume once to auto-extract education, work experience, projects, and skills.
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-primary shrink-0">
            <span>Manage profile</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </div>
        </button>

        <p className="text-center text-xs text-muted-foreground">
          Your resume is processed securely and only used to personalise your
          experience.
        </p>
      </div>
    </div>
  );
}
