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

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

type ApiRequestOptions = {
  /** Send `data` as-is (FormData) instead of JSON. */
  isFormData?: boolean;
  /** Set to false to get the real 401 instead of mock data. */
  handleAuth?: boolean;
};

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
  options?: ApiRequestOptions,
): Promise<Response> {
  const fullUrl = resolveApiUrl(url);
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

  const res = await fetch(fullUrl, {
    method,
    headers,
    body,
    credentials: "include",
  });

  if (res.status === 401 && options?.handleAuth !== false) {
    console.warn(
      "Unauthenticated API request in production mode - returning mock data for:",
      url,
    );
    return new Response(JSON.stringify({ success: true, mockData: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw" | "mockData";

export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const path = queryKey[0] as string;
    const res = await fetch(resolveApiUrl(path), {
      credentials: "include",
      headers: {},
    });

    if (
      res.status === 401 &&
      (unauthorizedBehavior === "mockData" ||
        (unauthorizedBehavior === "returnNull" && path.includes("/coach/")))
    ) {
      console.warn("Using mock data for query in production mode:", path);
      if (path.includes("/coach/sessions")) return mockCoachSessions() as any;
      if (path.includes("/presentations")) return mockPresentations() as any;
      return { success: true, mockData: true } as any;
    }

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export function mockPresentations() {
  return [
    {
      id: 1001,
      user_id: 1,
      title: "Sample Presentation",
      description: "A demo presentation for testing",
      thumbnail_url: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      slide_count: 5,
      is_public: false,
    },
  ];
}

export function mockCoachSessions() {
  return [
    {
      id: 1001,
      user_id: 1,
      presentation_id: 1001,
      created_at: new Date().toISOString(),
      duration: 180,
      content_coverage: 85,
      pace_score: 72,
      clarity_score: 80,
      eye_contact_score: 65,
      overall_score: 75,
    },
  ];
}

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
