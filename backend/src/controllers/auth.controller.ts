import { registerSchema } from "@speake/contracts";
import type { RequestHandler } from "express";
import { loginSchema } from "../validators/auth.validators.js";
import {
  AuthenticationError,
  RegistrationError,
  loginUser,
  logoutUser,
  refreshUserSession,
  registerUser,
} from "../services/auth.service.js";
import {
  clearAuthCookies,
  getAuthCookies,
  setAuthCookies,
} from "../lib/auth-cookies.js";

export const register: RequestHandler = async (request, response, next) => {
  const result = registerSchema.safeParse(request.body);

  if (!result.success) {
    response.status(400).json({
      error: {
        message: "Invalid registration input",
        issues: result.error.issues,
      },
    });
    return;
  }

  try {
    const session = await registerUser(result.data);

    setAuthCookies(response, session);

    response.status(201).json({
      data: {
        user: session.user,
      },
    });
  } catch (error) {
    if (error instanceof RegistrationError) {
      response.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    if (error instanceof AuthenticationError) {
      response.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    next(error);
  }
};
export const login: RequestHandler = async (request, response, next) => {
  const result = loginSchema.safeParse(request.body);

  if (!result.success) {
    response.status(400).json({
      error: {
        message: "Invalid login input",
        issues: result.error.issues,
      },
    });
    return;
  }

  try {
    const { session, profile } = await loginUser(result.data);
    setAuthCookies(response, session);
    response.status(200).json({
      data: {
        user: session.user,
        profile,
      },
    });
  } catch (error) {
    if (error instanceof AuthenticationError) {
      response.status(error.statusCode).json({ error: { message: error.message } });
      return;
    }

    next(error);
  }
};

export const refresh: RequestHandler = async (request, response, next) => {
  const { refreshToken } = getAuthCookies(request);

  if (!refreshToken) {
    clearAuthCookies(response);
    response.status(401).json({ error: { message: "Authentication required" } });
    return;
  }

  try {
    const session = await refreshUserSession(refreshToken);
    setAuthCookies(response, session);
    response.status(200).json({ data: { authenticated: true } });
  } catch (error) {
    if (error instanceof AuthenticationError) {
      clearAuthCookies(response);
      response.status(401).json({ error: { message: "Authentication required" } });
      return;
    }

    next(error);
  }
};

export const logout: RequestHandler = async (request, response, next) => {
  const { accessToken, refreshToken } = getAuthCookies(request);

  try {
    await logoutUser(accessToken, refreshToken);
    clearAuthCookies(response);
    response.status(204).send();
  } catch (error) {
    clearAuthCookies(response);
    next(error);
  }
};

export const getCurrentUser: RequestHandler = (request, response) => {
  response.json({ data: { user: request.authenticatedUser } });
};