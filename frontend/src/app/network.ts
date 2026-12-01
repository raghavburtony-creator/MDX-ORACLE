const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * The app's built-in API is same-origin. On localhost it remains reachable when
 * Wi-Fi is off, so navigator.onLine must not block the laptop rehearsal.
 */
export function canReachSameOriginApi(isOnline: boolean, hostname: string): boolean {
  return isOnline || LOCAL_HOSTS.has(hostname.toLowerCase());
}
