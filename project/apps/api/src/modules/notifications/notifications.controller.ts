import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Request } from "express";
import { JwtAuthGuard } from "../authentication/jwt-auth.guard";
import { strictObject, uuid } from "../../common/management-validation";
import { NotificationsService } from "./notifications.service";
import { AccessPolicyService } from "../access-control/access-policy.service";

@Controller("notifications")
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly service: NotificationsService, private readonly policies: AccessPolicyService) {}
  private owner(req: Request): string {
    return String((req as any).user?.userId);
  }

  @Get() async list(@Req() req: Request, @Query() query: unknown) {
    await this.policies.require(this.owner(req), "notices");
    const { cursor } = strictObject(query, ["cursor"]);
    return this.service.list(
      this.owner(req),
      cursor === undefined ? undefined : uuid(cursor),
    );
  }

  @Get("unread-count") async countUnread(@Req() req: Request) {
    await this.policies.require(this.owner(req), "notices");
    return this.service.countUnread(this.owner(req));
  }

  @Patch(":id/read") async markRead(@Req() req: Request, @Param("id") id: string) {
    await this.policies.require(this.owner(req), "notices");
    return this.service.markRead(this.owner(req), uuid(id));
  }

  @Delete(":id") async remove(@Req() req: Request, @Param("id") id: string) {
    await this.policies.require(this.owner(req), "notices");
    return this.service.delete(this.owner(req), uuid(id));
  }
}
