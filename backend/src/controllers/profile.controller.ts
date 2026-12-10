import type { RequestHandler } from "express";
import {
  ProfileNotFoundError,
  UsernameAlreadyTakenError,
  getMyProfile,
  getPublicProfileById,
  updateMyProfile,
  uploadUserAvatar,
} from "../services/profile.service.js";
import {
  publicProfileUserIdParamSchema,
  updateProfileSchema,
} from "../validators/profile.validators.js";

export const getMyProfileHandler: RequestHandler = async (
  request,
  response,
  next,
) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  try {
    const profile = await getMyProfile(userId);
    response.status(200).json({ data: profile });
  } catch (error) {
    if (error instanceof ProfileNotFoundError) {
      response.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    next(error);
  }
};

export const getPublicProfileHandler: RequestHandler = async (
  request,
  response,
  next,
) => {
  const viewerId = request.authenticatedUser?.id;

  if (!viewerId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const paramResult = publicProfileUserIdParamSchema.safeParse(request.params);
  if (!paramResult.success) {
    response.status(400).json({
      error: {
        message: "Invalid user ID",
        issues: paramResult.error.issues,
      },
    });
    return;
  }

  try {
    const profile = await getPublicProfileById(paramResult.data.userId);
    response.status(200).json({ data: profile });
  } catch (error) {
    if (error instanceof ProfileNotFoundError) {
      response.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    next(error);
  }
};

export const updateMyProfileHandler: RequestHandler = async (
  request,
  response,
  next,
) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  if (request.body && typeof request.body === "object" && "email" in request.body) {
    response.status(400).json({
      error: {
        message: "Email cannot be updated through this endpoint",
      },
    });
    return;
  }

  const result = updateProfileSchema.safeParse(request.body);

  if (!result.success) {
    response.status(400).json({
      error: {
        message: "Invalid profile update input",
        issues: result.error.issues,
      },
    });
    return;
  }

  try {
    const updatedProfile = await updateMyProfile(userId, result.data);
    response.status(200).json({ data: updatedProfile });
  } catch (error) {
    if (error instanceof ProfileNotFoundError) {
      response.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    if (error instanceof UsernameAlreadyTakenError) {
      response.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    next(error);
  }
};

export const uploadAvatarHandler: RequestHandler = async (
  request,
  response,
  next,
) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response
      .status(401)
      .json({ error: { message: "Authentication required" } });
    return;
  }

  const file = request.file as Express.Multer.File | undefined;

  if (!file) {
    response
      .status(400)
      .json({ error: { message: "No image file provided" } });
    return;
  }

  try {
    const result = await uploadUserAvatar(userId, file);
    response.status(200).json({ data: result });
  } catch (error) {
    if (error instanceof ProfileNotFoundError) {
      response
        .status(error.statusCode)
        .json({ error: { message: error.message } });
      return;
    }

    if (
      error instanceof Error &&
      (error.message.startsWith("Invalid file") ||
        error.message.startsWith("File exceeds"))
    ) {
      response.status(400).json({ error: { message: error.message } });
      return;
    }

    next(error);
  }
};
