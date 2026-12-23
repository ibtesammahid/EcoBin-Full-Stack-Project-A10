import express from "express";
import { createHash } from "node:crypto";
import { authenticate, authenticatedUserId, requireRole } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { roles } from "../domain.js";
import { cloudinaryImageUrl } from "../cloudinary.js";
import { InputError } from "../http/errors.js";

export const uploadRouter = express.Router();
const types = ["image/png", "image/jpeg", "image/webp"];

function uploadLog(event: string, details: Record<string, unknown>) {
  // Server-side diagnostic for Vercel Runtime Logs. Never log credentials/signatures/tokens/raw responses/images.
  console.error("[upload-image]", event, details);
}

function envState(value: string | undefined) {
  if (value === undefined) return "missing";
  if (value === "") return "empty";
  if (value.trim() !== value) return "present_with_surrounding_whitespace";
  const trimmed = value.trim();
  const quoted =
    (trimmed.startsWith("\"") && trimmed.endsWith("\"")) || (trimmed.startsWith("'") && trimmed.endsWith("'"));
  if (quoted) return "present_wrapped_in_quotes";
  return "present";
}

function normalizeEnvValue(value: string | undefined) {
  const trimmed = (value ?? "").trim();
  if ((trimmed.startsWith("\"") && trimmed.endsWith("\"")) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function sanitizedCloudinaryReason(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const error = (payload as { error?: unknown }).error;
  if (!error || typeof error !== "object") return null;
  const message = (error as { message?: unknown }).message;
  if (typeof message !== "string") return null;
  const clean = message.replace(/\s+/g, " ").trim().slice(0, 120);
  if (!clean) return null;
  // Keep only coarse, safe reason categories/text; avoid leaking secrets/tokens/signatures.
  return clean.replace(/[A-Za-z0-9_-]{24,}/g, "[redacted]");
}

export function matchesImage(bytes: Buffer, type: string) {
  if (type === "image/png") return bytes.length >= 33 &&
    bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) && bytes.toString("ascii", 12, 16) === "IHDR";
  if (type === "image/jpeg") return bytes.length > 4 && bytes[0] === 255 && bytes[1] === 216 &&
    bytes[2] === 255 && bytes.at(-2) === 255 && bytes.at(-1) === 217;
  return type === "image/webp" && bytes.length >= 20 && bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP" && ["VP8 ", "VP8L", "VP8X"].includes(bytes.toString("ascii", 12, 16));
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

  let result: Response;
  try {
    result = await send(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
      method: "POST", body: form, redirect: "error", signal: AbortSignal.timeout(30000),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "UnknownError";
    const kind = name === "TimeoutError" || name === "AbortError" ? "timeout" : "network_failure";
    uploadLog("cloudinary_request_failed", { kind, name });
    throw new Error(kind === "timeout" ? "Upload timed out" : "Upload network failure");
  }

  let payload: unknown = null;
  try {
    payload = await result.json();
  } catch {
    payload = null;
  }

  if (!result.ok) {
    const reason = sanitizedCloudinaryReason(payload);
    const reasonText = (reason ?? "").toLowerCase();
    const kind =
      result.status === 401 || result.status === 403 || reasonText.includes("api_key") || reasonText.includes("signature")
        ? "signature_or_credentials_rejected"
        : reasonText.includes("timestamp") || reasonText.includes("stale")
          ? "timestamp_rejected"
          : "upload_rejected";
    uploadLog("cloudinary_upload_rejected", { status: result.status, kind, reason });
    throw new Error("Upload rejected");
  }

  const url: unknown = (payload as { secure_url?: unknown } | null)?.secure_url;
  if (!cloudinaryImageUrl(url, cloudName)) {
    uploadLog("cloudinary_secure_url_invalid", {
      status: result.status,
      hasSecureUrl: typeof url === "string",
      secureUrlProtocol: typeof url === "string" && URL.canParse(url) ? new URL(url).protocol : null,
      secureUrlHost: typeof url === "string" && URL.canParse(url) ? new URL(url).hostname : null,
    });
    throw new Error("Missing hosted image");
  }
  return url as string;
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
    const { CLOUDINARY_CLOUD_NAME: rawCloudName, CLOUDINARY_API_KEY: rawApiKey, CLOUDINARY_API_SECRET: rawApiSecret } = process.env;
    const cloudName = normalizeEnvValue(rawCloudName);
    const apiKey = normalizeEnvValue(rawApiKey);
    const apiSecret = normalizeEnvValue(rawApiSecret);
    if (!cloudName || !apiKey || !apiSecret) {
      uploadLog("cloudinary_env_missing", {
        cloudName: envState(rawCloudName),
        apiKey: envState(rawApiKey),
        apiSecret: envState(rawApiSecret),
      });
      res.status(503).json({ error: { code: "UPLOAD_UNAVAILABLE", message: "Image hosting is unavailable." } });
      return;
    }
    if (rawCloudName !== cloudName || rawApiKey !== apiKey || rawApiSecret !== apiSecret) {
      // Presence only; values are never logged.
      uploadLog("cloudinary_env_whitespace_trimmed", {
        cloudName: envState(rawCloudName),
        apiKey: envState(rawApiKey),
        apiSecret: envState(rawApiSecret),
      });
    }
    let url: string;
    try {
      url = await forwardImage(req.body, type, { cloudName, apiKey, apiSecret });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown";
      uploadLog("upload_failed", { reason });
      res.status(502).json({ error: { code: "UPLOAD_FAILED", message: "Image hosting failed. Please retry." } });
      return;
    }
    const { db } = await connectDatabase();
    await db.collection("imageUploads").insertOne({ userId: authenticatedUserId(req), url, provider: "cloudinary", createdAt: new Date() });
    res.status(201).json({ url });
  });
