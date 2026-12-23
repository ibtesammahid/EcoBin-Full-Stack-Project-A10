import { dashboardPath } from "./dashboard-path.ts";

export interface PublicCategory {
  id: string;
  name: string;
  description: string;
  image: string;
  examples: string[];
  pricePerKg: number;
  isActive: boolean;
}

export interface PublicArea {
  id: string;
  name: string;
  city: string;
  description: string;
  isActive: boolean;
}

export interface ParsedCatalog<T> {
  items: T[];
  total: number | null;
  error: string | null;
}

export const publicNavigation = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/services", label: "Services" },
  { href: "/waste-categories", label: "Waste categories" },
] as const;

export const legalLinks = [
  { href: "/privacy-policy", label: "Privacy policy" },
  { href: "/terms", label: "Terms" },
] as const;

export const exploreHref = "/services";

export const processSteps = [
  { title: "Request", description: "Choose your materials, area and preferred pickup slot in a few steps." },
  { title: "Approval", description: "An operator reviews the request and confirms the collection details." },
  { title: "Pickup", description: "The assigned operator collects the materials from your address." },
  { title: "Payment", description: "Review the final weight and pay securely once the collection is complete." },
  { title: "Recycling", description: "Collected materials are routed to a recycling center for responsible recovery." },
] as const;

function safeImage(value: unknown) {
  if (typeof value !== "string" || !URL.canParse(value)) return "";
  const url = new URL(value);
  return url.protocol === "https:" && url.hostname && !url.username && !url.password ? url.href : "";
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function parsePublicCategories(payload: unknown): ParsedCatalog<PublicCategory> {
  if (!payload || typeof payload !== "object" || !("categories" in payload) || !Array.isArray(payload.categories)) {
    return { items: [], total: null, error: "The category service returned an invalid response." };
  }
  const items: PublicCategory[] = [];
  for (const value of payload.categories) {
    if (!value || typeof value !== "object") continue;
    const record = value as Record<string, unknown>;
    if (record.isActive !== true) continue;
    const name = text(record.name, 100);
    const description = text(record.description, 1000);
    const pricePerKg = typeof record.pricePerKg === "number" && Number.isFinite(record.pricePerKg) && record.pricePerKg >= 0
      ? record.pricePerKg : null;
    if (typeof record.id !== "string" || !record.id || !name || !description || pricePerKg === null) continue;
    items.push({
      id: record.id,
      name,
      description,
      image: safeImage(record.image),
      examples: Array.isArray(record.examples)
        ? record.examples.filter((example): example is string => typeof example === "string" && !!example.trim()).slice(0, 12)
        : [],
      pricePerKg,
      isActive: true,
    });
  }
  const total = "total" in payload && typeof payload.total === "number" && Number.isFinite(payload.total) && payload.total >= 0
    ? payload.total
    : null;
  return { items, total, error: null };
}

export function parseActiveAreas(payload: unknown): ParsedCatalog<PublicArea> {
  if (!payload || typeof payload !== "object" || !("areas" in payload) || !Array.isArray(payload.areas)) {
    return { items: [], total: null, error: "The area service returned an invalid response." };
  }
  const items: PublicArea[] = [];
  for (const value of payload.areas) {
    if (!value || typeof value !== "object") continue;
    const record = value as Record<string, unknown>;
    if (record.isActive !== true) continue;
    const name = text(record.name, 80);
    if (typeof record.id !== "string" || !record.id || !name) continue;
    items.push({ id: record.id, name, city: text(record.city, 100), description: text(record.description, 300), isActive: true });
  }
  const total = "total" in payload && typeof payload.total === "number" && Number.isFinite(payload.total) && payload.total >= 0
    ? payload.total
    : null;
  return { items, total, error: null };
}

export function pickupHref(role: unknown) {
  if (role === "CUSTOMER") return "/dashboard/request-pickup";
  if (role === "OPERATOR" || role === "ADMIN") return dashboardPath(role);
  return "/login";
}

export function formatPrice(pricePerKg: number) {
  return `$${pricePerKg.toFixed(2)} / kg`;
}
