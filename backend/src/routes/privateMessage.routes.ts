import { Router } from "express";
import { requireAuthentication } from "../middleware/auth.middleware.js";
import {
  getPerConversationUnreadCount,
  getTotalUnreadCount,
} from "../controllers/privateMessage.controller.js";

const router = Router();

router.get("/messages/unread-count", requireAuthentication, getTotalUnreadCount);
router.get("/messages/unread-counts", requireAuthentication, getPerConversationUnreadCount);

export default router;
