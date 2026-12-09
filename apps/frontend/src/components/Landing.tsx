import { Link } from "react-router";
import { ArrowRight, Flame, Mic, Sparkles, Wand2 } from "lucide-react";
import { Button } from "./ui/button";

const FEATURES = [
  { icon: Flame, label: "Roast My Resume", tone: "text-orange-500" },
  { icon: Wand2, label: "Improve My Resume", tone: "text-emerald-500" },
  { icon: Mic, label: "AI Voice Interview", tone: "text-blue-500" },
];

/** Shown at "/" to signed-out visitors. */
export function Landing() {
  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex flex-col justify-center items-center p-4 sm:p-8">
      <div className="w-full max-w-2xl text-center space-y-8">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Career Toolkit</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground">
            Land your next role with an AI coach
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto">
            Get honest resume feedback, sharpen every line, and rehearse a realistic voice
            interview tailored to your experience.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button asChild size="lg" className="gap-2 w-full sm:w-auto">
            <Link to="/sign-up">
              Get started free
              <ArrowRight className="w-4 h-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
            <Link to="/sign-in">I already have an account</Link>
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {FEATURES.map(({ icon: Icon, label, tone }) => (
            <div
              key={label}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border bg-card text-xs font-medium text-muted-foreground shadow-sm"
            >
              <Icon className={`w-4 h-4 ${tone}`} />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
