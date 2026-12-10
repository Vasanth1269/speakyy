import { Router, type RequestHandler } from "express";
import multer from "multer";
import {
  getMyProfileHandler,
  getPublicProfileHandler,
  updateMyProfileHandler,
  uploadAvatarHandler,
} from "../controllers/profile.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";
import { MAX_AVATAR_SIZE_BYTES } from "../lib/storage.js";

const router = Router();

// ─── Avatar Upload Middleware ─────────────────────────────────────────────────

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_SIZE_BYTES },
});

const avatarUploadMiddleware: RequestHandler = (request, response, next) => {
  avatarUpload.single("avatar")(request, response, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        response.status(400).json({
          error: {
            message: `File exceeds maximum size of ${MAX_AVATAR_SIZE_BYTES / (1024 * 1024)}MB`,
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

// ─── Routes ───────────────────────────────────────────────────────────────────

router.get("/me", requireAuthentication, getMyProfileHandler);
router.patch("/me", requireAuthentication, updateMyProfileHandler);
router.post(
  "/me/avatar",
  requireAuthentication,
  avatarUploadMiddleware,
  uploadAvatarHandler,
);
router.get("/:userId", requireAuthentication, getPublicProfileHandler);

export default router;
