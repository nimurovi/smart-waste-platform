// Reserve headroom below the platform limit for the browser's multipart boundaries.
const maxBody = 4_200_000;
const maxFile = 5 * 1024 * 1024;
const supported = new Set(["image/jpeg", "image/png", "image/webp"]);

export class UploadProblem extends Error {
  constructor(public readonly status: 413 | 415) {
    super(status === 413 ? "Choose smaller photos." : "Choose a valid JPEG, PNG or WebP image.");
  }
}

async function validate(file: File) {
  if (file.size > maxFile) throw new UploadProblem(413);
  if (!supported.has(file.type) || file.size < 12) throw new UploadProblem(415);
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const has = (prefix: number[], offset = 0) => prefix.every((v, i) => bytes[offset + i] === v);
  const matches = file.type === "image/jpeg" ? has([255, 216, 255])
    : file.type === "image/png" ? has([137, 80, 78, 71, 13, 10, 26, 10])
    : has([82, 73, 70, 70]) && has([87, 69, 66, 80], 8);
  if (!matches) throw new UploadProblem(415);
}

// Reuse identical bytes if the same selection has to be submitted again.
const cache = new WeakMap<File, { budget: number; file: File }>();

async function compact(file: File, budget: number): Promise<File> {
  const previous = cache.get(file);
  if (previous?.budget === budget) return previous.file;
  let bitmap: ImageBitmap | undefined;
  const canvas = document.createElement("canvas");
  try {
    bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    if (!width || !height) throw new UploadProblem(415);
    const context = canvas.getContext("2d");
    if (!context) throw new UploadProblem(413);
    const target = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
    let scale = Math.min(1, 3072 / Math.max(width, height));
    for (let i = 0; i < 8; i++) {
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, target, Math.max(0.75, 0.92 - 0.045 * i)),
      );
      if (!blob?.size || !supported.has(blob.type)) throw new UploadProblem(413);
      if (blob.size <= budget) {
        const suffix = blob.type === "image/jpeg" ? "jpg" : blob.type.split("/")[1];
        const copy = new File([blob], "photo." + suffix, {
          type: blob.type, lastModified: file.lastModified,
        });
        cache.set(file, { budget, file: copy });
        return copy;
      }
      scale *= Math.min(0.85, Math.sqrt(budget / blob.size) * 0.95);
    }
    throw new UploadProblem(413);
  } catch (error) {
    if (error instanceof UploadProblem) throw error;
    throw new UploadProblem(415);
  } finally {
    bitmap?.close();
    canvas.width = canvas.height = 0;
  }
}

async function fits(form: FormData) {
  // Serialize locally without contacting a server. Include text and multipart overhead.
  return (await new Response(form).blob()).size <= maxBody;
}

export async function fitUpload(form: FormData): Promise<FormData> {
  const entries = Array.from(form.entries());
  const images: { index: number; file: File }[] = [];
  let photoBytes = 0;
  let textBytes = 0;
  for (const [index, [, value]] of entries.entries()) {
    if (typeof value === "string") {
      textBytes += new Blob([value]).size;
    } else {
      await validate(value);
      photoBytes += value.size;
      images.push({ index, file: value });
    }
  }
  if (images.length > 10 || textBytes > maxBody) throw new UploadProblem(413);
  if (photoBytes + textBytes <= maxBody && await fits(form)) return form;

  // Budget small images first. Decode only one large photo at a time. Keep field
  // names, category IDs, repeated text fields and the original submission ID.
  let remaining = 4_000_000 - textBytes;
  if (remaining <= 0 || !images.length) throw new UploadProblem(413);
  images.sort((a, b) => a.file.size - b.file.size);
  const copies = new Map<number, File>();
  for (const [i, { index, file }] of images.entries()) {
    const budget = Math.floor(remaining / (images.length - i));
    if (budget < 1) throw new UploadProblem(413);
    const output = file.size <= budget ? file : await compact(file, budget);
    copies.set(index, output);
    remaining -= output.size;
  }
  const result = new FormData();
  for (const [index, [name, original]] of entries.entries()) {
    result.append(name, copies.get(index) ?? original);
  }
  if (!(await fits(result))) throw new UploadProblem(413);
  return result;
}
