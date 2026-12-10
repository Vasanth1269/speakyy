import { Router, type RequestHandler } from "express";
import multer from "multer";
import {
  getConversations,
  getMessages,
  postMessage,
  markAsRead,
  postSayHi,
} from "../controllers/conversation.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";
import { MAX_ATTACHMENT_SIZE_BYTES } from "../lib/storage.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_ATTACHMENT_SIZE_BYTES,
  },
});

const uploadMiddleware: RequestHandler = (request, response, next) => {
  upload.single("image")(request, response, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        response.status(400).json({
          error: {
            message: `File size exceeds the maximum limit of ${MAX_ATTACHMENT_SIZE_BYTES / (1024 * 1024)}MB`,
          },
        });
        return;
      }
      response.status(400).json({ error: { message: err.message } });
      return;
    }
    if (err) {
      next(err);
      return;
    }
    next();
  });
};

router.get("/", requireAuthentication, getConversations);
router.post("/say-hi", requireAuthentication, postSayHi);
router.get("/:conversationId/messages", requireAuthentication, getMessages);
router.post(
  "/:conversationId/messages",
  requireAuthentication,
  uploadMiddleware,
  postMessage,
);
router.post("/:conversationId/read", requireAuthentication, markAsRead);

export default router;
