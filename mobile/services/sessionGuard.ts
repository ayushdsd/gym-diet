import { API_BASE_URL } from "../config/api";
import { useAuth } from "../store/useAuth";
import { resetTo } from "../navigation/goBack";

let installed = false;
let handling = false;

/**
 * Watches every API response. When the backend answers 401 (expired or
 * invalid token) for a signed-in user, the session is cleared and the user is
 * sent to the login screen instead of seeing silently failing screens.
 */
export function installSessionGuard() {
  if (installed || typeof globalThis.fetch !== "function") return;
  installed = true;
  const originalFetch = globalThis.fetch.bind(globalThis);

  globalThis.fetch = (async (input: any, init?: any) => {
    const response = await originalFetch(input, init);
    if (response.status === 401) {
      const url = typeof input === "string" ? input : input?.url ?? String(input);
      const isApi = url.startsWith(API_BASE_URL);
      const isAuthCall = url.includes("/auth/login") || url.includes("/auth/register");
      if (isApi && !isAuthCall && useAuth.getState().token) {
        void handleExpired();
      }
    }
    return response;
  }) as typeof fetch;
}

async function handleExpired() {
  if (handling) return;
  handling = true;
  try {
    await useAuth.getState().expireSession();
    resetTo("/(auth)/login");
  } finally {
    setTimeout(() => {
      handling = false;
    }, 1500);
  }
}
