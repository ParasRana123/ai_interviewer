import { Briefcase, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createEmptyExperience, type ExperienceEntry } from "@/types/profile";

interface ExperienceSectionProps {
  items: ExperienceEntry[];
  onChange: (items: ExperienceEntry[]) => void;
}

const textareaClasses =
  "border-input placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground ring-ring/10 dark:ring-ring/20 outline-ring/50 flex min-h-[96px] w-full rounded-md border bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] focus-visible:ring-4 focus-visible:outline-1 disabled:cursor-not-allowed disabled:opacity-50";

export function ExperienceSection({ items, onChange }: ExperienceSectionProps) {
  function updateItem(index: number, field: keyof ExperienceEntry, value: string) {
    const updated = items.map((item, i) => (i === index ? { ...item, [field]: value } : item));
    onChange(updated);
  }

  function addItem() {
    onChange([...items, createEmptyExperience()]);
  }

  function removeItem(index: number) {
    onChange(items.filter((_, i) => i !== index));
  }

  return (
    <Card className="rounded-2xl shadow-md">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-lg flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-primary" />
            <span>Work Experience</span>
          </CardTitle>
          <CardDescription className="mt-1">
            Include your companies, roles, dates, location, and key responsibilities.
          </CardDescription>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addItem} className="gap-1.5 shrink-0">
          <Plus className="w-4 h-4" />
          <span>Add Experience</span>
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No work experience entries yet. Upload a resume above or click &ldquo;Add Experience&rdquo;.
          </div>
        ) : (
          items.map((exp, index) => (
            <div
              key={index}
              className="rounded-xl border bg-muted/20 p-4 sm:p-5 space-y-4 relative"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Experience #{index + 1}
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
                <div className="space-y-1.5">
                  <Label htmlFor={`exp-company-${index}`}>Company</Label>
                  <Input
                    id={`exp-company-${index}`}
                    value={exp.company}
                    onChange={(e) => updateItem(index, "company", e.target.value)}
                    placeholder="e.g. Acme Corp"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`exp-role-${index}`}>Role / Title</Label>
                  <Input
                    id={`exp-role-${index}`}
                    value={exp.role}
                    onChange={(e) => updateItem(index, "role", e.target.value)}
                    placeholder="e.g. Senior Software Engineer"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`exp-start-${index}`}>Start Year</Label>
                  <Input
                    id={`exp-start-${index}`}
                    value={exp.startYear}
                    onChange={(e) => updateItem(index, "startYear", e.target.value)}
                    placeholder="e.g. 2022"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`exp-end-${index}`}>End Year</Label>
                  <Input
                    id={`exp-end-${index}`}
                    value={exp.endYear}
                    onChange={(e) => updateItem(index, "endYear", e.target.value)}
                    placeholder="e.g. Present"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`exp-city-${index}`}>City</Label>
                  <Input
                    id={`exp-city-${index}`}
                    value={exp.city}
                    onChange={(e) => updateItem(index, "city", e.target.value)}
                    placeholder="e.g. Bengaluru"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`exp-country-${index}`}>Country</Label>
                  <Input
                    id={`exp-country-${index}`}
                    value={exp.country}
                    onChange={(e) => updateItem(index, "country", e.target.value)}
                    placeholder="e.g. India"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`exp-desc-${index}`}>Description</Label>
                <textarea
                  id={`exp-desc-${index}`}
                  value={exp.description}
                  onChange={(e) => updateItem(index, "description", e.target.value)}
                  placeholder="Describe your impact, architecture decisions, and key achievements..."
                  className={textareaClasses}
                />
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
