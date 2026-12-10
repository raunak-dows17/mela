import { Router } from "express";
import multer from "multer";
import { requireOrg, requireAuth } from "../../middleware/require-auth.js";
import { badRequest } from "../../lib/errors.js";
import { deleteImage, storeImage } from "../../lib/storage.js";

export const uploadsRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.mimetype)) {
      cb(badRequest("Upload a JPEG, PNG or WebP image"));
      return;
    }
    cb(null, true);
  },
});

uploadsRouter.post("/", requireAuth, (req, res, next) => {
  upload.single("file")(req, res, (error) => {
    if (error) return next(badRequest(error.message));
    next();
  });
}, async (req, res) => {
  const file = req.file;
  if (!file) throw badRequest("Choose an image to upload");

  const url = await storeImage(file.buffer, file.mimetype, requireOrg(req).id);
  res.status(201).json({ url });
});

// Called when a form gives up on an upload it never saved, for example because
// creating the event failed after the image was sent.
uploadsRouter.delete("/", requireAuth, async (req, res) => {
  const { url } = (req.body ?? {}) as { url?: unknown };
  if (typeof url !== "string" || !url) throw badRequest("Choose an image to remove");

  await deleteImage(url, requireOrg(req).id);
  res.json({ ok: true });
});
