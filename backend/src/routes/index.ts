import { Router } from "express";
import authRoutes from "./auth.routes.js";
import connectionsRoutes from "./connections.routes.js";
import conversationRoutes from "./conversation.routes.js";
import onboardingRoutes from "./onboarding.routes.js";
import profileRoutes from "./profile.routes.js";
import roomRoutes from "./room.routes.js";
import friendRoutes from "./friend.routes.js";
import notificationRoutes from "./notification.routes.js";
import privateMessageRoutes from "./privateMessage.routes.js";
import { getHealth } from "../controllers/health.controller.js";

const router = Router();

router.use("/v1/auth", authRoutes);
router.use("/v1/connections", connectionsRoutes);
router.use("/v1/conversations", conversationRoutes);
router.use("/v1/onboarding", onboardingRoutes);
router.use("/v1/profile", profileRoutes);
router.use("/v1/rooms", roomRoutes);
router.use("/v1", friendRoutes);
router.use("/v1", notificationRoutes);
router.use("/v1", privateMessageRoutes);
router.get("/health", getHealth);

export default router;
