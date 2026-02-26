import { Express } from "express";
import cors from "cors";
import compression from "compression";
import express from "express";

export const applyHttpMiddleware = (app: Express) => {
  app.use(compression());
  app.use(
    cors({
      origin: [
        "http://10.74.77.26:8080",
        "http://10.74.77.26:8081",
        "http://localhost:8080",
        "http://localhost:8081",
      ],
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    })
  );
  app.use(express.json());
};
