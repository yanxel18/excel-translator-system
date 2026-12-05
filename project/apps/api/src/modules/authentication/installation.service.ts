import { BadRequestException, ConflictException, ForbiddenException, Injectable, OnModuleInit } from "@nestjs/common";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { open, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaService } from "../persistence/prisma.service";
import { strictObject, requiredText, nullableEmail } from "../../common/management-validation";
import { hashPassword } from "./passwords";

@Injectable()
export class InstallationService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}
  private readonly path = join(tmpdir(), "translator-initial-secret");
  private readonly secret = randomBytes(32).toString("hex");

  async required() {
    return Boolean(await this.prisma.installation.findFirst({ where: { id: "default", initialized: false } }));
  }

  async onModuleInit() {
    if (!(await this.required())) return;
    const temporaryPath = `${this.path}.${randomUUID()}.tmp`;
    const temporaryFile = await open(temporaryPath, "wx", 0o600);
    try {
      try {
        await temporaryFile.writeFile(this.secret);
      } finally {
        await temporaryFile.close();
      }
      await rename(temporaryPath, this.path);
    } finally {
      await rm(temporaryPath, { force: true });
    }
  }

  async initialize(body: unknown) {
    if (!(await this.required())) throw new ConflictException("Setup has already completed.");
    const input = strictObject(body, ["secret", "username", "password", "email", "gid", "base"]);
    const secret = Buffer.from(typeof input.secret === "string" ? input.secret : "");
    if (secret.length !== this.secret.length || !timingSafeEqual(secret, Buffer.from(this.secret)))
      throw new ForbiddenException("Invalid installation secret.");
    const username = requiredText(input.username, "Username", 50);
    const gid = requiredText(input.gid, "GID", 50);
    const baseCode = requiredText(input.base, "Base", 20).toUpperCase();
    const email = nullableEmail(input.email);
    if (!email || typeof input.password !== "string" || input.password.length < 12 || input.password.length > 128)
      throw new BadRequestException("Enter a valid email and a password of 12 to 128 characters.");
    const passwordHash = await hashPassword(input.password);
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.installation.updateMany({ where: { id: "default", initialized: false }, data: { initialized: true } });
      if (!claimed.count) throw new ConflictException("Setup has already completed.");
      const base = await tx.base.upsert({ where: { code: baseCode }, create: { code: baseCode, name: baseCode }, update: {} });
      await tx.user.create({ data: { username, gid, email, baseId: base.id, passwordHash, accessLevel: "ADMINISTRATOR" } });
    });
    await rm(this.path, { force: true });
    return { initialized: true };
  }
}
