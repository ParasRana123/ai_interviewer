import React, { useRef, useState } from "react";
import { toast } from "sonner";
import { FileText, Loader2, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface ProfileResumeUploadProps {
  resumeLabel: string;
  currentResumeName: string | null;
  uploading: boolean;
  removing?: boolean;
  onUploadFile: (file: File) => Promise<void>;
  onRemoveResume?: () => Promise<void>;
}

export function ProfileResumeUpload({
  resumeLabel,
  currentResumeName,
  uploading,
  removing = false,
  onUploadFile,
  onRemoveResume,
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
    <Card className="rounded-2xl shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="text-base font-semibold">
              {currentResumeName ? resumeLabel : `Upload ${resumeLabel}`}
            </CardTitle>
            <CardDescription className="mt-1 text-xs sm:text-sm">
              {currentResumeName
                ? "Your extracted education, work experience, projects, and skills are shown below."
                : `Upload your ${resumeLabel} PDF to automatically extract education, work experience, projects, and skills.`}
            </CardDescription>
          </div>

          {currentResumeName && (
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <FileText className="w-3.5 h-3.5" />
                <span className="max-w-[180px] truncate">{currentResumeName}</span>
              </div>
              {onRemoveResume && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={removing || uploading}
                  onClick={() => void onRemoveResume()}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive gap-1"
                  title={`Remove ${resumeLabel}`}
                >
                  {removing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>Remove</span>
                </Button>
              )}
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
          className={`border-2 border-dashed rounded-xl p-5 text-center transition-all flex flex-col sm:flex-row items-center justify-between gap-4 ${
            uploading
              ? "border-primary/40 bg-primary/5 cursor-wait"
              : isDragging
              ? "border-primary bg-primary/5 cursor-pointer"
              : "border-border hover:border-primary/50 hover:bg-muted/30 cursor-pointer"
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

          <div className="flex items-center gap-3.5 text-left">
            <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
              {uploading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <UploadCloud className="w-5 h-5" />
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                {uploading
                  ? `Extracting ${resumeLabel}...`
                  : currentResumeName
                  ? `Drop a new PDF here to replace ${resumeLabel}`
                  : `Drop your ${resumeLabel} PDF here, or click to browse`}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {uploading
                  ? "Parsing education, work experience, projects, skills & summary"
                  : "PDF up to 10MB"}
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
            {uploading ? "Extracting..." : currentResumeName ? "Replace PDF" : "Upload PDF"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
