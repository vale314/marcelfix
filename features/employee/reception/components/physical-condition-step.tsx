"use client";

import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
export const MAX_RECEPTION_PHOTOS = 4;

export type PhysicalConditionInformation = {
  hasVisibleDamage: boolean | null;
  description: string;
  photos: File[];
};

type PhysicalConditionStepProps = {
  value: PhysicalConditionInformation;
  onChange: (value: PhysicalConditionInformation) => void;
};

export function PhysicalConditionStep({
  value,
  onChange,
}: PhysicalConditionStepProps) {
  const [photoError, setPhotoError] = useState<string | null>(null);

  function updateField<Field extends keyof PhysicalConditionInformation>(
    field: Field,
    nextValue: PhysicalConditionInformation[Field],
  ) {
    onChange({
      ...value,
      [field]: nextValue,
    });
  }

  function handlePhotosChange(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.currentTarget.value = "";

    if (selectedFiles.length === 0) {
      return;
    }

    const validImageFiles = selectedFiles.filter((file) =>
      ["image/jpeg", "image/png", "image/webp"].includes(file.type),
    );

    if (validImageFiles.length !== selectedFiles.length) {
      setPhotoError("Solo se permiten fotografías JPG, PNG o WebP.");
      return;
    }

    const currentPhotoKeys = new Set(
      value.photos.map((photo) => getFileKey(photo)),
    );

    const newPhotos = validImageFiles.filter(
      (photo) => !currentPhotoKeys.has(getFileKey(photo)),
    );

    const availableSpaces = MAX_RECEPTION_PHOTOS - value.photos.length;

    if (availableSpaces <= 0) {
      setPhotoError(`Solo puedes agregar ${MAX_RECEPTION_PHOTOS} fotografías.`);
      return;
    }

    const photosToAdd = newPhotos.slice(0, availableSpaces);

    onChange({
      ...value,
      photos: [...value.photos, ...photosToAdd],
    });

    if (newPhotos.length > availableSpaces) {
      setPhotoError(
        `Se agregaron únicamente ${availableSpaces} fotografías para respetar el límite de ${MAX_RECEPTION_PHOTOS}.`,
      );
    } else {
      setPhotoError(null);
    }
  }

  function removePhoto(photoToRemove: File) {
    updateField(
      "photos",
      value.photos.filter(
        (photo) => getFileKey(photo) !== getFileKey(photoToRemove),
      ),
    );

    setPhotoError(null);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <header className="flex items-start gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
            <Camera aria-hidden="true" className="size-6" strokeWidth={1.8} />
          </div>

          <div>
            <h2 className="text-xl font-semibold text-slate-950">
              Estado físico del equipo
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Registra cómo se recibe físicamente el equipo antes de enviarlo al
              taller.
            </p>
          </div>
        </header>

        <fieldset className="mt-7">
          <legend className="text-sm font-semibold text-slate-700">
            ¿El equipo presenta daños visibles?
            <span className="ml-1 text-red-500">*</span>
          </legend>

          <div className="mt-3 flex gap-3">
            <DamageOption
              label="Sí, presenta daños"
              selected={value.hasVisibleDamage === true}
              onSelect={() => updateField("hasVisibleDamage", true)}
            />

            <DamageOption
              label="No presenta daños"
              selected={value.hasVisibleDamage === false}
              onSelect={() => updateField("hasVisibleDamage", false)}
            />
          </div>
        </fieldset>

        <label className="mt-6 block">
          <span className="text-sm font-semibold text-slate-700">
            Descripción del estado físico
            <span className="ml-1 text-red-500">*</span>
          </span>

          <textarea
            name="physicalConditionDescription"
            value={value.description}
            onChange={(event) => updateField("description", event.target.value)}
            required
            rows={4}
            maxLength={1_000}
            placeholder={
              value.hasVisibleDamage
                ? "Describe golpes, rayones, piezas rotas, humedad u otros daños visibles."
                : "Describe el estado general del equipo al momento de recibirlo."
            }
            className="mt-2 w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
          />

          <span className="mt-1 block text-right text-xs text-slate-400">
            {value.description.length}/1000
          </span>
        </label>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">
              Fotografías de recepción
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Agrega hasta {MAX_RECEPTION_PHOTOS} fotografías del estado en que
              se recibe el equipo.
            </p>
          </div>

          <span className="shrink-0 text-sm font-semibold text-slate-500">
            {value.photos.length}/{MAX_RECEPTION_PHOTOS}
          </span>
        </header>

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {value.photos.map((photo, index) => (
            <PhotoPreview
              key={getFileKey(photo)}
              photo={photo}
              index={index}
              onRemove={() => removePhoto(photo)}
            />
          ))}

          {value.photos.length < MAX_RECEPTION_PHOTOS && (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-center transition hover:border-blue-400 hover:bg-blue-50">
              <ImagePlus
                aria-hidden="true"
                className="size-7 text-slate-400"
                strokeWidth={1.8}
              />

              <span className="mt-3 text-sm font-semibold text-slate-700">
                Agregar fotografías
              </span>

              <span className="mt-1 px-3 text-xs text-slate-500">
                JPG, PNG o WebP
              </span>

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handlePhotosChange}
                className="sr-only"
              />
            </label>
          )}
        </div>

        {photoError && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
          >
            {photoError}
          </p>
        )}
      </section>
    </div>
  );
}

type DamageOptionProps = {
  label: string;
  selected: boolean;
  onSelect: () => void;
};

function DamageOption({ label, selected, onSelect }: DamageOptionProps) {
  return (
    <label
      className={`cursor-pointer rounded-lg border px-4 py-3 text-sm font-semibold transition ${
        selected
          ? "border-blue-600 bg-blue-50 text-blue-700"
          : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
      }`}
    >
      <input
        type="radio"
        name="hasVisibleDamage"
        checked={selected}
        onChange={onSelect}
        className="sr-only"
      />

      {label}
    </label>
  );
}

type PhotoPreviewProps = {
  photo: File;
  index: number;
  onRemove: () => void;
};

function PhotoPreview({ photo, index, onRemove }: PhotoPreviewProps) {
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const image = imageRef.current;

    if (!image) {
      return;
    }

    const previewUrl = URL.createObjectURL(photo);
    image.src = previewUrl;

    return () => {
      image.removeAttribute("src");
      URL.revokeObjectURL(previewUrl);
    };
  }, [photo]);

  return (
    <div className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imageRef}
        alt={`Fotografía de recepción ${index + 1}`}
        className="h-full w-full object-cover"
      />

      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-slate-950/65 px-3 py-2">
        <span className="text-xs font-semibold text-white">
          Foto {index + 1}
        </span>

        <button
          type="button"
          onClick={onRemove}
          aria-label={`Eliminar fotografía ${index + 1}`}
          className="grid size-8 place-items-center rounded-lg text-white transition hover:bg-white/20"
        >
          <Trash2 aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}

function getFileKey(file: File) {
  return `${file.name}-${file.size}-${file.lastModified}`;
}
