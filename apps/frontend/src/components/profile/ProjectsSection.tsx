import { FolderGit2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createEmptyProject, type ProjectEntry } from "@/types/profile";

interface ProjectsSectionProps {
  items: ProjectEntry[];
  onChange: (items: ProjectEntry[]) => void;
}

const textareaClasses =
  "border-input placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground ring-ring/10 dark:ring-ring/20 outline-ring/50 flex min-h-[88px] w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] focus-visible:ring-4 focus-visible:outline-1 disabled:cursor-not-allowed disabled:opacity-50";

export function ProjectsSection({ items, onChange }: ProjectsSectionProps) {
  function updateField(index: number, field: "name" | "startYear" | "endYear" | "description", value: string) {
    const updated = items.map((item, i) => (i === index ? { ...item, [field]: value } : item));
    onChange(updated);
  }

  function updateTechStack(index: number, raw: string) {
    const techStack = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const updated = items.map((item, i) => (i === index ? { ...item, techStack } : item));
    onChange(updated);
  }

  function addItem() {
    onChange([...items, createEmptyProject()]);
  }

  function removeItem(index: number) {
    onChange(items.filter((_, i) => i !== index));
  }

  return (
    <Card className="rounded-2xl shadow-md">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-lg flex items-center gap-2">
            <FolderGit2 className="w-5 h-5 text-primary" />
            <span>Projects</span>
          </CardTitle>
          <CardDescription className="mt-1">
            Highlight technical projects with timelines, descriptions, and technologies used.
          </CardDescription>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addItem} className="gap-1.5 shrink-0">
          <Plus className="w-4 h-4" />
          <span>Add Project</span>
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No projects added yet. Upload a resume above or click &ldquo;Add Project&rdquo;.
          </div>
        ) : (
          items.map((proj, index) => (
            <div
              key={index}
              className="rounded-xl border bg-muted/20 p-4 sm:p-5 space-y-4 relative"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Project #{index + 1}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeItem(index)}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor={`proj-name-${index}`}>Project Name</Label>
                  <Input
                    id={`proj-name-${index}`}
                    value={proj.name}
                    onChange={(e) => updateField(index, "name", e.target.value)}
                    placeholder="e.g. AI Technical Interviewer"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`proj-start-${index}`}>Start Year</Label>
                  <Input
                    id={`proj-start-${index}`}
                    value={proj.startYear}
                    onChange={(e) => updateField(index, "startYear", e.target.value)}
                    placeholder="e.g. 2024"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`proj-end-${index}`}>End Year</Label>
                  <Input
                    id={`proj-end-${index}`}
                    value={proj.endYear}
                    onChange={(e) => updateField(index, "endYear", e.target.value)}
                    placeholder="e.g. 2025"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`proj-desc-${index}`}>Description</Label>
                <textarea
                  id={`proj-desc-${index}`}
                  value={proj.description}
                  onChange={(e) => updateField(index, "description", e.target.value)}
                  placeholder="Describe what you built, architecture, and measurable outcomes..."
                  className={textareaClasses}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`proj-tech-${index}`}>Tech Stack (comma-separated)</Label>
                <Input
                  id={`proj-tech-${index}`}
                  value={proj.techStack.join(", ")}
                  onChange={(e) => updateTechStack(index, e.target.value)}
                  placeholder="e.g. React, TypeScript, PostgreSQL, Gemini API"
                />
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
