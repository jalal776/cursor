"use client";

import { LoaderCircleIcon, UserIcon } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type RefObject } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { getCroppedImage } from "@/lib/crop-image";
import { IMAGE_MIN_EDGE, storedImageName } from "@/lib/image-limits";
import { deleteStoredImage, uploadCroppedImage } from "@/lib/image-upload-client";
import { prepareImagePreview, type ImagePreview } from "@/lib/prepare-image-preview";
import { toPersianDigits } from "@/lib/iran-mobile";
import { cn } from "@/lib/utils";

const ACCEPT = ".jpg,.jpeg,.png,.heic,.heif,image/jpeg,image/png,image/heic,image/heif";

export type ImageUploaderProps = {
  imageUrl: string | null;
  name: string;
  disabled?: boolean;
  onBusy?: (busy: boolean) => void;
  onUploaded: (url: string) => void;
  onCleared: () => void;
};

/** Round avatar, or the first letter when no image is stored. */
function AvatarPreview({ name, imageUrl }: { name: string; imageUrl: string | null }) {
  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- stored upload URL or a legacy data URL
      <img
        src={imageUrl}
        alt={name.trim() ? `تصویر ${name.trim()}` : "تصویر"}
        className="size-16 shrink-0 rounded-full object-cover"
      />
    );
  }

  const initial = name.trim().slice(0, 1);
  return (
    <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-lg">
      {initial ? <span aria-hidden>{initial}</span> : <UserIcon aria-hidden />}
    </div>
  );
}

