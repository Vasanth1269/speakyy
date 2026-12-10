import type { RequestHandler } from "express";
import {
  AuthenticationError,
  getAuthenticatedUser,
  refreshUserSession,
} from "../services/auth.service.js";
import {
  clearAuthCookies,
  getAuthCookies,
  setAuthCookies,
} from "../lib/auth-cookies.js";

export const requireAuthentication: RequestHandler = async (request, response, next) => {
  const { accessToken, refreshToken } = getAuthCookies(request);
    
  try {
    if (accessToken) {
      try {
        request.authenticatedUser = await getAuthenticatedUser(accessToken);
        next();
        return;
      } catch (error) {
        if (!(error instanceof AuthenticationError)) {
          throw error;
        }
      }
    }

    if (!refreshToken) {
      throw new AuthenticationError("Authentication required");
    }

    const session = await refreshUserSession(refreshToken);
    setAuthCookies(response, session);
    request.authenticatedUser = session.user;
   
    next();
  } catch (error) {
    if (error instanceof AuthenticationError) {
      clearAuthCookies(response);
      response.status(401).json({ error: { message: "Authentication required" } });
      return;
    }

    next(error);
  }
};