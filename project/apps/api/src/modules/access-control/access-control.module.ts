import { Module } from "@nestjs/common";
import { AuthenticationModule } from "../authentication/authentication.module";
import { AccessPolicyController } from "./access-policy.controller";

@Module({ imports: [AuthenticationModule], controllers: [AccessPolicyController] })
export class AccessControlModule {}
