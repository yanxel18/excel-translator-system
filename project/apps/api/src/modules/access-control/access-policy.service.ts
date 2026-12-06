import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { AccessLevel } from "../../generated/prisma/client";
import { PrismaService } from "../persistence/prisma.service";
import { effectiveAccessLevel } from "./access-level";

export const ACCESS_CAPABILITIES = [
  "createJobs",
  "jobs",
  "vocabularyRead",
  "vocabularyCreate",
  "vocabularyEdit",
  "systemAdmin",
  "systemSettings",
  "profile",
  "notices",
] as const;
export type AccessCapability = (typeof ACCESS_CAPABILITIES)[number];
export type RolePermissions = Record<AccessCapability, boolean>;
export type AccessPolicyValue = {
  version: number;
  roles: Record<AccessLevel, RolePermissions>;
  vocabularySharingAcrossBases: boolean;
};
export type EffectiveAccessPolicy = {
  role: AccessLevel;
  capabilities: RolePermissions;
  vocabularySharingAcrossBases: boolean;
};

export const DEFAULT_ACCESS_POLICY: Omit<AccessPolicyValue, "version"> = {
  roles: {
    ADMINISTRATOR: {
      createJobs: true, jobs: true, vocabularyRead: true, vocabularyCreate: true,
      vocabularyEdit: true, systemAdmin: true, systemSettings: true, profile: true, notices: true,
    },
    MODERATOR: {
      createJobs: true, jobs: true, vocabularyRead: true, vocabularyCreate: true,
      vocabularyEdit: true, systemAdmin: false, systemSettings: false, profile: true, notices: true,
    },
    GENERAL: {
      createJobs: true, jobs: true, vocabularyRead: true, vocabularyCreate: false,
      vocabularyEdit: false, systemAdmin: false, systemSettings: false, profile: true, notices: true,
    },
  },
  vocabularySharingAcrossBases: true,
};

const levels: AccessLevel[] = ["ADMINISTRATOR", "MODERATOR", "GENERAL"];

@Injectable()
export class AccessPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<AccessPolicyValue> {
    let row;
    try {
      row = await this.prisma.accessPolicy.findUnique({ where: { id: "default" } });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2021")
        throw new ServiceUnavailableException("The access policy is unavailable. Check database migrations and restore the saved policy before using protected features.");
      throw error;
    }
    if (!row) throw new ServiceUnavailableException("The access policy is missing. Restore the policy before using protected features.");
    const policy = this.validate(row.permissions, false);
    return { ...policy, version: row.version };
  }

  async allows(level: AccessLevel | null | undefined, capability: AccessCapability): Promise<boolean> {
    if (!ACCESS_CAPABILITIES.includes(capability)) return false;
    const policy = await this.get();
    const role = level ?? "GENERAL";
    return levels.includes(role) && policy.roles[role][capability] === true;
  }

  async require(userId: string, capability: AccessCapability): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { accessLevel: true, username: true } });
    if (!user) throw new NotFoundException("User not found.");
    if (!(await this.allows(effectiveAccessLevel(user.accessLevel, user.username), capability)))
      throw new ForbiddenException("This capability is disabled by access policy.");
  }

  async forUser(userId: string): Promise<EffectiveAccessPolicy> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { accessLevel: true, username: true } });
    if (!user) throw new NotFoundException("User not found.");
    const policy = await this.get();
    const role = effectiveAccessLevel(user.accessLevel, user.username);
    return { role, capabilities: policy.roles[role], vocabularySharingAcrossBases: policy.vocabularySharingAcrossBases };
  }

  async update(actorId: string, raw: unknown): Promise<AccessPolicyValue> {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      throw new BadRequestException("Access policy details are required.");
    const input = raw as Record<string, unknown>;
    if (Object.keys(input).some((key) => !["version", "roles", "vocabularySharingAcrossBases"].includes(key)))
      throw new BadRequestException("Access policy contains an unsupported field.");
    if (!Number.isSafeInteger(input.version) || (input.version as number) < 1)
      throw new BadRequestException("A valid policy version is required.");
    const policy = this.validate({ roles: input.roles, vocabularySharingAcrossBases: input.vocabularySharingAcrossBases }, true);
    if (!policy.roles.ADMINISTRATOR.systemAdmin || !policy.roles.ADMINISTRATOR.systemSettings)
      throw new BadRequestException("Administrator access to user management and policy settings must remain enabled.");
    const changed = await this.prisma.$transaction(async (tx) => {
      const result = await tx.accessPolicy.updateMany({
        where: { id: "default", version: input.version as number },
        data: { permissions: policy, version: { increment: 1 } },
      });
      if (result.count !== 1) throw new ConflictException("Access policy changed. Reload and try again.");
      await tx.managementAudit.create({
        data: {
          actorId,
          action: "ACCESS_POLICY_UPDATED",
          targetType: "ACCESS_POLICY",
          targetId: "default",
          changes: { version: input.version as number, permissions: policy },
        },
      });
      return tx.accessPolicy.findUniqueOrThrow({ where: { id: "default" } });
    });
    return { ...policy, version: changed.version };
  }

  private validate(raw: unknown, strict: boolean): Omit<AccessPolicyValue, "version"> {
    const value = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
    const roleMap = value.roles && typeof value.roles === "object" && !Array.isArray(value.roles)
      ? value.roles as Record<string, unknown> : {};
    const roles = {} as Record<AccessLevel, RolePermissions>;
    for (const level of levels) {
      const supplied = roleMap[level] && typeof roleMap[level] === "object" && !Array.isArray(roleMap[level])
        ? roleMap[level] as Record<string, unknown> : {};
      if (strict && Object.keys(supplied).some((key) => !ACCESS_CAPABILITIES.includes(key as AccessCapability)))
        throw new BadRequestException(`Unsupported capability in ${level} policy.`);
      const permissions = {} as RolePermissions;
      for (const capability of ACCESS_CAPABILITIES) {
        const candidate = supplied[capability];
        if (strict && typeof candidate !== "boolean")
          throw new BadRequestException(`A boolean value is required for ${level}.${capability}.`);
        permissions[capability] = typeof candidate === "boolean" ? candidate : false;
      }
      roles[level] = permissions;
    }
    const sharing = value.vocabularySharingAcrossBases;
    if (strict && typeof sharing !== "boolean")
      throw new BadRequestException("A boolean vocabulary sharing setting is required.");
    return { roles, vocabularySharingAcrossBases: typeof sharing === "boolean" ? sharing : false };
  }
}
