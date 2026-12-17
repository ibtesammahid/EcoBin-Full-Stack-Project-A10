import { Router } from "express";
import { connectDatabase } from "../db.js";

export const categoryRouter = Router();

categoryRouter.get("/active", async (_request, response, next) => {
  try {
    const { collections } = await connectDatabase();
    const categories = await collections.categories.find({ isActive: true }, { projection: { name: 1 } })
      .sort({ name: 1 })
      .limit(12)
      .toArray();
    response.json({ categories: categories.map(category => ({
      id: category._id.toString(),
      name: category.name,
    })) });
  } catch (error) {
    next(error);
  }
});
