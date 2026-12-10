const apiBaseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:5000/api/v1";

export interface ApiValidationIssue {
  path: (string | number)[];
  message: string;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly issues?: ApiValidationIssue[];

  constructor(
    message: string,
    status: number,
    issues?: ApiValidationIssue[],
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.issues = issues;
  }
}

let refreshPromise: Promise<void> | null = null;
let unauthenticatedHandler: (() => void) | null = null;

export function setApiUnauthenticatedHandler(handler: (() => void) | null): void {
  unauthenticatedHandler = handler;
}

async function refreshSession(): Promise<void> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const response = await fetch(`${apiBaseUrl}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      unauthenticatedHandler?.();
      const body = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;
      throw new ApiError(
        body?.error?.message ?? "Authentication session expired",
        response.status,
      );
    }
  })();

  try {
    await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const requestOnce = async (): Promise<Response> => fetch(`${apiBaseUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init.headers,
    },
  });

  let response = await requestOnce();

  const shouldRefresh =
    response.status === 401 &&
    !path.startsWith("/auth/login") &&
    !path.startsWith("/auth/register") &&
    !path.startsWith("/auth/logout") &&
    !path.startsWith("/auth/refresh");

  if (shouldRefresh) {
    try {
      await refreshSession();
      response = await requestOnce();
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw error;
    }
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: { message?: string; issues?: ApiValidationIssue[] } }
      | null;
    throw new ApiError(
      body?.error?.message ?? "API request failed",
      response.status,
      body?.error?.issues,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}