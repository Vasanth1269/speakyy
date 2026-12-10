import { Router } from "express";
import {
  deleteLeaveRoom,
  deleteRemoveMemberFromRoom,
  getRooms,
  patchRemoveSpeakerFromStage,
  postJoinRoom,
  postRoom,
} from "../controllers/room.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";

import stageRoutes from "./stage.routes.js";
import audioRoutes from "./audio.routes.js";
import messageRoutes from "./message.routes.js";

const router = Router();

router.get("/", requireAuthentication, getRooms);
router.post("/", requireAuthentication, postRoom);
router.post("/:roomId/join", requireAuthentication, postJoinRoom);
router.delete("/:roomId/leave", requireAuthentication, deleteLeaveRoom);

// Member management (Owner stage removal & room removal)
router.patch("/:roomId/members/:userId/stage", requireAuthentication, patchRemoveSpeakerFromStage);
router.delete("/:roomId/members/:userId", requireAuthentication, deleteRemoveMemberFromRoom);

// Stage requests and invitations
router.use("/:roomId/stage", stageRoutes);

// Audio tokens
router.use("/:roomId/audio", audioRoutes);

// Room chat messages
router.use("/:roomId/messages", messageRoutes);

export default router;
