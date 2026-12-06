import { InstallationService } from "./installation.service";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { JwtService } from "@nestjs/jwt";
import { IdentityProvider } from "../../generated/prisma/client";
import { PrismaService } from "../persistence/prisma.service";
import { KeycloakVerifierService } from "./keycloak-verifier.service";
import { hashPassword, verifyPassword } from "./passwords";
import { recordManagementAudit } from "../../common/management-audit";
import { choice, requiredEmail, strictObject, uuid } from "../../common/management-validation";
import { OidcFullNameTooLongException } from "./oidc-full-name.exception";
import { EmailSettingsService } from "./email-settings.service";
import { normalizeBasePath } from "../../config/base-path";
import { effectiveAccessLevel } from "../access-control/access-level";

function passwordResetOrigin(): string {
  const configured = process.env.PASSWORD_RESET_ORIGIN?.trim() ||
    (process.env.WEB_ORIGIN || "http://localhost:5173").split(",").map((value) => value.trim()).find(Boolean);
  if (!configured) throw new Error("Password reset origin is not configured.");
  const url = new URL(configured);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash)
    throw new Error("Password reset origin must be a single HTTP(S) origin.");
  if (url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname.toLowerCase()))
    throw new Error("Password reset origin must use HTTPS except on loopback.");
  return url.origin;
}

export interface AuthenticatedUser {
  userId: string;
  username: string;
  isAdmin: boolean;
  signInMethod?: "LOCAL" | "OIDC";
}

