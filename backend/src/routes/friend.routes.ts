import { Router } from "express";
import { requireAuthentication } from "../middleware/auth.middleware.js";
import {
  acceptFriendRequestHandler,
  getFriendsHandler,
  getReceivedFriendRequestsHandler,
  getRelationshipStatusHandler,
  rejectFriendRequestHandler,
  removeFriendHandler,
  sendFriendRequestHandler,
} from "../controllers/friend.controller.js";

const router = Router();

router.post("/friend-requests", requireAuthentication, sendFriendRequestHandler);
router.get("/friend-requests/received", requireAuthentication, getReceivedFriendRequestsHandler);
router.post("/friend-requests/:requestId/accept", requireAuthentication, acceptFriendRequestHandler);
router.post("/friend-requests/:requestId/reject", requireAuthentication, rejectFriendRequestHandler);
router.get("/friends", requireAuthentication, getFriendsHandler);
router.delete("/friends/:friendId", requireAuthentication, removeFriendHandler);
router.get("/friends/status/:userId", requireAuthentication, getRelationshipStatusHandler);

export default router;
