/**
 * Sends a POST JSON request to the Spring Boot auth API and parses either
 * JSON or plain-text (`ResponseEntity<String>`) responses safely.
 */
export async function postAuth(url, payload) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  const rawText = await res.text();
  let data = {};
  if (rawText) {
    try {
      const parsed = JSON.parse(rawText);
      data = typeof parsed === "object" && parsed !== null ? parsed : { value: parsed };
    } catch {
      // Spring Boot endpoints returning ResponseEntity<String> produce plain text
      data = { raw: rawText };
    }
  }

  const errorMessage =
    data.message ||
    data.error ||
    (!res.ok && data.raw ? data.raw : "");

  return {
    ok: res.ok,
    status: res.status,
    data,
    rawText,
    errorMessage,
  };
}

/**
 * Extracts an auth token whether the backend returned JSON `{ token }` or
 * a raw JWT string via `ResponseEntity<String>`.
 */
export function extractAuthToken(data, rawText) {
  if (data?.token) return data.token;
  if (data?.accessToken) return data.accessToken;
  if (data?.jwt) return data.jwt;
  if (typeof data?.value === "string" && data.value.trim()) return data.value.trim();
  if (typeof rawText === "string" && rawText.trim() && !rawText.trim().startsWith("{")) {
    return rawText.trim();
  }
  return null;
}
