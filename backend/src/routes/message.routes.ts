import { Router } from "express";
import { getMessages, postMessage } from "../controllers/message.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";

// mergeParams allows access to :roomId from the parent room router
const router = Router({ mergeParams: true });

// GET  /api/v1/rooms/:roomId/messages — fetch latest 20 messages (members only)
router.get("/", requireAuthentication, getMessages);

// POST /api/v1/rooms/:roomId/messages — send a room message (members only)
router.post("/", requireAuthentication, postMessage);

export default router;
