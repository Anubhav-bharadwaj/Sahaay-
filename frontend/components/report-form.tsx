"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  MapPin,
  RotateCcw,
  Send,
  UploadCloud,
  X,
} from "lucide-react";
import { ApiRequestError, analyzeIncident } from "@/lib/api";
import { SAMPLE_SCENARIOS, findSampleScenario } from "@/lib/samples";
import type { AnalyzeIncidentResponse, SampleScenario } from "@/lib/types";
import { AnalysisPipelineVisualizer } from "@/components/analysis-pipeline-visualizer";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ReportFormProps {
  initialSampleKey?: string;
}

export function ReportForm({ initialSampleKey }: ReportFormProps) {
  const router = useRouter();
  const initialSample = findSampleScenario(initialSampleKey);

  const [reportText, setReportText] = useState<string>(
    initialSample?.text ?? ""
  );
  const [locationText, setLocationText] = useState<string>(
    initialSample?.locationText ?? ""
  );
  const [activeSampleKey, setActiveSampleKey] = useState<string | null>(
    initialSample?.key ?? null
  );
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [result, setResult] = useState<AnalyzeIncidentResponse | null>(null);

  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const visualizerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectedImage) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedImage);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedImage]);

  function handleLoadSample(scenario: SampleScenario) {
    if (isSubmitting) return;
    setReportText(scenario.text);
    setLocationText(scenario.locationText);
    setActiveSampleKey(scenario.key);
    setFieldError(null);
    setApiError(null);
    setResult(null);
  }

  function handleClear() {
    if (isSubmitting) return;
    setReportText("");
    setLocationText("");
    setActiveSampleKey(null);
    setSelectedImage(null);
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setFieldError(null);
    setApiError(null);
    setResult(null);
  }

  function validateAndSelectImage(file: File | null) {
    setApiError(null);

    if (!file) {
      setSelectedImage(null);
      setImageError(null);
      return;
    }

    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
      setSelectedImage(null);
      setImageError(
        "Unsupported file type. Please choose a JPEG, PNG, or WebP image."
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size === 0) {
      setSelectedImage(null);
      setImageError("The selected image file is empty.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setSelectedImage(null);
      setImageError("Image exceeds the 5 MB maximum size limit.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setImageError(null);
    setSelectedImage(file);
  }

  function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
    validateAndSelectImage(event.target.files?.[0] ?? null);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (isSubmitting) return;
    const droppedFile = event.dataTransfer.files?.[0] ?? null;
    validateAndSelectImage(droppedFile);
  }

  function handleRemoveImage() {
    if (isSubmitting) return;
    setSelectedImage(null);
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function submitReport() {
    if (isSubmitting) return;

    const trimmedText = reportText.trim();
    if (!trimmedText) {
      setFieldError(
        "Please describe what happened before analyzing the report."
      );
      setApiError(null);
      setResult(null);
      requestAnimationFrame(() => {
        errorSummaryRef.current?.focus();
      });
      return;
    }

    if (trimmedText.length < 10) {
      setFieldError(
        "Please share a few more details (at least 10 characters) so SAHAAY can extract structured facts."
      );
      setApiError(null);
      setResult(null);
      requestAnimationFrame(() => {
        errorSummaryRef.current?.focus();
      });
      return;
    }

    setFieldError(null);
    setApiError(null);
    setResult(null);
    setIsSubmitting(true);
    requestAnimationFrame(() => {
      visualizerRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });

    try {
      const response = await analyzeIncident({
        text: trimmedText,
        locationText: locationText.trim() || undefined,
        image: selectedImage,
      });
      if (response.id) {
        router.push(`/incidents/${response.id}`);
        return;
      }
      setResult(response);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setApiError(err.message);
      } else if (err instanceof Error) {
        setApiError(err.message);
      } else {
        setApiError("An unexpected error occurred while analyzing the report.");
      }
      requestAnimationFrame(() => {
        errorSummaryRef.current?.focus();
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitReport();
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-6 sm:p-8 shadow-[0_0_50px_-16px_rgba(249,115,22,0.14)] space-y-6">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs px-3 py-1 rounded-full bg-orange-500/10 text-orange-300 border border-orange-500/25">
            PLAIN-LANGUAGE INTAKE
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-white">
            What happened?
          </h1>
          <p className="text-sm sm:text-base text-[#94A3B8]">
            Describe the incident in your own words. SAHAAY separates reported
            facts from AI interpretations and highlights safe next steps.
          </p>
        </div>

        <section
          aria-label="Sample demo scenarios"
          className="rounded-xl bg-[#07090E]/80 border border-white/10 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-mono text-xs uppercase tracking-wider text-orange-400">
              One-click sample scenarios
            </span>
            {(reportText.length > 0 ||
              locationText.length > 0 ||
              selectedImage !== null) && (
              <button
                type="button"
                onClick={handleClear}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-white rounded px-1.5 py-1 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Clear form
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_SCENARIOS.map((scenario) => {
              const isActive = activeSampleKey === scenario.key;
              return (
                <button
                  key={scenario.key}
                  type="button"
                  onClick={() => handleLoadSample(scenario)}
                  disabled={isSubmitting}
                  className={`min-h-[42px] px-4 py-2 text-xs sm:text-sm font-medium rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                    isActive
                      ? "bg-orange-500/15 border-orange-500/40 text-orange-300"
                      : "bg-white/5 border-white/15 text-zinc-200 hover:bg-white/10 hover:border-white/25"
                  }`}
                >
                  {scenario.label}
                </button>
              );
            })}
          </div>
        </section>

        {(fieldError || apiError) && (
          <div
            ref={errorSummaryRef}
            role="alert"
            tabIndex={-1}
            aria-labelledby="report-error-heading"
            className="scroll-mt-24 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-rose-300 space-y-2"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="w-5 h-5 shrink-0 mt-0.5 text-rose-400"
                aria-hidden="true"
              />
              <div className="space-y-1 flex-1">
                <h2
                  id="report-error-heading"
                  className="font-heading text-sm font-bold text-rose-200"
                >
                  {fieldError
                    ? "Please check your report input"
                    : "Unable to complete analysis"}
                </h2>
                <p className="text-sm text-rose-300">{fieldError ?? apiError}</p>
                {fieldError && (
                  <button
                    type="button"
                    onClick={() => textareaRef.current?.focus()}
                    className="text-xs font-semibold underline text-rose-200 cursor-pointer"
                  >
                    Jump to incident description
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="incident-description"
                className="block text-sm font-semibold text-white"
              >
                Incident description{" "}
                <span className="text-rose-400" aria-hidden="true">
                  *
                </span>
              </label>
              <span className="font-mono text-xs text-[#64748B]">
                {reportText.length}/5000
              </span>
            </div>
            <textarea
              ref={textareaRef}
              id="incident-description"
              name="text"
              rows={6}
              maxLength={5000}
              required
              disabled={isSubmitting}
              value={reportText}
              onChange={(event) => {
                setReportText(event.target.value);
                setActiveSampleKey(null);
                if (fieldError && event.target.value.trim().length >= 10) {
                  setFieldError(null);
                }
              }}
              aria-invalid={fieldError ? "true" : "false"}
              aria-describedby={
                fieldError
                  ? "incident-description-error"
                  : "incident-description-hint"
              }
              placeholder="Example: Water has entered ground-floor shops near the main market after heavy rain. A road lane is blocked and an elderly resident nearby may need assistance..."
              className={`w-full rounded-xl border bg-[#07090E] px-4 py-3 text-base text-white placeholder:text-zinc-500 transition-colors focus:outline-none disabled:opacity-60 ${
                fieldError
                  ? "border-rose-500/60 focus:border-rose-400"
                  : "border-white/15 focus:border-orange-500/60"
              }`}
            />
            {fieldError ? (
              <p
                id="incident-description-error"
                className="text-sm font-medium text-rose-400"
              >
                {fieldError}
              </p>
            ) : (
              <p id="incident-description-hint" className="text-xs text-[#64748B]">
                Write naturally in your own words. Leave uncertain details as
                unknown rather than guessing.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="incident-location"
              className="flex items-center gap-1.5 text-sm font-semibold text-white"
            >
              <MapPin className="w-4 h-4 text-[#94A3B8]" aria-hidden="true" />
              Location (optional)
            </label>
            <input
              id="incident-location"
              name="location_text"
              type="text"
              maxLength={300}
              disabled={isSubmitting}
              value={locationText}
              onChange={(event) => {
                setLocationText(event.target.value);
                setActiveSampleKey(null);
              }}
              aria-describedby="incident-location-hint"
              placeholder="Locality, landmark, city, or road name (e.g., Near the main market)"
              className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#07090E] px-4 py-2.5 text-base text-white placeholder:text-zinc-500 focus:outline-none focus:border-orange-500/60 disabled:opacity-60"
            />
            <p id="incident-location-hint" className="text-xs text-[#64748B]">
              Do not enter sensitive personal details (names, phone numbers, ID
              numbers, or private apartment numbers) unnecessarily.
            </p>
          </div>

          {/* Glowing dark drag-and-drop image upload zone */}
          <div className="space-y-2">
            <label
              htmlFor="incident-image"
              className="flex items-center gap-1.5 text-sm font-semibold text-white"
            >
              <ImagePlus className="w-4 h-4 text-[#94A3B8]" aria-hidden="true" />
              Photo attachment (optional)
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!isSubmitting) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-xl border border-dashed p-5 transition-all space-y-3 ${
                isDragging
                  ? "border-orange-400 bg-orange-500/10 shadow-[0_0_24px_-6px_rgba(249,115,22,0.4)]"
                  : "border-white/15 bg-[#07090E] hover:border-orange-500/40"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                    <UploadCloud
                      className="w-5 h-5 text-orange-400"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">
                      Drag and drop a photo here, or choose a file
                    </p>
                    <p className="font-mono text-xs text-[#94A3B8]">
                      JPEG / PNG / WebP • Max 5 MB
                    </p>
                  </div>
                </div>

                <label
                  htmlFor="incident-image"
                  className="min-h-[40px] inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
                >
                  Choose image
                </label>
                <input
                  ref={fileInputRef}
                  id="incident-image"
                  name="image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  disabled={isSubmitting}
                  onChange={handleImageChange}
                  aria-invalid={imageError ? "true" : "false"}
                  aria-describedby={
                    imageError ? "incident-image-error" : "incident-image-hint"
                  }
                  className="sr-only"
                />
              </div>

              {selectedImage && previewUrl && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0E1118] border border-white/10 p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Selected incident attachment preview"
                      className="w-14 h-14 object-cover rounded-lg border border-white/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {selectedImage.name}
                      </p>
                      <p className="font-mono text-xs text-[#94A3B8]">
                        {selectedImage.type} · {formatFileSize(selectedImage.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    disabled={isSubmitting}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 hover:bg-rose-500/15 hover:border-rose-500/30 hover:text-rose-300 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Remove image
                  </button>
                </div>
              )}

              {imageError ? (
                <p
                  id="incident-image-error"
                  role="alert"
                  className="text-sm font-medium text-rose-400"
                >
                  {imageError}
                </p>
              ) : (
                <p id="incident-image-hint" className="text-xs text-[#64748B]">
                  <strong className="text-zinc-400">
                    Privacy &amp; verification:
                  </strong>{" "}
                  Uploaded images are analyzed in memory with your context and are
                  not retained on disk. An image alone does not prove location or
                  severity; avoid uploading faces or IDs.
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/10">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#07090E] hover:bg-zinc-200 font-semibold px-7 py-3 text-sm sm:text-base transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Analyzing report...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  Analyze report
                </>
              )}
            </button>

            <p className="text-xs text-[#64748B]">
              For immediate danger in India, dial{" "}
              <strong className="text-rose-400">112</strong> directly.
            </p>
          </div>
        </form>
      </div>

      {isSubmitting && (
        <div ref={visualizerRef} className="scroll-mt-24">
          <AnalysisPipelineVisualizer
            hasImage={selectedImage !== null}
            imageName={selectedImage?.name ?? null}
            hasLocation={locationText.trim().length > 0}
            locationHint={locationText.trim()}
            charCount={reportText.trim().length}
          />
        </div>
      )}

      {result && (
        <section
          aria-live="polite"
          className="bg-[#0E1118] border border-emerald-500/30 rounded-2xl p-6 space-y-3"
        >
          <div className="flex items-center gap-2 text-emerald-400">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-white">
              Validated Analysis Received
            </h2>
          </div>
          <p className="text-sm text-[#94A3B8]">{result.analysis.summary}</p>
        </section>
      )}
    </div>
  );
}
