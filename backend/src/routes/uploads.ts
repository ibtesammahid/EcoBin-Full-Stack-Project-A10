import express from "express";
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

export function hostedImage(value: unknown): value is string {
  if (typeof value !== "string" || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && url.hostname === "i.ibb.co" &&
    !url.username && !url.password && !url.port && url.pathname.length > 1;
}

export async function forwardImage(bytes: Buffer, type: string, key: string, send = fetch) {
  const form = new FormData();
  form.set("key", key);
  form.set("image", new Blob([new Uint8Array(bytes)], { type }), `image.${type.slice(6)}`);
  const result = await send("https://api.imgbb.com/1/upload", {
    method: "POST", body: form, redirect: "error", signal: AbortSignal.timeout(30000),
  });
  if (!result.ok) throw new Error("Upload rejected");
  const payload = await result.json();
  if (payload?.success !== true || !hostedImage(payload.data?.url)) throw new Error("Missing hosted image");
  return payload.data.url as string;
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
    const key = process.env.IMGBB_API_KEY;
    if (!key) {
      res.status(503).json({ error: { code: "UPLOAD_UNAVAILABLE", message: "Image hosting is unavailable." } });
      return;
    }
    let url: string;
    try {
      url = await forwardImage(req.body, type, key);
    } catch {
      res.status(502).json({ error: { code: "UPLOAD_FAILED", message: "Image hosting failed. Please retry." } });
      return;
    }
    const { db } = await connectDatabase();
    await db.collection("imageUploads").insertOne({ userId: authenticatedUserId(req), url, createdAt: new Date() });
    res.status(201).json({ url });
  });
