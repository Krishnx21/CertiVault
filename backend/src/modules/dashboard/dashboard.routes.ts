import { Router } from "express";
import { protect } from "../../middleware/auth.js";
import { getSummary } from "../documents/document.controller.js";

export const dashboardRouter = Router();

dashboardRouter.get("/summary", protect, getSummary);
