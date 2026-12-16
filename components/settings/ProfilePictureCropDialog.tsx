import { useEffect, useRef, useState } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { WizardButton } from "@/components/projects/WizardButton";
import { createCroppedProfilePicture } from "@/lib/profile-picture-crop";

export function ProfilePictureCropDialog({
  file,
  imageUrl,
  onCancel,
  onConfirm,
}: {
  file: File;
  imageUrl: string;
  onCancel: () => void;
  onConfirm: (cropped: File) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  function cancel() {
    if (!exporting) {
      onCancel();
    }
  }

  function handleCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    cancel();
  }

  function handleDialogClick(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget || exporting) {
      return;
    }

    cancel();
  }

  async function handleConfirm() {
    if (!croppedAreaPixels || imageError || exporting) {
      return;
    }

    setExporting(true);
    setError(null);

    try {
      const cropped = await createCroppedProfilePicture(file, croppedAreaPixels);
      onConfirm(cropped);
    } catch {
      setExporting(false);
      setError(
        "We couldn't prepare that photo. Try a different JPG, PNG, or WebP image.",
      );
    }
  }

  const message = error ?? imageError;

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      onClick={handleDialogClick}
      aria-labelledby="crop-profile-picture-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-xl overflow-y-auto border border-neutral-900 bg-white p-0 text-neutral-900 shadow-[8px_8px_0_0_var(--color-neutral-900)] backdrop:bg-neutral-900/60"
    >
      <div className="flex flex-col gap-5 p-6 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              {"// crop picture"}
            </span>
            <h2
              id="crop-profile-picture-title"
              className="font-display text-2xl leading-none text-neutral-900"
            >
              Crop profile picture
            </h2>
          </div>
          <button
            type="button"
            onClick={cancel}
            disabled={exporting}
            aria-label="Cancel cropping"
            className="flex size-8 shrink-0 items-center justify-center border border-neutral-300 text-neutral-500 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            ✕
          </button>
        </header>

        <p className="text-xs leading-relaxed text-neutral-500">
          Drag to reposition your photo and use the slider to zoom. The square
          area becomes your profile picture.
        </p>

        {message ? (
          <div
            role="alert"
            className="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {message}
          </div>
        ) : null}

        <div className="relative h-64 w-full overflow-hidden border border-neutral-900 bg-neutral-900 sm:h-80">
          <Cropper
            image={imageUrl}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="rect"
            showGrid
            minZoom={1}
            maxZoom={3}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_area, pixels) => setCroppedAreaPixels(pixels)}
            onMediaLoaded={() => setImageError(null)}
            mediaProps={{
              onError: () => {
                setCroppedAreaPixels(null);
                setImageError(
                  "We couldn't open that image. Try a JPG, PNG, or WebP file.",
                );
              },
            }}
            style={{
              containerStyle: { backgroundColor: "#171717" },
              cropAreaStyle: { border: "2px solid #ffffff" },
            }}
          />
        </div>

        <div className="flex items-center gap-3">
          <label
            htmlFor="profile-picture-zoom"
            className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500"
          >
            Zoom
          </label>
          <input
            id="profile-picture-zoom"
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            disabled={exporting || Boolean(imageError)}
            aria-label="Zoom"
            className="h-1.5 flex-1 accent-neutral-900 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <WizardButton
            variant="secondary"
            onClick={cancel}
            disabled={exporting}
          >
            Cancel
          </WizardButton>
          <WizardButton
            onClick={handleConfirm}
            disabled={!croppedAreaPixels || Boolean(imageError) || exporting}
          >
            {exporting ? "Preparing…" : "Use this photo"}
          </WizardButton>
        </div>
      </div>
    </dialog>
  );
}
