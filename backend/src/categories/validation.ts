import { objectFields } from "../http/validation.js";
import { InputError } from "../http/errors.js";
import type { Category } from "../domain.js";

export const categoryFields = ["name", "description", "image", "examples", "pricePerKg", "isActive"] as const;

export function imgBBImageUrl(value: unknown): value is string {
  if (typeof value !== "string" || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && url.hostname === "i.ibb.co" && !url.username && !url.password && !url.port &&
    url.pathname.split("/").filter(Boolean).length >= 2 && !url.hash;
}

export function validateCategory(input: unknown): Omit<Category, "createdAt" | "updatedAt"> {
  const fields = objectFields(input, categoryFields);
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  if (name.length < 2 || name.length > 80) throw new InputError("name", "Name must be 2 to 80 characters.");

  const description = typeof fields.description === "string" ? fields.description.trim() : "";
  if (!description || description.length > 1000) throw new InputError("description", "Description is required and must be at most 1000 characters.");

  if (!imgBBImageUrl(fields.image)) throw new InputError("image", "Upload a valid ImgBB image before saving.");

  if (!Array.isArray(fields.examples) || fields.examples.length < 1 || fields.examples.length > 12) {
    throw new InputError("examples", "Add between 1 and 12 accepted examples.");
  }
  const examples = fields.examples.map((example, index) => {
    if (typeof example !== "string" || !example.trim() || example.trim().length > 100) {
      throw new InputError(`examples.${index}`, "Each example must be 1 to 100 characters.");
    }
    return example.trim();
  });

  if (typeof fields.pricePerKg !== "number" || !Number.isFinite(fields.pricePerKg) || fields.pricePerKg < 0) {
    throw new InputError("pricePerKg", "Price per kg must be a nonnegative finite number.");
  }
  if (typeof fields.isActive !== "boolean") throw new InputError("isActive", "Choose whether the category is active.");

  return { name, description, image: fields.image, examples, pricePerKg: fields.pricePerKg, isActive: fields.isActive };
}

export function validateCategoryPatch(input: unknown) {
  const fields = objectFields(input, ["isActive"]);
  if (typeof fields.isActive !== "boolean") throw new InputError("isActive", "Choose whether the category is active.");
  return { isActive: fields.isActive };
}

export function categorySearch(value: unknown) {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > 100) throw new InputError("q", "Search must be at most 100 characters.");
  return value.trim();
}

export function positiveInteger(value: unknown, field: string, defaultValue: number, max: number) {
  if (value === undefined) return defaultValue;
  if (typeof value !== "string" || !/^\d+$/.test(value)) throw new InputError(field, `Use a positive integer for ${field}.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) throw new InputError(field, `${field} must be between 1 and ${max}.`);
  return parsed;
}

export function categoryStatus(value: unknown): "all" | "active" | "inactive" {
  if (value === undefined) return "all";
  if (value !== "all" && value !== "active" && value !== "inactive") {
    throw new InputError("status", "Use all, active or inactive.");
  }
  return value;
}
