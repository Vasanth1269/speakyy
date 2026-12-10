import { Router } from "express";
import { patchOnboarding } from "../controllers/onboarding.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";

const router = Router();

router.patch("/", requireAuthentication, patchOnboarding);

export default router;