import type { RequestHandler } from "express";
import { getAllowedFrontendOrigins } from "../lib/cors.js";

const stateChangingMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function getRequestOrigin(requestOrigin: string | undefined, referer: string | undefined): string | undefined {
  if (requestOrigin) {
    return requestOrigin;
  }

  if (!referer) {
    return undefined;
  }

  try {
    return new URL(referer).origin;
  } catch {
    return undefined;
  }
}

export const requireAllowedRequestOrigin: RequestHandler = (
  request,
  response,
  next,
) => {
  if (!stateChangingMethods.has(request.method)) {
    next();
    return;
  }

  const requestOrigin = getRequestOrigin(
    request.get("origin"),
    request.get("referer"),
  );

  if (!requestOrigin || !getAllowedFrontendOrigins().includes(requestOrigin)) {
    response.status(403).json({
      error: {
        message: "Request origin is not allowed",
      },
    });
    return;
  }

  next();
};
