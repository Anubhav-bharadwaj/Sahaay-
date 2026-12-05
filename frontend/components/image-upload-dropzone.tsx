"use client";

import type { RefObject } from "react";
import { ImagePlus, UploadCloud, X } from "lucide-react";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ImageUploadDropzoneProps {
  fileInputRef: RefObject<HTMLInputElement | null>;
  selectedImage: File | null;
  previewUrl: string | null;
  imageError: string | null;
  isDragging: boolean;
  disabled: boolean;
  onDragOver: (isOver: boolean) => void;
  onFileSelected: (file: File | null) => void;
  onRemoveImage: () => void;
}

export function ImageUploadDropzone({
  fileInputRef,
  selectedImage,
  previewUrl,
  imageError,
  isDragging,
  disabled,
  onDragOver,
  onFileSelected,
  onRemoveImage,
}: ImageUploadDropzoneProps) {
  return (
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
          if (!disabled) onDragOver(true);
        }}
        onDragLeave={() => onDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          onDragOver(false);
          if (!disabled) {
            onFileSelected(event.dataTransfer.files?.[0] ?? null);
          }
        }}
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
            disabled={disabled}
            onChange={(event) =>
              onFileSelected(event.target.files?.[0] ?? null)
            }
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
              onClick={onRemoveImage}
              disabled={disabled}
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
            Uploaded images are analyzed in memory with your context and are not
            retained on disk. An image alone does not prove location or
            severity; avoid uploading faces or IDs.
          </p>
        )}
      </div>
    </div>
  );
}
