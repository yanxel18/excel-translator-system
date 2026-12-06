import { InstallationService } from "./installation.service";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  ForbiddenException,
  Optional,
  Patch,
  Post,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { Request } from "express";
import { AuthenticationService } from "./authentication.service";
import { KeycloakVerifierService } from "./keycloak-verifier.service";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { AdminAuthGuard } from "./admin-auth.guard";
import { strictObject } from "../../common/management-validation";
import { EmailSettingsService } from "./email-settings.service";

function credential(value: unknown, name: string, maxLength: number): string {
  if (typeof value !== "string" || !value.length || value.length > maxLength)
    throw new BadRequestException(`Invalid ${name}.`);
  return value;
}

@Controller("auth")
export class AuthenticationController {
  constructor(
    @Optional() private readonly installation: InstallationService | undefined,
    private readonly authService: AuthenticationService,
    private readonly keycloak: KeycloakVerifierService,
    @Optional() private readonly emailSettings?: EmailSettingsService,
  ) {}

  @Get("oidc/config")
  async oidcConfig() {
    return { ...await this.keycloak.getPublicConfig(), setupRequired: this.installation ? await this.installation.required() : false };
  }

  @Post("setup")
  setup(@Body() body: unknown) {
    if (!this.installation) throw new UnauthorizedException("First-time setup is unavailable.");
    return this.installation.initialize(body);
  }

  @Get("oidc/settings")
  @UseGuards(JwtAuthGuard, AdminAuthGuard)
  oidcSettings() {
    return this.keycloak.getSettings();
  }

  @Patch("oidc/settings")
  @UseGuards(JwtAuthGuard, AdminAuthGuard)
  updateOidcSettings(@Body() body: unknown, @Req() req: Request) {
    const settings = strictObject(body, [
      "mode",
      "enabled",
      "keycloakUrl",
      "realm",
      "clientId",
      "issuerUrl",
      "requiredGroup",
    ]);
    if (settings.mode === undefined && settings.enabled === undefined) {
      throw new BadRequestException("Authentication mode is required.");
    }
    if (
      settings.enabled !== undefined &&
      typeof settings.enabled !== "boolean"
    ) {
      throw new BadRequestException("OIDC enabled must be true or false.");
    }
    for (const [key, max] of Object.entries({
      mode: 16,
      keycloakUrl: 2048,
      realm: 128,
      clientId: 256,
      issuerUrl: 2048,
      requiredGroup: 512,
    })) {
      const value = settings[key];
      if (value != null && (typeof value !== "string" || value.length > max))
        throw new BadRequestException(`Invalid ${key}.`);
    }
    return this.keycloak.updateSettings(settings, (req as any).user?.userId);
  }

  @Post("login")
  async login(@Body() body: unknown) {
    const credentials = strictObject(body, ["username", "password"]);
    const user = await this.authService.validateUser(
      credential(credentials.username, "Username", 1024),
      credential(credentials.password, "Password", 1024),
    );
    if (!user) throw new UnauthorizedException("Invalid username or password.");
    return this.authService.login(user);
  }

  @Post("oidc/exchange")
  async exchangeKeycloakToken(@Body() body: unknown) {
    const payload = strictObject(body, ["accessToken"]);
    return this.authService.exchangeKeycloakToken(
      credential(payload.accessToken, "Access token", 32768),
    );
  }

  @Post("verify")
  async verifySession(@Body() body: unknown) {
    const payload = strictObject(body, ["token"]);
    const token = credential(payload.token, "Token", 32768);
    try {
      const decoded = await this.authService.verifySession(token);
      return { valid: true, user: decoded };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      return { valid: false, error: error.message };
    }
  }

  @Post("logout")
  @UseGuards(JwtAuthGuard)
  logout(@Req() req: Request) {
    const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) throw new UnauthorizedException("A bearer token is required.");
    return this.authService.revokeSession(token);
  }

  @Post("password/change")
  @UseGuards(JwtAuthGuard)
  async changeOwnPassword(@Req() req: Request, @Body() body: unknown) {
    if ((req as any).user?.signInMethod === "OIDC" || (await this.keycloak.getSettings()).mode === "OIDC") {
      throw new ForbiddenException("Contact your administrator for password assistance.");
    }
    return this.authService.changeOwnPassword((req as any).user?.userId, body);
  }

  @Post("password/forgot")
  requestPasswordReset(@Body() body: unknown) {
    return this.authService.requestPasswordReset(body);
  }

  @Post("password/reset")
  resetPassword(@Body() body: unknown) {
    return this.authService.resetPassword(body);
  }

  @Get("email/settings")
  @UseGuards(JwtAuthGuard, AdminAuthGuard)
  emailSettingsGet() {
    if (!this.emailSettings) throw new UnauthorizedException("Email settings are unavailable.");
    return this.emailSettings.get();
  }

  @Patch("email/settings")
  @UseGuards(JwtAuthGuard, AdminAuthGuard)
  emailSettingsUpdate(@Body() body: unknown) {
    if (!this.emailSettings) throw new UnauthorizedException("Email settings are unavailable.");
    return this.emailSettings.update(body);
  }

  @Post("email/settings/test")
  @UseGuards(JwtAuthGuard, AdminAuthGuard)
  emailSettingsTest(@Body() body: unknown) {
    if (!this.emailSettings) throw new UnauthorizedException("Email settings are unavailable.");
    const input = strictObject(body, ["recipient"]);
    return this.emailSettings.sendTest(input.recipient);
  }
}