/** File picker, drag-and-drop, circular crop, and confirmed upload. */
export function ImageUploader({ imageUrl, name, disabled = false, onBusy, onUploaded, onCleared }: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const previewUrl = useRef<string | null>(null);
  const retryBlob = useRef<Blob | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [preview, setPreview] = useState<ImagePreview | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [pixels, setPixels] = useState<Area | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const locked = disabled || pending;

  useEffect(() => {
    return () => {
      if (previewUrl.current) {
        URL.revokeObjectURL(previewUrl.current);
      }
    };
  }, []);

  function releasePreview() {
    if (previewUrl.current) {
      URL.revokeObjectURL(previewUrl.current);
      previewUrl.current = null;
    }
    retryBlob.current = null;
    imageRef.current = null;
    setCanRetry(false);
    setPreview(null);
    setPixels(null);
    setZoom(1);
    setCrop({ x: 0, y: 0 });
    setCropOpen(false);
  }

  function rememberImage(ref: RefObject<HTMLImageElement | null>) {
    imageRef.current = ref.current;
  }

  async function openFile(file: File | undefined) {
    if (!file || locked) {
      return;
    }
    setError("");
    setSuccess("");
    retryBlob.current = null;
    setCanRetry(false);
    try {
      const next = await prepareImagePreview(file);
      if (previewUrl.current) {
        URL.revokeObjectURL(previewUrl.current);
      }
      previewUrl.current = next.url;
      setPreview(next);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setPixels(null);
      setCropOpen(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "این تصویر باز نشد. فایل دیگری انتخاب کنید.");
    }
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    void openFile(file);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragOver(false);
    void openFile(event.dataTransfer.files[0]);
  }

  async function sendBlob(blob: Blob) {
    setPending(true);
    setProgress(0);
    setError("");
    onBusy?.(true);
    try {
      const url = await uploadCroppedImage(blob, setProgress);
      if (imageUrl && storedImageName(imageUrl) && imageUrl !== url) {
        await deleteStoredImage(imageUrl).catch(() => undefined);
      }
      onUploaded(url);
      setSuccess("تصویر ذخیره شد.");
      retryBlob.current = null;
      setCanRetry(false);
      releasePreview();
    } catch (caught) {
      setSuccess("");
      setError(caught instanceof Error ? caught.message : "بارگذاری انجام نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
      setProgress(null);
      onBusy?.(false);
    }
  }

  async function onConfirm() {
    if (locked || !preview || !pixels) {
      return;
    }
    if (pixels.width < IMAGE_MIN_EDGE || pixels.height < IMAGE_MIN_EDGE) {
      setError("برش باید حداقل ۳۰۰ در ۳۰۰ پیکسل باشد. کمی کوچک‌نمایی کنید.");
      return;
    }
    const image = imageRef.current;
    if (!image || image.naturalWidth < 1) {
      setError("پیش‌نمایش تصویر آماده نیست. دوباره انتخاب کنید.");
      return;
    }

    setError("");
    setPending(true);
    onBusy?.(true);
    let blob: Blob;
    try {
      blob = await getCroppedImage(image, pixels, preview.source);
      retryBlob.current = blob;
      setCanRetry(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "برش تصویر ممکن نشد. تصویر دیگری انتخاب کنید.");
      return;
    } finally {
      setPending(false);
      onBusy?.(false);
    }
    await sendBlob(blob);
  }

  async function onRemove() {
    if (locked) {
      return;
    }
    setError("");
    setSuccess("");
    setPending(true);
    onBusy?.(true);
    try {
      if (imageUrl && storedImageName(imageUrl)) {
        await deleteStoredImage(imageUrl);
      }
      onCleared();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "حذف تصویر انجام نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
      onBusy?.(false);
    }
  }

  const percent = progress === null ? "" : toPersianDigits(String(Math.round(progress * 100)));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4">
        <AvatarPreview name={name} imageUrl={imageUrl} />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <label
            htmlFor="avatar"
            onDragEnter={(event) => {
              event.preventDefault();
              if (!locked) {
                setDragOver(true);
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              if (!locked) {
                setDragOver(true);
              }
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={cn(
              "inline-flex h-11 w-fit max-w-full cursor-pointer items-center justify-center rounded-lg border border-border bg-background px-4 text-base font-medium shadow-xs hover:bg-muted",
              dragOver && "border-ring ring-3 ring-ring/50",
              locked && "pointer-events-none opacity-50",
            )}
          >
            {imageUrl ? "تغییر تصویر" : "انتخاب تصویر"}
          </label>
          <input
            ref={inputRef}
            id="avatar"
            name="avatar"
            type="file"
            accept={ACCEPT}
            className="sr-only"
            disabled={locked}
            onChange={onInputChange}
          />
          <p className="text-xs text-muted-foreground">JPG، PNG یا HEIC، حداکثر ۵ مگابایت. می‌توانید فایل را اینجا رها کنید.</p>
          {imageUrl ? (
            <Button type="button" variant="outline" className="h-11 w-fit max-w-full px-4 text-base shadow-xs" disabled={locked} onClick={() => void onRemove()}>
              حذف تصویر
            </Button>
          ) : null}
        </div>
      </div>

      {progress !== null ? (
        <div className="flex flex-col gap-1">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            aria-label="پیشرفت بارگذاری"
          >
            <div className="h-full bg-primary" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p className="text-sm text-muted-foreground" role="status">
            در حال بارگذاری {percent}٪
          </p>
        </div>
      ) : null}

      {cropOpen ? null : <FieldError>{error}</FieldError>}
      {success ? (
        <p className="text-sm text-muted-foreground" role="status">
          {success}
        </p>
      ) : null}

      <Dialog
        open={cropOpen}
        onOpenChange={(open) => {
          if (open) {
            setCropOpen(true);
            return;
          }
          if (!pending) {
            releasePreview();
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>برش تصویر</DialogTitle>
            <DialogDescription>ناحیه گرد را جابه‌جا کنید و بزرگ‌نمایی را تنظیم کنید. تصویر مربعی ذخیره می‌شود.</DialogDescription>
          </DialogHeader>
          {preview ? (
            <div className="relative h-72 w-full overflow-hidden rounded-lg bg-muted touch-none">
              <Cropper
                image={preview.url}
                crop={crop}
                zoom={zoom}
                rotation={0}
                aspect={1}
                cropShape="round"
                showGrid={false}
                minZoom={1}
                maxZoom={3}
                objectFit="contain"
                restrictPosition
                roundCropAreaPixels
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_area, cropped) => setPixels(cropped)}
                setImageRef={rememberImage}
              />
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <label htmlFor="avatar-zoom" className="text-sm font-medium">
              بزرگ‌نمایی
            </label>
            <Slider
              id="avatar-zoom"
              aria-label="بزرگ‌نمایی"
              min={1}
              max={3}
              step={0.01}
              value={[zoom]}
              disabled={locked}
              className="py-3"
              onValueChange={(next) => {
                const value = Array.isArray(next) ? next[0] : next;
                if (typeof value === "number") {
                  setZoom(value);
                }
              }}
            />
          </div>
          <FieldError>{error}</FieldError>
          <div className="flex flex-col gap-2">
            {error && canRetry ? (
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full text-base"
                disabled={locked}
                onClick={() => {
                  const blob = retryBlob.current;
                  if (blob) {
                    void sendBlob(blob);
                  }
                }}
              >
                تلاش دوباره
              </Button>
            ) : null}
            <Button type="button" className="h-11 w-full text-base" disabled={locked || !pixels} onClick={() => void onConfirm()}>
              {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : null}
              {pending ? "در حال ذخیره" : "تأیید برش"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full text-base"
              disabled={locked}
              onClick={() => inputRef.current?.click()}
            >
              تصویر دیگر
            </Button>
            <Button type="button" variant="ghost" className="h-11 w-full text-base" disabled={pending} onClick={releasePreview}>
              انصراف
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