@Injectable()
export class AuthenticationService {
  private readonly logger = new Logger(AuthenticationService.name);
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly keycloak: KeycloakVerifierService,
    @Optional() private readonly installation?: InstallationService,
    @Optional() private readonly email?: EmailSettingsService,
  ) {}

  async validateUser(
    username: string,
    password: string,
  ): Promise<AuthenticatedUser | null> {
    if (process.env.LOCAL_AUTH_ENABLED !== "true" || !username || !password)
      return null;
    const settings = await this.keycloak.getSettings();
    if (settings.mode === "OIDC") return null;
    if (this.installation && await this.installation.required()) return null;
    const user = await this.prisma.user.findUnique({ where: { username } });
    if (
      !user?.enabled ||
      !user.passwordHash ||
      !(await verifyPassword(password, user.passwordHash))
    )
      return null;
    return {
      userId: user.id,
      username: user.username,
      isAdmin: effectiveAccessLevel(user.accessLevel, user.username) === "ADMINISTRATOR",
      signInMethod: "LOCAL",
    };
  }

  async login(user: AuthenticatedUser) {
    const persisted = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: { enabled: true, sessionVersion: true, accessLevel: true, username: true },
    });
    if (!persisted?.enabled)
      throw new UnauthorizedException("Session is invalid or expired.");
    const payload = {
      username: user.username,
      sub: user.userId,
      signInMethod: user.signInMethod,
      sessionVersion: persisted.sessionVersion,
      jti: randomUUID(),
    };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  async changeOwnPassword(userId: unknown, value: unknown) {
    const id = uuid(userId);
    const input = strictObject(value, ["currentPassword", "newPassword"]);
    const currentPassword = input.currentPassword;
    const newPassword = input.newPassword;
    if (
      typeof currentPassword !== "string" ||
      !currentPassword.length ||
      currentPassword.length > 1024
    ) {
      throw new BadRequestException("Current password is required.");
    }
    if (
      typeof newPassword !== "string" ||
      newPassword.length < 12 ||
      newPassword.length > 128
    ) {
      throw new BadRequestException(
        "Password must contain 12 to 128 characters.",
      );
    }
    return this.prisma.$transaction(
      async (client) => {
        const tx = client as any;
        const user = await tx.user.findUnique({
          where: { id },
          select: { id: true, enabled: true, passwordHash: true },
        });
        if (!user?.enabled)
          throw new UnauthorizedException("Session is invalid or expired.");
        if (!user.passwordHash)
          throw new BadRequestException(
            "Local password is not configured. Manage credentials with your identity provider.",
          );
        if (!(await verifyPassword(currentPassword, user.passwordHash)))
          throw new UnauthorizedException("Current password is incorrect.");
        if (await verifyPassword(newPassword, user.passwordHash))
          throw new BadRequestException(
            "New password must differ from the current password.",
          );
        await tx.user.update({
          where: { id },
          data: {
            passwordHash: await hashPassword(newPassword),
            sessionVersion: { increment: 1 },
          },
          select: { id: true },
        });
        await recordManagementAudit(
          tx,
          id,
          "LOCAL_PASSWORD_CHANGED",
          "USER",
          id,
          ["localCredential"],
        );
        return { success: true };
      },
      { isolationLevel: "Serializable" },
    );
  }

  async requestPasswordReset(value: unknown) {
    const input = strictObject(value, ["email", "language"]);
    const email = requiredEmail(input.email);
    const language = choice(input.language, ["en", "ja", "zh"] as const, "language");
    if ((await this.keycloak.getSettings()).mode === "OIDC")
      throw new ForbiddenException("Contact your administrator for password assistance.");
    if (!this.email) throw new ServiceUnavailableException("Email delivery is not available.");
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true, email: true, username: true, fullName: true, enabled: true, passwordHash: true },
    });
    if (!user?.enabled || !user.passwordHash || !user.email || process.env.LOCAL_AUTH_ENABLED !== "true")
      return { sent: true };
    let origin: string;
    try {
      origin = passwordResetOrigin();
    } catch {
      this.logger.warn("Password recovery origin is invalid; configure HTTPS except on loopback.");
      return { sent: true };
    }
    const now = new Date();
    const recentCount = await this.prisma.passwordResetToken.count({
      where: { userId: user.id, createdAt: { gt: new Date(now.getTime() - 60 * 60 * 1000) } },
    });
    if (recentCount >= 3) return { sent: true };
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
    await this.prisma.passwordResetToken.create({ data: { tokenHash, userId: user.id, expiresAt } });
    try {
      const basePath = normalizeBasePath(process.env.BASE_PATH);
      const resetUrl = `${origin}${basePath}/password-reset?token=${encodeURIComponent(token)}`;
      await this.email.sendPasswordReset(user.email, language, resetUrl, user.fullName || user.username);
    } catch {
      await this.prisma.passwordResetToken.deleteMany({ where: { tokenHash } });
      this.logger.warn("Password recovery email delivery failed; check SMTP settings.");
      return { sent: true };
    }
    return { sent: true };
  }

  async resetPassword(value: unknown) {
    const input = strictObject(value, ["token", "newPassword"]);
    if ((await this.keycloak.getSettings()).mode === "OIDC" || process.env.LOCAL_AUTH_ENABLED !== "true")
      throw new ForbiddenException("Contact your administrator for password assistance.");
    if (typeof input.token !== "string" || input.token.length < 32 || input.token.length > 256)
      throw new UnauthorizedException("Reset link is invalid or expired.");
    if (typeof input.newPassword !== "string" || input.newPassword.length < 12 || input.newPassword.length > 128)
      throw new BadRequestException("Password must contain 12 to 128 characters.");
    const newPassword = input.newPassword as string;
    const tokenHash = createHash("sha256").update(input.token).digest("hex");
    return this.prisma.$transaction(async (client) => {
      const tx = client as any;
      const reset = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
        include: { user: { select: { id: true, enabled: true, passwordHash: true } } },
      });
      if (!reset || reset.consumedAt || reset.expiresAt <= new Date() || !reset.user.enabled || !reset.user.passwordHash)
        throw new UnauthorizedException("Reset link is invalid or expired.");
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: reset.id, consumedAt: null, expiresAt: { gt: new Date() } },
        data: { consumedAt: new Date() },
      });
      if (!claimed.count) throw new UnauthorizedException("Reset link is invalid or expired.");
      await tx.user.update({
        where: { id: reset.user.id },
        data: { passwordHash: await hashPassword(newPassword), sessionVersion: { increment: 1 } },
        select: { id: true },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId: reset.user.id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await recordManagementAudit(tx, reset.user.id, "LOCAL_PASSWORD_RESET_BY_EMAIL", "USER", reset.user.id, ["localCredential"]);
      return { success: true };
    }, { isolationLevel: "Serializable" });
  }

  async verifySession(token: string): Promise<AuthenticatedUser> {
    await this.requireUnrevokedToken(token);
    let local:
      { sub: string; username: string; sessionVersion?: number; signInMethod?: "LOCAL" | "OIDC" } | undefined;
    try {
      local = await this.jwtService.verifyAsync(token);
    } catch {
      // A Keycloak token is verified below when OIDC is enabled.
    }
    if (local) {
      if (
        !local.sub ||
        !local.username ||
        (local.sessionVersion !== undefined &&
          !Number.isInteger(local.sessionVersion))
      ) {
        throw new UnauthorizedException("Session is invalid or expired.");
      }
      const user = await this.prisma.user.findUnique({
        where: { id: local.sub },
        select: { enabled: true, sessionVersion: true, accessLevel: true, username: true },
      });
      if (
        !user?.enabled ||
        user.sessionVersion !== (local.sessionVersion ?? 0)
      ) {
        throw new UnauthorizedException("Session is invalid or expired.");
      }
      return {
        userId: local.sub,
        signInMethod: local.signInMethod,
        username: local.username,
        isAdmin: effectiveAccessLevel(user.accessLevel, user.username) === "ADMINISTRATOR",
      };
    }
    return this.findOrCreateKeycloakUser(await this.keycloak.verify(token));
  }

  private async requireUnrevokedToken(token: string): Promise<void> {
    let revoked;
    try {
      revoked = await this.prisma.revokedSessionToken.findUnique({
        where: { tokenHash: createHash("sha256").update(token).digest("hex") },
      });
    } catch {
      this.logger.error("Session revocation store is unavailable.");
      throw new ServiceUnavailableException("Session validation is temporarily unavailable.");
    }
    if (revoked) throw new UnauthorizedException("Session is invalid or expired.");
  }

  async revokeSession(token: string): Promise<{ success: true }> {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    // The logout guard verifies this token before its expiration is decoded.
    const decoded = this.jwtService.decode(token);
    const expiration = decoded && typeof decoded === "object" ? decoded.exp : undefined;
    const date = typeof expiration === "number" && Number.isFinite(expiration)
      ? new Date(expiration * 1000)
      : null;
    const expiresAt = date && !Number.isNaN(date.getTime()) ? date : null;
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.revokedSessionToken.deleteMany({ where: { expiresAt: { lte: new Date() } } });
        await tx.revokedSessionToken.upsert({
          where: { tokenHash },
          create: { tokenHash, expiresAt },
          update: {},
        });
      });
    } catch {
      this.logger.error("Session revocation could not be saved.");
      throw new ServiceUnavailableException("Session sign-out is temporarily unavailable.");
    }
    return { success: true };
  }

  async exchangeKeycloakToken(token: string) {
    if (!token)
      throw new UnauthorizedException("A Keycloak access token is required.");
    await this.requireUnrevokedToken(token);
    const user = await this.findOrCreateKeycloakUser(
      await this.keycloak.verify(token),
    );
    return this.login(user);
  }

  private async findOrCreateKeycloakUser(
    claims: Awaited<ReturnType<KeycloakVerifierService["verify"]>>,
  ): Promise<AuthenticatedUser> {
    // Preserve the existing mapping and exact provider value; never truncate or omit it.
    // Check before resolving identities so existing links cannot bypass this policy.
    if (this.installation && await this.installation.required()) throw new UnauthorizedException("Complete first-time setup.");
    const fullName = claims.name || claims.preferred_username;
    if (fullName && Array.from(fullName).length > 50)
      throw new OidcFullNameTooLongException();
    const identity = await this.prisma.userIdentity.findUnique({
      where: {
        provider_subject: {
          provider: IdentityProvider.KEYCLOAK,
          subject: claims.sub,
        },
      },
      include: { user: true },
    });
    let user = identity?.user;
    if (!user) {
      const existingEmail = claims.email
        ? await this.prisma.user.findUnique({
            where: { email: claims.email },
            select: { id: true },
          })
        : null;
      user = await this.prisma.user.create({
        data: {
          username: `keycloak-${claims.sub}`,
          email: existingEmail ? null : claims.email,
          fullName,
          identities: {
            create: {
              provider: IdentityProvider.KEYCLOAK,
              subject: claims.sub,
              providerUsername: claims.preferred_username,
            },
          },
        },
      });
    }
    if (!user.enabled)
      throw new UnauthorizedException("Session is invalid or expired.");
    if (identity && claims.preferred_username) {
      await this.prisma.userIdentity.update({
        where: { id: identity.id },
        data: { providerUsername: claims.preferred_username },
      });
    }
    const username = claims.preferred_username || user.username;
    return { userId: user.id, username, signInMethod: "OIDC", isAdmin: effectiveAccessLevel(user.accessLevel, user.username) === "ADMINISTRATOR" };
  }
}
