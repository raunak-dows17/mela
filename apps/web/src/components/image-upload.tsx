"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, RefreshCw, Trash2 } from "lucide-react";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export function ImageUpload({
  label,
  value,
  file,
  onSelect,
  onRemove,
  hint,
  className = "",
}: {
  label: string;
  /** Image already saved on the server, if any. */
  value: string;
  /** Image the user picked but has not saved yet. */
  file: File | null;
  onSelect: (file: File) => void;
  onRemove: () => void;
  hint?: string;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const shown = preview || value;

  const pick = (chosen: File | undefined) => {
    setError("");
    if (!chosen) return;
    if (!ACCEPTED.includes(chosen.type)) {
      setError("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (chosen.size > MAX_BYTES) {
      setError("That image is over 5 MB. Try a smaller one.");
      return;
    }
    onSelect(chosen);
  };

  const clear = () => {
    setError("");
    onRemove();
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="block text-sm font-medium">{label}</span>
        {shown ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink"
          >
            <RefreshCw className="h-3 w-3" />
            Replace
          </button>
        ) : null}
      </div>

      {shown ? (
        <div className="relative overflow-hidden rounded-md border border-line bg-cream">
          <img src={shown} alt="" className="h-36 w-full object-cover" />
          <button
            type="button"
            onClick={clear}
            className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2 py-1 text-xs text-cream hover:bg-ink"
            aria-label={`Remove ${label.toLowerCase()}`}
          >
            <Trash2 className="h-3 w-3" />
            Remove
          </button>
          {file ? (
            <span className="absolute bottom-2 left-2 rounded-full bg-accent px-2 py-1 text-[11px] font-medium text-white">
              Uploads when you save
            </span>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex h-28 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line text-sm text-muted hover:border-ink/40 hover:text-ink"
        >
          <ImagePlus className="h-5 w-5" />
          Choose an image
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(",")}
        className="hidden"
        onChange={(event) => pick(event.target.files?.[0])}
      />

      {error ? <p className="text-xs text-danger">{error}</p> : null}
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
