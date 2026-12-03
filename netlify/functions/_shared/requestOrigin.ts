function getOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

export function isAllowedRequestOrigin(request: Request): boolean {
  const originHeader = request.headers.get("origin");
  if (!originHeader) return true;

  const origin = getOrigin(originHeader);
  const requestOrigin = getOrigin(request.url);
  if (!origin || !requestOrigin) return false;
  if (origin === requestOrigin) return true;

  const configuredOrigins = process.env.WEB_ALLOWED_ORIGINS ?? "";
  return configuredOrigins
    .split(",")
    .some((configuredOrigin) => getOrigin(configuredOrigin.trim()) === origin);
}
