import { GraduationCap, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createEmptyEducation, type EducationEntry } from "@/types/profile";

interface EducationSectionProps {
  items: EducationEntry[];
  onChange: (items: EducationEntry[]) => void;
}

export function EducationSection({ items, onChange }: EducationSectionProps) {
  function updateItem(index: number, field: keyof EducationEntry, value: string) {
    const updated = items.map((item, i) => (i === index ? { ...item, [field]: value } : item));
    onChange(updated);
  }

  function addItem() {
    onChange([...items, createEmptyEducation()]);
  }

  function removeItem(index: number) {
    onChange(items.filter((_, i) => i !== index));
  }

  return (
    <Card className="rounded-2xl shadow-md">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-lg flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-primary" />
            <span>Education</span>
          </CardTitle>
          <CardDescription className="mt-1">
            Add your schools, degrees, majors, attendance years, and GPA.
          </CardDescription>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addItem} className="gap-1.5 shrink-0">
          <Plus className="w-4 h-4" />
          <span>Add Education</span>
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No education entries yet. Upload a resume above or click &ldquo;Add Education&rdquo;.
          </div>
        ) : (
          items.map((edu, index) => (
            <div
              key={index}
              className="rounded-xl border bg-muted/20 p-4 sm:p-5 space-y-4 relative"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Education #{index + 1}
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
                  <Label htmlFor={`edu-school-${index}`}>School / University</Label>
                  <Input
                    id={`edu-school-${index}`}
                    value={edu.school}
                    onChange={(e) => updateItem(index, "school", e.target.value)}
                    placeholder="e.g. Stanford University"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`edu-degree-${index}`}>Degree</Label>
                  <Input
                    id={`edu-degree-${index}`}
                    value={edu.degree}
                    onChange={(e) => updateItem(index, "degree", e.target.value)}
                    placeholder="e.g. Bachelor of Science"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`edu-major-${index}`}>Major</Label>
                  <Input
                    id={`edu-major-${index}`}
                    value={edu.major}
                    onChange={(e) => updateItem(index, "major", e.target.value)}
                    placeholder="e.g. Computer Science"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`edu-gpa-${index}`}>GPA</Label>
                  <Input
                    id={`edu-gpa-${index}`}
                    value={edu.gpa}
                    onChange={(e) => updateItem(index, "gpa", e.target.value)}
                    placeholder="e.g. 3.9 / 4.0"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`edu-start-${index}`}>Start Year</Label>
                  <Input
                    id={`edu-start-${index}`}
                    value={edu.startYear}
                    onChange={(e) => updateItem(index, "startYear", e.target.value)}
                    placeholder="e.g. 2021"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`edu-end-${index}`}>End Year</Label>
                  <Input
                    id={`edu-end-${index}`}
                    value={edu.endYear}
                    onChange={(e) => updateItem(index, "endYear", e.target.value)}
                    placeholder="e.g. 2025 or Expected"
                  />
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
