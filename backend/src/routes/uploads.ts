import express from "express";
import { createHash } from "node:crypto";
import { authenticate, authenticatedUserId, requireRole } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { roles } from "../domain.js";
import { InputError } from "../http/errors.js";

export const uploadRouter = express.Router();
const types = ["image/png", "image/jpeg", "image/webp"];

export function matchesImage(bytes: Buffer, type: string) {
  if (type === "image/png") return bytes.length >= 33 &&
    bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) && bytes.toString("ascii", 12, 16) === "IHDR";
  if (type === "image/jpeg") return bytes.length > 4 && bytes[0] === 255 && bytes[1] === 216 &&
    bytes[2] === 255 && bytes.at(-2) === 255 && bytes.at(-1) === 217;
  return type === "image/webp" && bytes.length >= 20 && bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP" && ["VP8 ", "VP8L", "VP8X"].includes(bytes.toString("ascii", 12, 16));
}

function imageUrl(value: unknown): URL | null {
  if (typeof value !== "string" || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password && !url.port && url.pathname.length > 1 ? url : null;
}

function cloudinaryImage(url: URL, cloudName: string | undefined) {
  return !!cloudName && url.hostname === "res.cloudinary.com" && url.pathname.startsWith(`/${cloudName}/image/upload/`) &&
    !url.pathname.endsWith("/");
}

export function isCloudinaryUpload(value: unknown): value is string {
  const url = imageUrl(value);
  return !!url && cloudinaryImage(url, process.env.CLOUDINARY_CLOUD_NAME);
}

export function hostedImage(value: unknown): value is string {
  const url = imageUrl(value);
  // Profiles can still reference earlier uploads recorded for this user.
  return !!url && (url.hostname === "i.ibb.co" || cloudinaryImage(url, process.env.CLOUDINARY_CLOUD_NAME));
}

export async function forwardImgBBImage(bytes: Buffer, type: string, apiKey: string, send = fetch) {
  const form = new FormData();
  form.set("key", apiKey);
  form.set("image", new Blob([new Uint8Array(bytes)], { type }), `image.${type.slice(6)}`);
  const result = await send("https://api.imgbb.com/1/upload", {
    method: "POST", body: form, redirect: "error", signal: AbortSignal.timeout(30000),
  });
  if (!result.ok) throw new Error("Upload rejected");
  const payload = await result.json();
  const url = imageUrl(payload?.data?.url);
  if (url?.hostname !== "i.ibb.co") throw new Error("Missing ImgBB image");
  return url.href;
}

interface CloudinaryCredentials { cloudName: string; apiKey: string; apiSecret: string }

export async function forwardImage(bytes: Buffer, type: string, credentials: CloudinaryCredentials, send = fetch) {
  const { cloudName, apiKey, apiSecret } = credentials;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const form = new FormData();
  form.set("api_key", apiKey);
  form.set("timestamp", timestamp);
  form.set("signature", createHash("sha256").update(`timestamp=${timestamp}${apiSecret}`).digest("hex"));
  form.set("file", new Blob([new Uint8Array(bytes)], { type }), `image.${type.slice(6)}`);
  const result = await send(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: "POST", body: form, redirect: "error", signal: AbortSignal.timeout(30000),
  });
  if (!result.ok) throw new Error("Upload rejected");
  const payload = await result.json();
  const url = imageUrl(payload?.secure_url);
  if (!url || !cloudinaryImage(url, cloudName)) throw new Error("Missing hosted image");
  return url.href;
}

uploadRouter.post("/image", authenticate, requireRole(...roles),
  express.raw({ type: types, limit: "5mb", inflate: false }), async (req, res) => {
    const type = req.is(types);
    if (!type) {
      res.status(415).json({ error: { code: "UNSUPPORTED_IMAGE", message: "Choose a JPEG, PNG or WebP image." } });
      return;
    }
    if (!Buffer.isBuffer(req.body) || !matchesImage(req.body, type)) {
      throw new InputError("image", "The file does not match its image type.");
    }
    const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
    if (!cloudName || !apiKey || !apiSecret) {
      res.status(503).json({ error: { code: "UPLOAD_UNAVAILABLE", message: "Image hosting is unavailable." } });
      return;
    }
    let url: string;
    try {
      url = await forwardImage(req.body, type, { cloudName, apiKey, apiSecret });
    } catch {
      res.status(502).json({ error: { code: "UPLOAD_FAILED", message: "Image hosting failed. Please retry." } });
      return;
    }
    const { db } = await connectDatabase();
    await db.collection("imageUploads").insertOne({ userId: authenticatedUserId(req), url, createdAt: new Date() });
    res.status(201).json({ url });
  });

uploadRouter.post("/imgbb", authenticate, requireRole("ADMIN"),
  express.raw({ type: types, limit: "5mb", inflate: false }), async (req, res) => {
    const type = req.is(types);
    if (!type) {
      res.status(415).json({ error: { code: "UNSUPPORTED_IMAGE", message: "Choose a JPEG, PNG or WebP image." } });
      return;
    }
    if (!Buffer.isBuffer(req.body) || !matchesImage(req.body, type)) {
      throw new InputError("image", "The file does not match its image type.");
    }
    const apiKey = process.env.IMGBB_API_KEY;
    if (!apiKey) {
      res.status(503).json({ error: { code: "UPLOAD_UNAVAILABLE", message: "ImgBB image hosting is not configured." } });
      return;
    }
    let url: string;
    try {
      url = await forwardImgBBImage(req.body, type, apiKey);
    } catch {
      res.status(502).json({ error: { code: "UPLOAD_FAILED", message: "ImgBB image upload failed. Please retry." } });
      return;
    }
    const { db } = await connectDatabase();
    await db.collection("imageUploads").insertOne({ userId: authenticatedUserId(req), url, provider: "imgbb", createdAt: new Date() });
    res.status(201).json({ url });
  });
