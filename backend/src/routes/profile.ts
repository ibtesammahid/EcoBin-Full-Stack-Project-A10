import { Router } from "express";
import type { ObjectId } from "mongodb";
import { authenticate, authenticatedUserId, requireRole, userIdFilter } from "../auth/jwt.js";
import { connectDatabase } from "../db.js";
import { cloudinaryImageUrl } from "../cloudinary.js";
import { roles } from "../domain.js";
import { InputError } from "../http/errors.js";
import { objectFields } from "../http/validation.js";

export function profileChanges(input: unknown) {
  const body = objectFields(input, ["name", "phone", "image"]);
  const changes: { name?: string; phone?: string; image?: string | null } = {};
  if (!Object.keys(body).length) throw new InputError("body", "Supply at least one profile change.");
  if ("name" in body) {
    if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 100) {
      throw new InputError("name", "Enter a name of 2 to 100 characters.");
    }
    changes.name = body.name.trim();
  }
  if ("phone" in body) {
    if (typeof body.phone !== "string" || !/^\+?[\d ()-]{7,24}$/.test(body.phone) || !/^\d{7,15}$/.test(body.phone.replace(/\D/g, ""))) {
      throw new InputError("phone", "Enter a phone number with 7 to 15 digits.");
    }
    changes.phone = body.phone.trim();
  }
  if ("image" in body) {
    if (body.image !== null && !cloudinaryImageUrl(body.image)) throw new InputError("image", "Choose an uploaded Cloudinary avatar.");
    changes.image = body.image;
  }
  return changes;
}

export const profileRouter = Router();
profileRouter.use("/me", authenticate, requireRole(...roles));
const projection = { _id: 0, name: 1, email: 1, phone: 1, image: 1, role: 1 };

profileRouter.route("/me")
  .get(async (req, res) => {
    const { db } = await connectDatabase();
    const user = await db.collection<{ _id: string | ObjectId }>("user").findOne(
      { ...userIdFilter(authenticatedUserId(req)), isActive: true }, { projection },
    );
    res.set("Cache-Control", "no-store").status(user ? 200 : 404).json(user ?? { error: { code: "NOT_FOUND", message: "Profile unavailable." } });
  })
  .patch(async (req, res) => {
    const changes = profileChanges(req.body);
    const { db } = await connectDatabase();
    const id = authenticatedUserId(req);
    if (changes.image && !await db.collection("imageUploads").findOne({ userId: id, url: changes.image })) {
      throw new InputError("image", "Choose an avatar uploaded from this account.");
    }
    const user = await db.collection<{ _id: string | ObjectId; updatedAt: Date }>("user").findOneAndUpdate(
      { ...userIdFilter(id), isActive: true }, { $set: { ...changes, updatedAt: new Date() } },
      { returnDocument: "after", projection },
    );
    res.set("Cache-Control", "no-store").status(user ? 200 : 404).json(user ?? { error: { code: "NOT_FOUND", message: "Profile unavailable." } });
  });
