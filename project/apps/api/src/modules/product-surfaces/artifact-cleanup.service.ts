import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";
import { unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { PrismaService } from "../persistence/prisma.service";

@Injectable()
export class ArtifactCleanupService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ArtifactCleanupService.name);
  private readonly dataDir = resolve(process.env.DATA_DIR || join(process.cwd(), "data"));
  private timer?: ReturnType<typeof setInterval>;
  private running?: Promise<void>;

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap(): void {
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 5 * 60 * 1000);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }

  private schedule(): void {
    if (this.running) return;
    this.running = this.sweep().catch((error: unknown) => {
      this.logger.error("Workbook cleanup queue could not be processed.", error instanceof Error ? error.stack : undefined);
    }).finally(() => { this.running = undefined; });
  }

  private async sweep(): Promise<void> {
    const pending = await this.prisma.artifactCleanup.findMany({
      orderBy: [{ attempts: "asc" }, { createdAt: "asc" }], take: 25,
      select: { jobId: true },
    });
    for (const item of pending) await this.cleanup(item.jobId);
  }

  async cleanup(jobId: string): Promise<boolean> {
    const item = await this.prisma.artifactCleanup.findUnique({ where: { jobId } });
    if (!item) return true;
    const samePath = (actual: string, expected: string) => {
      const left = resolve(actual), right = resolve(expected);
      return process.platform === "win32" ? left.toLowerCase() === right.toLowerCase() : left === right;
    };
    const safeId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.jobId);
    const source = join(this.dataDir, `${item.jobId}.source.xlsx`);
    const output = join(this.dataDir, `${item.jobId}.translated.xlsx`);
    if (!safeId || !samePath(item.sourcePath, source) || (item.outputPath && !samePath(item.outputPath, output)))
      return this.defer(jobId, "Artifact paths require operator review.");
    try {
      for (const path of [source, ...(item.outputPath ? [output] : [])]) {
        try { await unlink(path); }
        catch (error) {
          if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) throw error;
        }
      }
      await this.prisma.artifactCleanup.deleteMany({ where: { jobId } });
      return true;
    } catch {
      return this.defer(jobId, "File cleanup failed and will be retried.");
    }
  }

  private async defer(jobId: string, lastError: string): Promise<false> {
    await this.prisma.artifactCleanup.updateMany({ where: { jobId }, data: { attempts: { increment: 1 }, lastError } });
    this.logger.warn(`Workbook cleanup is pending for job ${jobId}.`);
    return false;
  }
}
