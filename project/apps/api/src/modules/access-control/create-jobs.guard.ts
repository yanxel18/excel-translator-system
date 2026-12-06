import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { AccessPolicyService } from "./access-policy.service";

@Injectable()
export class CreateJobsGuard implements CanActivate {
  constructor(private readonly policies: AccessPolicyService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    await this.policies.require(String(request.user?.userId ?? ""), "createJobs");
    return true;
  }
}
