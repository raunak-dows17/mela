import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { v2 as cloudinary } from "cloudinary";
import { env, isProd } from "../env.js";
import { AppError } from "./errors.js";

const hasCloudinary = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
);

const extensionFor = (mime: string) => {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
};

export async function storeImage(buffer: Buffer, mimetype: string, organizationId: string) {
  if (hasCloudinary) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
    });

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

  const dir = path.resolve(process.cwd(), "uploads");
  await mkdir(dir, { recursive: true });
  const filename = `${Date.now()}-${randomBytes(6).toString("hex")}.${extensionFor(mimetype)}`;
  await writeFile(path.join(dir, filename), buffer);
  return `${env.WEB_URL}/api/uploads/static/${filename}`;
}
