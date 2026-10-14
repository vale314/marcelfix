// Se ejecuta desde el selector de archivos, dentro del navegador.
export async function prepareWorkshopRepairPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size === 0 || file.size > 20 * 1024 * 1024) {
    throw new Error("Selecciona una fotografía de hasta 20 MB.");
  }
  let source: ImageBitmap | HTMLImageElement;
  let objectUrl: string | null = null;
  try {
    if (typeof createImageBitmap === "function") {
      source = await createImageBitmap(file);
    } else {
      objectUrl = URL.createObjectURL(file);
      source = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("No fue posible leer la fotografía. Usa JPG, PNG o WebP."));
        image.src = objectUrl!;
      });
    }
    try {
      const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
      const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
      if (!width || !height || width * height > 80_000_000) throw new Error("La fotografía tiene dimensiones no admitidas.");
      for (const dimension of [1600, 1200]) {
        const scale = Math.min(1, dimension / Math.max(width, height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("No fue posible preparar la fotografía.");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.86, 0.72, 0.56]) {
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
          if (blob && blob.size > 0 && blob.size <= 750_000) return new File([blob], "evidencia.jpg", { type: "image/jpeg" });
        }
      }
      throw new Error("No fue posible reducir la fotografía. Selecciona otra imagen.");
    } finally {
      if ("close" in source) source.close();
    }
  } catch (error) {
    if (error instanceof Error && !(error instanceof DOMException)) throw error;
    throw new Error("No fue posible leer la fotografía. Usa JPG, PNG o WebP.");
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
