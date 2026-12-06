import { Body, Controller, Get, Patch, Req, UseGuards } from "@nestjs/common";
import { Request } from "express";
import { AdminAuthGuard } from "../authentication/admin-auth.guard";
import { JwtAuthGuard } from "../authentication/jwt-auth.guard";
import { AccessPolicyService } from "./access-policy.service";

@Controller("admin/access-policy")
@UseGuards(JwtAuthGuard, AdminAuthGuard)
export class AccessPolicyController {
  constructor(private readonly policies: AccessPolicyService) {}

  @Get()
  get() {
    return this.policies.get();
  }

  @Patch()
  update(@Req() request: Request & { user: { userId: string } }, @Body() body: unknown) {
    return this.policies.update(request.user.userId, body);
  }
}
