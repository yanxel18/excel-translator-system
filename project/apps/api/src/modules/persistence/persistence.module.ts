import { Global, Module } from "@nestjs/common";
import { PrismaService } from "./prisma.service";
import { AccessPolicyService } from "../access-control/access-policy.service";

@Global()
@Module({ providers: [PrismaService, AccessPolicyService], exports: [PrismaService, AccessPolicyService] })
export class PersistenceModule {}
