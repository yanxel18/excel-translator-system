import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Optional,
  Query,
  Req,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { Request } from "express";
import { KeycloakVerifierService } from "../authentication/keycloak-verifier.service";
import { JwtAuthGuard } from "../authentication/jwt-auth.guard";
import { ProductSurfacesService } from "./product-surfaces.service";
import {
  choice,
  requiredText,
  strictObject,
  uuid,
} from "../../common/management-validation";
import { parseHistoryQuery } from "./history-query";
import { AccessPolicyService } from "../access-control/access-policy.service";

@Controller()
@UseGuards(JwtAuthGuard)
export class ProductSurfacesController {
  constructor(private readonly service: ProductSurfacesService, private readonly policies: AccessPolicyService, @Optional() private readonly keycloak?: KeycloakVerifierService) {}

  private async canChangePassword(req: Request) {
    return (req as any).user?.signInMethod === "LOCAL" && (!this.keycloak || (await this.keycloak.getSettings()).mode !== "OIDC");
  }
  private owner(req: Request): string {
    return String((req as any).user?.userId);
  }
  private getHistory(ownerId: string, input: unknown) {
    const query = parseHistoryQuery(input);
    const legacy = Object.keys(input as Record<string, unknown>).every(
      (key) => key === "cursor" || key === "page",
    );
    return legacy
      ? this.service.history(ownerId, query.cursor, query.page)
      : this.service.history(ownerId, query);
  }

  @Get("jobs/history") async history(@Req() req: Request, @Query() query: unknown) {
    await this.policies.require(this.owner(req), "jobs");
    return this.getHistory(this.owner(req), query);
  }
  @Get("history") async historyList(@Req() req: Request, @Query() query: unknown) {
    await this.policies.require(this.owner(req), "jobs");
    return this.getHistory(this.owner(req), query);
  }
  @Get("jobs/:id/preview") async preview(
    @Param("id") id: string,
    @Req() req: Request,
    @Query() query: unknown,
  ) {
    await this.policies.require(this.owner(req), "jobs");
    const { version = "translated" } = strictObject(query, ["version"]);
    return this.service.preview(
      uuid(id),
      this.owner(req),
      choice(version, ["source", "translated"] as const, "preview version"),
    );
  }
  @Get("jobs/:id/preview-file")
  @Header("Cache-Control", "no-store")
  async previewFile(
    @Param("id") id: string,
    @Req() req: Request,
    @Query() query: unknown,
  ) {
    await this.policies.require(this.owner(req), "jobs");
    const { version = "translated" } = strictObject(query, ["version"]);
    const file = await this.service.previewFile(
      uuid(id),
      this.owner(req),
      choice(version, ["source", "translated"] as const, "preview version"),
    );
    return new StreamableFile(
      file.stream,
      {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        disposition: "inline",
        length: file.size,
      },
    ).setErrorHandler((_error, response) => {
      if (!response.headersSent) response.statusCode = 500;
      response.end();
    });
  }
  @Delete("jobs/:id") async deleteJob(@Param("id") id: string, @Req() req: Request) {
    await this.policies.require(this.owner(req), "jobs");
    return this.service.deleteHistoryItem(uuid(id), this.owner(req));
  }
  @Get("profile") async profile(@Req() req: Request) {
    const profile = await this.service.getProfile(
      this.owner(req),
      Boolean((req as any).user?.isAdmin),
    );
    return {
      ...profile,
      canChangePassword: await this.canChangePassword(req),
      accessPolicy: await this.policies.forUser(this.owner(req)),
    };
  }
  @Patch("profile") async updateProfile(@Req() req: Request, @Body() body: unknown) {
    await this.policies.require(this.owner(req), "profile");
    const profile = await this.service.updateProfile(
      this.owner(req),
      strictObject(body, ["fullName", "email"]),
      Boolean((req as any).user?.isAdmin),
    );
    return { ...profile, canChangePassword: await this.canChangePassword(req) };
  }
  @Get("changelog") changelog(@Query() query: unknown) {
    const { cursor } = strictObject(query, ["cursor"]);
    return this.service.changelog(
      cursor === undefined ? undefined : requiredText(cursor, "Cursor", 128),
    );
  }
}
