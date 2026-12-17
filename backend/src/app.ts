import "dotenv/config";
import cors from "cors";
import express from "express";
import { handleError } from "./http/errors.js";

export const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL ?? "http://localhost:3000",
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use((_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found." } });
});
app.use(handleError);
