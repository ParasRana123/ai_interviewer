import { useState } from "react";
import { Award, Plus, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface SkillsAchievementsSectionProps {
  skills: string[];
  achievements: string[];
  onChangeSkills: (skills: string[]) => void;
  onChangeAchievements: (achievements: string[]) => void;
}

export function SkillsAchievementsSection({
  skills,
  achievements,
  onChangeSkills,
  onChangeAchievements,
}: SkillsAchievementsSectionProps) {
  const [skillInput, setSkillInput] = useState("");
  const [achievementInput, setAchievementInput] = useState("");

  function addSkill() {
    const cleaned = skillInput.trim();
    if (!cleaned) return;
    if (!skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      onChangeSkills([...skills, cleaned]);
    }
    setSkillInput("");
  }

  function removeSkill(index: number) {
    onChangeSkills(skills.filter((_, i) => i !== index));
  }

  function addAchievement() {
    const cleaned = achievementInput.trim();
    if (!cleaned) return;
    onChangeAchievements([...achievements, cleaned]);
    setAchievementInput("");
  }

  function removeAchievement(index: number) {
    onChangeAchievements(achievements.filter((_, i) => i !== index));
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Skills */}
      <Card className="rounded-2xl shadow-md">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <span>Skills</span>
          </CardTitle>
          <CardDescription>
            Technical languages, frameworks, and tools extracted from your resume.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill();
                }
              }}
              placeholder="Add a skill (e.g. TypeScript)"
            />
            <Button type="button" variant="outline" onClick={addSkill} className="shrink-0 gap-1">
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </Button>
          </div>

          {skills.length === 0 ? (
            <p className="text-xs text-muted-foreground">No skills added yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {skills.map((skill, idx) => (
                <span
                  key={`${skill}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20"
                >
                  <span>{skill}</span>
                  <button
                    type="button"
                    onClick={() => removeSkill(idx)}
                    className="hover:text-destructive transition-colors"
                    aria-label={`Remove ${skill}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Achievements & Certifications */}
      <Card className="rounded-2xl shadow-md">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Award className="w-5 h-5 text-primary" />
            <span>Achievements & Certifications</span>
          </CardTitle>
          <CardDescription>
            Awards, competitive rankings, publications, or certifications.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={achievementInput}
              onChange={(e) => setAchievementInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addAchievement();
                }
              }}
              placeholder="Add an achievement or certification"
            />
            <Button
              type="button"
              variant="outline"
              onClick={addAchievement}
              className="shrink-0 gap-1"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </Button>
          </div>

          {achievements.length === 0 ? (
            <p className="text-xs text-muted-foreground">No achievements added yet.</p>
          ) : (
            <ul className="space-y-2">
              {achievements.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-xs text-foreground"
                >
                  <span className="leading-relaxed">{item}</span>
                  <button
                    type="button"
                    onClick={() => removeAchievement(idx)}
                    className="text-muted-foreground hover:text-destructive shrink-0 mt-0.5"
                    aria-label="Remove achievement"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
