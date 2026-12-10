import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { env, isProd } from "../env.js";
import { AppError } from "./errors.js";

const hasCloudinary = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
);

// Tests must not touch the real Cloudinary account, so they always use local
// disk even when production credentials are present in the environment.
const useCloudinary = hasCloudinary && env.NODE_ENV !== "test";
const uploadsDir = path.resolve(process.cwd(), "uploads");

const extensionFor = (mime: string) => {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
};

function configureCloudinary() {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
}

export async function storeImage(buffer: Buffer, mimetype: string, organizationId: string) {
  if (useCloudinary) {
    configureCloudinary();

    return new Promise<string>((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        { folder: `mela/${organizationId}`, resource_type: "image" },
        (error, result) => {
          if (error || !result) return reject(error ?? new Error("Upload failed"));
          resolve(result.secure_url);
        },
      );
      upload.end(buffer);
    });
  }

  if (isProd) {
    throw new AppError(503, "Image uploads are not configured on this server");
  }

  await mkdir(uploadsDir, { recursive: true });
  const filename = `${organizationId}-${Date.now()}-${randomBytes(6).toString("hex")}.${extensionFor(mimetype)}`;
  await writeFile(path.join(uploadsDir, filename), buffer);
  return `${env.WEB_URL}/api/uploads/static/${filename}`;
}

/**
 * Cloudinary public id for one of this organisation's uploads, or null when the
 * URL is not ours. The folder check stops one organisation from deleting
 * another organisation's image by passing its URL to the API.
 */
export function cloudinaryPublicId(url: string, organizationId: string) {
  if (!useCloudinary) return null;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  if (parsed.hostname !== "res.cloudinary.com") return null;

  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parts[0] !== env.CLOUDINARY_CLOUD_NAME) return null;

  const uploadAt = parts.indexOf("upload", 1);
  if (uploadAt === -1) return null;

  const rest = parts.slice(uploadAt + 1).filter((part) => !/^v\d+$/.test(part));
  if (!rest.length) return null;

  const publicId = rest.join("/").replace(/\.[a-z0-9]+$/i, "");
  return publicId.startsWith(`mela/${organizationId}/`) ? publicId : null;
}

/** File name for one of the local development uploads, or null when it is not. */
export function localUploadFilename(url: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  const prefix = "/api/uploads/static/";
  if (!parsed.pathname.startsWith(prefix)) return null;

  const filename = path.basename(parsed.pathname);
  return /^[\w.-]+$/.test(filename) && filename !== "." && filename !== ".." ? filename : null;
}

/**
 * Best-effort removal of an image this organisation uploaded. Safe to call with
 * an empty value, a URL from another organisation, or a URL that is already
 * gone; it simply does nothing in those cases.
 */
export async function deleteImage(url: string | null | undefined, organizationId: string) {
  if (!url) return false;

  const publicId = cloudinaryPublicId(url, organizationId);
  if (publicId) {
    configureCloudinary();
    await cloudinary.uploader
      .destroy(publicId, { resource_type: "image", invalidate: true })
      .catch(() => undefined);
    return true;
  }

  if (isProd) return false;

  const filename = localUploadFilename(url);
  if (!filename || !filename.startsWith(`${organizationId}-`)) return false;

  const target = path.join(uploadsDir, filename);
  if (!target.startsWith(uploadsDir + path.sep)) return false;

  await unlink(target).catch(() => undefined);
  return true;
}
