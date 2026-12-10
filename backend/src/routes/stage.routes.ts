import { Router } from "express";
import {
  postAcceptStageInvitation,
  postAcceptStageRequest,
  postRejectStageInvitation,
  postRejectStageRequest,
  postStageInvitation,
  postStageRequest,
} from "../controllers/stage.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";

const router = Router({ mergeParams: true });

// Listener -> Owner stage request
router.post("/requests", requireAuthentication, postStageRequest);

// Owner accepts / rejects stage request
router.post("/requests/:userId/accept", requireAuthentication, postAcceptStageRequest);
router.post("/requests/:userId/reject", requireAuthentication, postRejectStageRequest);

// Owner -> Listener stage invitation
router.post("/invitations", requireAuthentication, postStageInvitation);

// Listener accepts / rejects stage invitation
router.post("/invitations/:userId/accept", requireAuthentication, postAcceptStageInvitation);
router.post("/invitations/:userId/reject", requireAuthentication, postRejectStageInvitation);

export default router;
