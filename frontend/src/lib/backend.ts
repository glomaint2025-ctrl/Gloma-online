/**
 * Client for the Spring Boot REST API backend (`/api/v1`).
 * Always sends `credentials: "include"` so the HTTP-only `st_session` cookie is forwarded.
 */
export const BACKEND_URL = (process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8080").replace(/\/$/, "");

export type ApiResponse<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | { ok: false; code: string; error: string; field?: string; fields?: Record<string, string> };

export async function backendFetch<T = Record<string, unknown>>(
  path: string,
  init: RequestInit = {}
): Promise<ApiResponse<T>> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  return (await res.json()) as ApiResponse<T>;
}

export const backendAuth = {
  health: () => backendFetch<{ service: string; database: string; emailProvider: string }>("/api/v1/health"),
  checkHandle: (handle: string) =>
    backendFetch<{ message: string }>(`/api/v1/auth/handle-available?handle=${encodeURIComponent(handle)}`),
  registerSeller: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    shopName: string;
    handle: string;
    district?: string;
    acceptTerms: boolean;
  }) => backendFetch<{ userId: string; message: string }>("/api/v1/auth/register-seller", { method: "POST", body: JSON.stringify(payload) }),
  verifyEmail: (token: string) =>
    backendFetch("/api/v1/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) }),
  resendVerification: (email: string) =>
    backendFetch("/api/v1/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) }),
  signIn: (email: string, password: string) =>
    backendFetch<{ mfa: string; user: unknown }>("/api/v1/auth/signin", { method: "POST", body: JSON.stringify({ email, password }) }),
  signOut: () => backendFetch("/api/v1/auth/signout", { method: "POST" }),
  me: () => backendFetch<{ mfaPending: boolean; user: unknown }>("/api/v1/auth/me"),
  forgotPassword: (email: string) =>
    backendFetch("/api/v1/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  resetPassword: (token: string, password: string) =>
    backendFetch("/api/v1/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }),
};
