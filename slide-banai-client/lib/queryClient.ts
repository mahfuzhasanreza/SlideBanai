import { QueryClient, QueryFunction } from "@tanstack/react-query";

/**
 * API base URL.
 *
 * - Development: empty, so `/api/...` goes through the Vite proxy to the
 *   Express server (see vite.config.ts).
 * - Production with VITE_API_URL set: requests go to that backend.
 * - Production without VITE_API_URL (what the live Firebase site does):
 *   there is no backend, so API calls fail fast and the app falls back to
 *   demo/mock data where it can.
 */
const API_BASE_URL: string = import.meta.env.VITE_API_URL || "";
const NO_BACKEND = import.meta.env.PROD && !API_BASE_URL;

export const isDemoMode = NO_BACKEND;

export function resolveApiUrl(url: string): string {
  if (url.startsWith("http")) return url;
  if (url.startsWith("/api")) {
    if (NO_BACKEND) {
      console.warn("Attempted API call in production mode:", url);
      return "https://dummy-no-backend-in-production/api";
    }
    return `${API_BASE_URL.replace(/\/$/, "")}${url}`;
  }
  return url;
}

/** Thrown when the backend says the user is not logged in. */
export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor(message = "Your session has expired. Please sign in again.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/** Error from a non-OK API response, using the server's `message` if it sent one. */
export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function throwIfResNotOk(res: Response) {
  if (res.ok) return;
  const text = await res.text();
  let message = text || res.statusText;
  try {
    const body = JSON.parse(text);
    if (body?.message) message = body.message;
  } catch {
    // Not JSON (e.g. an HTML error page): keep it short
    if (text.trimStart().startsWith("<")) message = res.statusText || "Request failed";
  }
  throw new ApiError(res.status, message || `Request failed (${res.status})`);
}

/*
 * Session recovery.
 *
 * The backend keeps sessions in memory, so after a server restart the user is
 * still signed in to Firebase but the backend answers 401. use-auth registers
 * a handler that re-syncs the Firebase login with the backend; on a 401 we
 * run it once and retry the request before giving up.
 */
let reauthHandler: (() => Promise<boolean>) | null = null;
let reauthInFlight: Promise<boolean> | null = null;

export function setReauthHandler(handler: (() => Promise<boolean>) | null) {
  reauthHandler = handler;
}

function tryReauth(): Promise<boolean> {
  if (!reauthHandler) return Promise.resolve(false);
  // Several requests can fail at once; share one re-sync between them
  reauthInFlight ??= reauthHandler()
    .catch((err) => {
      console.warn("Could not restore the backend session:", err);
      return false;
    })
    .finally(() => {
      reauthInFlight = null;
    });
  return reauthInFlight;
}

/** Called when a request is still 401 after trying to restore the session. */
function onUnauthorized(): never {
  // Forget the backend user so protected pages send the user to log in
  queryClient.setQueryData(["/api/user"], null);
  throw new UnauthorizedError();
}

type ApiRequestOptions = {
  /** Send `data` as-is (FormData) instead of JSON. */
  isFormData?: boolean;
  /** Don't try to restore the session on 401 (used by the login sync itself). */
  skipReauth?: boolean;
};

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
  options?: ApiRequestOptions,
): Promise<Response> {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;

  if (data) {
    if (options?.isFormData) {
      body = data as FormData;
    } else {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(data);
    }
  }

  const send = () =>
    fetch(resolveApiUrl(url), { method, headers, body, credentials: "include" });

  let res = await send();
  if (res.status === 401 && !options?.skipReauth && (await tryReauth())) {
    res = await send();
  }
  if (res.status === 401) onUnauthorized();

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";

export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const path = queryKey[0] as string;
    const send = () => fetch(resolveApiUrl(path), { credentials: "include" });

    let res = await send();
    if (res.status === 401) {
      // "returnNull" is for /api/user: being logged out is a normal answer there
      if (unauthorizedBehavior === "returnNull") return null;
      if (await tryReauth()) res = await send();
      if (res.status === 401) onUnauthorized();
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
