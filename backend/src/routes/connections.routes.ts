import { Router } from "express";
import { getConnectionSuggestions } from "../controllers/connections.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/suggestions", requireAuthentication, getConnectionSuggestions);

export default router;
