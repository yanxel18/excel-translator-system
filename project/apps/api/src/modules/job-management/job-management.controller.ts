import {
  Body,
  Controller,
  Post,
  Get,
  Param,
  Query,
  Put,
  Patch,
  Req,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { Request } from "express";
import { DatabaseJobManagementService } from "./database-job-management.service";
import { JwtAuthGuard } from "../authentication/jwt-auth.guard";
import { choice, strictObject, uuid } from "../../common/management-validation";
import { AccessPolicyService } from "../access-control/access-policy.service";

@Controller("jobs")
@UseGuards(JwtAuthGuard)
export class JobManagementController {
  constructor(private readonly service: DatabaseJobManagementService, private readonly policies: AccessPolicyService) {}
  private owner(req: Request): string {
    return String((req as any).user?.userId ?? "local-user");
  }

  @Post(":id/start") async start(@Param("id") id: string, @Req() req: Request) {
    await this.policies.require(this.owner(req), "jobs");
    await this.policies.require(this.owner(req), "createJobs");
    return this.service.startJob(uuid(id), this.owner(req));
  }
  @Post(":id/retry") async retry(@Param("id") id: string, @Req() req: Request) {
    await this.policies.require(this.owner(req), "jobs");
    await this.policies.require(this.owner(req), "createJobs");
    return this.service.retryJob(uuid(id), this.owner(req));
  }
  @Get(":id") async get(@Param("id") id: string, @Req() req: Request) {
    await this.policies.require(this.owner(req), "jobs");
    return this.service.getJob(uuid(id), this.owner(req));
  }
  @Patch(":id/settings") async updateSettings(
    @Param("id") id: string,
    @Req() req: Request,
    @Body()
    body: {
      selectedSheets?: unknown;
      sourceLanguage?: unknown;
      targetLanguage?: unknown;
      vocabularyGroupId?: unknown;
    },
  ) {
    await this.policies.require(this.owner(req), "jobs");
    return this.service.updateJobSettings(
      uuid(id),
      this.owner(req),
      strictObject(body, [
        "selectedSheets",
        "sourceLanguage",
        "targetLanguage",
        "vocabularyGroupId",
      ]),
    );
  }
  @Get() async list(@Req() req: Request) {
    await this.policies.require(this.owner(req), "jobs");
    return this.service.getJobList(this.owner(req));
  }
  @Put(":id/cancel") async cancel(@Param("id") id: string, @Req() req: Request) {
    await this.policies.require(this.owner(req), "jobs");
    return this.service.cancelJob(uuid(id), this.owner(req));
  }

  @Get(":id/download") async download(
    @Param("id") id: string,
    @Req() req: Request,
    @Query() query: unknown,
  ) {
    await this.policies.require(this.owner(req), "jobs");
    const { version = "translated" } = strictObject(query, ["version"]);
    const selected = choice(version, ["original", "translated"] as const, "download version");
    const file = await this.service.getDownload(uuid(id), this.owner(req), selected);
    return new StreamableFile(file.stream, {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      disposition: `attachment; filename="workbook.xlsx"; filename*=UTF-8''${encodeURIComponent(file.fileName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
      length: file.size,
    }).setErrorHandler((_error, response) => {
      if (!response.headersSent) response.statusCode = 500;
      response.end();
    });
  }
}
