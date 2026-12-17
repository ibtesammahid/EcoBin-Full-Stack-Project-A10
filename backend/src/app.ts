import "dotenv/config";
import cors from "cors";
import express from "express";

export const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL ?? "http://localhost:3000",
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});
