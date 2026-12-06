import { AccessLevel } from "../../generated/prisma/client";

export const configuredAdminNames = (): string[] =>
  (process.env.ADMIN_USERNAMES || "")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);

export const isConfiguredAdminName = (
  username: string | null | undefined,
  names = configuredAdminNames(),
): boolean =>
  typeof username === "string" && names.includes(username.toLowerCase());

export function effectiveAccessLevel(
  accessLevel: AccessLevel | null | undefined,
  username: string | null | undefined,
): AccessLevel {
  return accessLevel ?? (isConfiguredAdminName(username) ? "ADMINISTRATOR" : "GENERAL");
}
