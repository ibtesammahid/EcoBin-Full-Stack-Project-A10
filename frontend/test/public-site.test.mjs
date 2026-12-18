import assert from "node:assert/strict";
import { test } from "node:test";
import {
  exploreHref,
  formatPrice,
  legalLinks,
  parseActiveAreas,
  parsePublicCategories,
  pickupHref,
  processSteps,
  publicNavigation,
} from "../src/lib/public-catalog.ts";

const category = (overrides = {}) => ({
  id: "100000000000000000000001",
  name: "Paper",
  description: "Clean paper and cardboard",
  image: "https://res.cloudinary.com/ecobin/image/upload/v1/paper.png",
  examples: ["Newspaper", "Cardboard"],
  pricePerKg: 12.5,
  isActive: true,
  ...overrides,
});

test("public navigation points to the required pages and Explore opens services", () => {
  assert.deepEqual(publicNavigation.map(link => link.href), ["/", "/about", "/services", "/waste-categories"]);
  assert.deepEqual(legalLinks.map(link => link.href), ["/privacy-policy", "/terms"]);
  assert.equal(exploreHref, "/services");
});

test("pickup links route guests, customers and staff to the right destination", () => {
  assert.equal(pickupHref(undefined), "/login");
  assert.equal(pickupHref(null), "/login");
  assert.equal(pickupHref("UNKNOWN"), "/login");
  assert.equal(pickupHref("CUSTOMER"), "/dashboard/request-pickup");
  assert.equal(pickupHref("OPERATOR"), "/operator/dashboard");
  assert.equal(pickupHref("ADMIN"), "/admin/dashboard");
});

test("inactive and malformed categories are hidden from the public catalog", () => {
  const result = parsePublicCategories({ categories: [
    category(),
    category({ id: "100000000000000000000002", name: "Inactive", isActive: false }),
    { name: "Missing id", description: "No identifier", image: "", examples: [], pricePerKg: 1, isActive: true },
    category({ name: "Bad price", pricePerKg: -2 }),
    category({ name: "Unsafe image", image: "javascript:alert(1)" }),
    null,
  ] });
  assert.equal(result.error, null);
  assert.deepEqual(result.items.map(item => item.name), ["Paper", "Unsafe image"]);
  assert.equal(result.items[0].image, "https://res.cloudinary.com/ecobin/image/upload/v1/paper.png");
  assert.deepEqual(result.items[0].examples, ["Newspaper", "Cardboard"]);
  assert.equal(result.items[0].pricePerKg, 12.5);
  assert.equal(result.items[1].image, "");
});

test("empty and error states are distinguishable for categories and areas", () => {
  assert.deepEqual(parsePublicCategories({ categories: [] }), { items: [], error: null });
  const badPayload = parsePublicCategories({ error: "service unavailable" });
  assert.deepEqual(badPayload.items, []);
  assert.match(badPayload.error, /invalid response/);

  const areas = parseActiveAreas({ areas: [
    { id: "300000000000000000000001", name: "North", city: "Metro", isActive: true },
    { id: "300000000000000000000002", name: "Closed", city: "Metro", isActive: false },
    { id: "300000000000000000000003", name: "", isActive: true },
  ] });
  assert.equal(areas.error, null);
  assert.deepEqual(areas.items.map(area => area.name), ["North"]);
  assert.deepEqual(parseActiveAreas({ areas: [] }), { items: [], error: null });
  assert.match(parseActiveAreas(null).error, /invalid response/);
});

test("process content explains every collection stage and prices are readable", () => {
  assert.deepEqual(processSteps.map(step => step.title), ["Request", "Approval", "Pickup", "Payment", "Recycling"]);
  assert(processSteps.every(step => step.description.length > 20));
  assert.equal(formatPrice(12.5), "$12.50 / kg");
  assert.equal(formatPrice(0), "$0.00 / kg");
});
