export function readSessionValue<T>(key: string, fallback: T): T {
  try {
    const value = window.sessionStorage.getItem(key);
    if (value === null) return fallback;
    try {
      return JSON.parse(value) as T;
    } catch {
      return typeof fallback === "string" ? (value as T) : fallback;
    }
  } catch {
    return fallback;
  }
}

export function writeSessionValue(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Session persistence is optional and must not block dashboard actions.
  }
}
