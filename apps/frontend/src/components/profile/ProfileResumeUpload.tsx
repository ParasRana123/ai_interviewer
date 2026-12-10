import React, { useRef, useState } from "react";
import { toast } from "sonner";
import { FileText, Loader2, Sparkles, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface ProfileResumeUploadProps {
  roleLabel?: string;
  currentResumeName: string | null;
  uploading: boolean;
  onUploadFile: (file: File) => Promise<void>;
}

export function ProfileResumeUpload({
  roleLabel,
  currentResumeName,
  uploading,
  onUploadFile,
}: ProfileResumeUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function validateAndUpload(file: File | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Please select a valid PDF resume.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size exceeds 10MB limit. Please upload a smaller PDF.");
      return;
    }
    void onUploadFile(file);
  }

  return (
    <Card className="rounded-2xl shadow-md">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <span>
                {roleLabel
                  ? `Upload Resume for ${roleLabel}`
                  : "Upload Resume to Auto-Fill Profile"}
              </span>
            </CardTitle>
            <CardDescription className="mt-1">
              Upload your PDF resume and AI will extract your contact details, summary, education,
              work experience, projects, skills, and achievements.
            </CardDescription>
          </div>
          {currentResumeName && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
              <FileText className="w-3.5 h-3.5" />
              <span className="max-w-[200px] truncate">{currentResumeName}</span>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!uploading && e.dataTransfer.files?.length) {
              validateAndUpload(e.dataTransfer.files[0]);
            }
          }}
          onClick={() => !uploading && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-6 text-center transition-all flex flex-col sm:flex-row items-center justify-between gap-4 ${
            uploading
              ? "border-primary/40 bg-primary/5 cursor-wait"
              : isDragging
              ? "border-primary bg-primary/5 scale-[1.005] cursor-pointer"
              : "border-border hover:border-primary/50 hover:bg-muted/40 cursor-pointer"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              validateAndUpload(file);
              e.target.value = "";
            }}
          />

          <div className="flex items-center gap-4 text-left">
            <div className="w-11 h-11 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
              {uploading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <UploadCloud className="w-5 h-5" />
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                {uploading
                  ? "Extracting resume details with Gemini AI..."
                  : "Drag & drop your resume PDF here, or click to browse"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {uploading
                  ? "Populating Education, Work Experience, Projects, Skills & Summary"
                  : "Supports PDF files up to 10MB. You can review and edit all extracted fields below."}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="shrink-0"
          >
            {uploading ? "Extracting..." : currentResumeName ? "Replace Resume" : "Choose PDF"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
