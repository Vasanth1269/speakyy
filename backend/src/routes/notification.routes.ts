import { Router } from "express";
import { requireAuthentication } from "../middleware/auth.middleware.js";
import {
  deleteNotificationHandler,
  getNotificationsHandler,
  getUnreadNotificationCountHandler,
  markAllNotificationsAsReadHandler,
  markNotificationAsReadHandler,
} from "../controllers/notification.controller.js";

const router = Router();

router.get("/notifications", requireAuthentication, getNotificationsHandler);
router.get("/notifications/unread-count", requireAuthentication, getUnreadNotificationCountHandler);
router.patch("/notifications/read-all", requireAuthentication, markAllNotificationsAsReadHandler);
router.patch("/notifications/:notificationId/read", requireAuthentication, markNotificationAsReadHandler);
router.delete("/notifications/:notificationId", requireAuthentication, deleteNotificationHandler);

export default router;
