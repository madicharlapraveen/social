export function getAllowedSuperadminEmails(): string[] {
  const configured = process.env.SUPERADMIN_EMAILS?.trim();
  if (configured) {
    return configured
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  }
  return ["madicharlapraveen@gmail.com"];
}

export function isSuperadminToken(token: { role?: unknown; email?: string }): boolean {
  if (token.role === "superadmin") return true;
  if (token.email && getAllowedSuperadminEmails().includes(token.email.toLowerCase())) {
    return true;
  }
  return false;
}
