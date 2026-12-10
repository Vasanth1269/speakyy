import { Router } from "express";
import { postAudioToken } from "../controllers/audio.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

// POST /api/v1/rooms/:roomId/audio/token
router.post("/token", requireAuthentication, postAudioToken);

export default router;
