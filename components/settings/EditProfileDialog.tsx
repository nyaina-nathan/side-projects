import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UserAvatar } from "@/components/home/UserAvatar";
import { FormField } from "@/components/auth/FormField";
import { ProfilePictureCropDialog } from "@/components/settings/ProfilePictureCropDialog";
import { WizardButton } from "@/components/projects/WizardButton";
import { FormTextArea } from "@/components/ui/FormTextArea";
import { getInitials } from "@/lib/format";
import {
  deleteUploadedPicture,
  updateProfile,
  uploadProfilePicture,
  type UpdateProfileInput,
} from "@/lib/profile-client";
import type { UserProfile } from "@/types/auth.types";

type CropSource = {
  file: File;
  url: string;
};

export function EditProfileDialog({
  profile,
  onOpenChange,
}: {
  profile: UserProfile;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cropSource, setCropSource] = useState<CropSource | null>(null);
  const [removePicture, setRemovePicture] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      if (cropSource) {
        URL.revokeObjectURL(cropSource.url);
      }
    };
  }, [cropSource]);

  function close() {
    const dialog = dialogRef.current;

    if (dialog?.open) {
      dialog.close();
    } else {
      onOpenChange(false);
    }
  }

  function handleCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();

    if (!pending) {
      close();
    }
  }

  function handleDialogClick(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget || pending) {
      return;
    }

    close();
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const selected = input.files?.[0] ?? null;

    input.value = "";
    setError(null);

    if (!selected) {
      return;
    }

    if (!selected.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }

    setCropSource({
      file: selected,
      url: URL.createObjectURL(selected),
    });
  }

  function handleCropCancel() {
    setCropSource(null);
  }

  function handleCropConfirm(cropped: File) {
    setFile(cropped);
    setPreviewUrl(URL.createObjectURL(cropped));
    setRemovePicture(false);
    setError(null);
    setCropSource(null);
  }

  function handleRemovePicture() {
    setFile(null);
    setPreviewUrl(null);
    setRemovePicture(true);
    setError(null);
  }

  function handleKeepPicture() {
    setRemovePicture(false);
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = fullName.trim();

    if (!trimmedName) {
      setNameError("Name is required.");
      return;
    }

    const patch: UpdateProfileInput = {};

    if (trimmedName !== (profile.full_name ?? "")) {
      patch.full_name = trimmedName;
    }

    const originalBio = profile.bio ?? "";
    const trimmedBio = bio.trim();

    if (trimmedBio !== originalBio) {
      patch.bio = trimmedBio;
    }

    const clearingPicture = removePicture && Boolean(profile.profile_picture_url);

    if (!file && !clearingPicture && Object.keys(patch).length === 0) {
      close();
      return;
    }

    setPending(true);
    setError(null);
    setNameError(null);

    let uploadedUrl: string | null = null;

    if (file) {
      const upload = await uploadProfilePicture(file);

      if (!upload.ok) {
        setPending(false);
        setError(upload.message);
        return;
      }

      uploadedUrl = upload.url;
      patch.profile_picture_url = upload.url;
    } else if (clearingPicture) {
      patch.profile_picture_url = "";
    }

    const result = await updateProfile(patch);

    if (!result.ok) {
      if (uploadedUrl) {
        await deleteUploadedPicture(uploadedUrl);
      }
      setPending(false);
      setError(result.message);
      return;
    }

    setPending(false);
    close();
    router.refresh();
  }

  const displayName = fullName.trim() || profile.username || "Your name";
  const currentPicture = previewUrl
    ? previewUrl
    : removePicture
      ? null
      : profile.profile_picture_url;

  return (
    <>
    <dialog
      ref={dialogRef}
      onClose={() => onOpenChange(false)}
      onCancel={handleCancel}
      onClick={handleDialogClick}
      aria-labelledby="edit-profile-title"
      className="m-auto w-[calc(100vw-2rem)] max-w-lg border border-neutral-900 bg-white p-0 text-neutral-900 shadow-[8px_8px_0_0_var(--color-neutral-900)] backdrop:bg-neutral-900/40"
    >
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              {"// edit profile"}
            </span>
            <h2
              id="edit-profile-title"
              className="font-display text-2xl leading-none text-neutral-900"
            >
              Edit profile
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={pending}
            aria-label="Close"
            className="flex size-8 shrink-0 items-center justify-center border border-neutral-300 text-neutral-500 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            ✕
          </button>
        </header>

        {error ? (
          <div
            role="alert"
            className="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        ) : null}

        <form
          className="flex flex-col gap-5"
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="flex items-center gap-4">
            <UserAvatar
              initials={getInitials(displayName)}
              src={currentPicture}
              alt="Profile picture preview"
            />
            <div className="flex flex-col gap-2">
              <label
                htmlFor="profile-picture"
                className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500"
              >
                Profile picture
              </label>
              <input
                id="profile-picture"
                name="profile-picture"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                disabled={pending}
                className="text-xs text-neutral-500 file:mr-3 file:border file:border-neutral-300 file:bg-neutral-50 file:px-3 file:py-2 file:text-xs file:font-bold file:uppercase file:tracking-[0.14em] file:text-neutral-700 file:transition hover:file:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60"
              />
              {profile.profile_picture_url && !removePicture ? (
                <button
                  type="button"
                  onClick={handleRemovePicture}
                  disabled={pending}
                  className="self-start text-xs font-bold uppercase tracking-[0.14em] text-red-600 transition hover:underline disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Remove photo
                </button>
              ) : null}
              {removePicture ? (
                <button
                  type="button"
                  onClick={handleKeepPicture}
                  disabled={pending}
                  className="self-start text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 transition hover:underline disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Keep current photo
                </button>
              ) : null}
            </div>
          </div>

          <FormField
            label="Full name"
            name="full_name"
            value={fullName}
            maxLength={255}
            error={nameError ?? undefined}
            onChange={(event) => {
              setFullName(event.target.value);
              setNameError(null);
            }}
          />

          <FormTextArea
            label="Bio"
            name="bio"
            placeholder="Tell people what you build (optional)"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
          />

          <div className="flex flex-col gap-2 sm:flex-row">
            <WizardButton
              variant="secondary"
              onClick={close}
              disabled={pending}
            >
              Cancel
            </WizardButton>
            <WizardButton type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </WizardButton>
          </div>
        </form>
      </div>
    </dialog>
    {cropSource ? (
      <ProfilePictureCropDialog
        key={cropSource.url}
        file={cropSource.file}
        imageUrl={cropSource.url}
        onCancel={handleCropCancel}
        onConfirm={handleCropConfirm}
      />
    ) : null}
    </>
  );
}
