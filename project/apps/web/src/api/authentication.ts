import { request } from "./client";
import type { OidcAdminSettings, OidcPublicConfig } from "./types";

export const AuthenticationApi = {
  requestPasswordReset: (email: string, language: string) =>
    request<{ sent: boolean }>("/auth/password/forgot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, language }) }),
  resetPassword: (token: string, newPassword: string) =>
    request<{ success: boolean }>("/auth/password/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, newPassword }) }),
  login: (username: string, password: string) =>
    request<{ access_token: string }>("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    }),
  logout: (token: string, signal?: AbortSignal) =>
    request<{ success: boolean }>("/auth/logout", { method: "POST", signal }, token),
  exchangeKeycloakToken: (accessToken: string) =>
    request<{ access_token: string }>("/auth/oidc/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken }),
    }),
  changeOwnPassword: (
    currentPassword: string,
    newPassword: string,
    token: string,
  ) =>
    request<{ success: boolean }>(
      "/auth/password/change",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      },
      token,
    ),
  getOidcConfig: () => request<OidcPublicConfig>("/auth/oidc/config"),
  getOidcSettings: (token: string) =>
    request<OidcAdminSettings>("/auth/oidc/settings", {}, token),
  updateOidcSettings: (settings: OidcAdminSettings, token: string) =>
    request<OidcAdminSettings>(
      "/auth/oidc/settings",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      },
      token,
    ),
};
