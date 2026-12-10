import type { RequestHandler } from "express";
import {
  getConnectionSuggestionsForUser,
  MissingLanguagePreferencesError,
  ProfileNotFoundError,
} from "../services/connections.service.js";
import { getConnectionSuggestionsQuerySchema } from "../validators/connections.validators.js";

export const getConnectionSuggestions: RequestHandler = async (
  request,
  response,
  next,
) => {
  const userId = request.authenticatedUser?.id;

  if (!userId) {
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  const queryResult = getConnectionSuggestionsQuerySchema.safeParse(request.query);
  if (!queryResult.success) {
    response.status(400).json({
      error: {
        message: "Invalid query parameters",
        issues: queryResult.error.issues,
      },
    });
    return;
  }

  try {
    const result = await getConnectionSuggestionsForUser(userId, queryResult.data);
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof ProfileNotFoundError) {
      response.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    if (error instanceof MissingLanguagePreferencesError) {
      response.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    next(error);
  }
};
