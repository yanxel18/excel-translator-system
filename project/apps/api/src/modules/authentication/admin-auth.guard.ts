import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { AccessPolicyService } from "../access-control/access-policy.service";

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(private readonly policies: AccessPolicyService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const path = `${String(request.baseUrl ?? "")}${String(request.route?.path ?? request.path ?? "")}`;
    if (path.includes("access-policy") && !request.user?.isAdmin)
      throw new ForbiddenException("Administrator access is required to change access policy.");
    const settingsPath = path.includes("application-settings") || path.includes("maintenance-schedule") ||
      path.includes("access-policy") || path.includes("oidc/settings") || path.includes("email/settings");
    const capability = settingsPath ? "systemSettings" : "systemAdmin";
    if (request.user?.isAdmin) {
      if (!(await this.policies.allows("ADMINISTRATOR", capability)))
        throw new ForbiddenException("This administrator capability is disabled by access policy.");
    } else {
      await this.policies.require(String(request.user?.userId ?? ""), capability);
    }
    return true;
  }
}
