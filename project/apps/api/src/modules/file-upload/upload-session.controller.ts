import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthenticatedUser } from "../authentication/authentication.service";
import { JwtAuthGuard } from "../authentication/jwt-auth.guard";
import { UploadSessionService } from "./upload-session.service";
import { CreateJobsGuard } from "../access-control/create-jobs.guard";

type AuthenticatedRequest = Request & { user: AuthenticatedUser };

@Controller("upload-sessions")
@UseGuards(JwtAuthGuard)
export class UploadSessionController {
  constructor(private readonly sessions: UploadSessionService) {}

  @Post()
  @UseGuards(CreateJobsGuard)
  async create(
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.withRetryHeader(response, async () =>
      this.sessions.toPublicResponse(await this.sessions.create(request.user.userId, body)),
    );
  }

  @Get(":id")
  getStatus(@Param("id") id: string, @Req() request: AuthenticatedRequest) {
    return this.sessions.getStatus(request.user.userId, id);
  }

  @Delete(":id")
  // Ownership is checked by the session service; allow cleanup after permission revocation.
  async cancel(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.withRetryHeader(response, () => this.sessions.cancel(request.user.userId, id));
  }

  @Post(":id/completion")
  @UseGuards(CreateJobsGuard)
  async complete(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.withRetryHeader(response, () => this.sessions.complete(request.user.userId, id));
  }

  @Put(":id/chunks/:index")
  @UseGuards(CreateJobsGuard)
  async putChunk(
    @Param("id") id: string,
    @Param("index") index: string,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.withRetryHeader(response, () =>
      this.sessions.receiveChunk(request.user.userId, id, index, request),
    );
  }

  private async withRetryHeader<T>(response: Response, operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof HttpException) {
        const body = error.getResponse();
        if (
          typeof body === "object" &&
          body !== null &&
          "code" in body &&
          (body.code === "UPLOAD_BUSY" || body.code === "UPLOAD_CAPACITY_BUSY")
        )
          response.setHeader("Retry-After", "1");
      }
      throw error;
    }
  }
}
