export type View =
  | "workspace"
  | "history"
  | "vocabulary"
  | "notifications"
  | "changelog"
  | "profile"
  | "settings/users"
  | "settings/access"
  | "settings/vocabulary"
  | "settings/users/new"
  | `settings/users/${string}`
  | "settings/bases"
  | "settings/files"
  | "settings/authentication"
  | "settings/email"
  | "settings/maintenance";
