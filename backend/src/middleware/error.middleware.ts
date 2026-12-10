import type { ErrorRequestHandler } from "express";

export const errorMiddleware: ErrorRequestHandler = (
  _error,
  _request,
  response,
  _next,
): void => {
  response.status(500).json({
    error: {
      message: "Internal server error",
    },
  });
};
