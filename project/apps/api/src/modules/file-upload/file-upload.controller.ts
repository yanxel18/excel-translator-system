import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  Req,
  UseGuards,
} from "@nestjs/common";
import { FileUploadService } from "./file-upload.service";
import { DatabaseJobManagementService } from "../job-management/database-job-management.service";
import { JwtAuthGuard } from "../authentication/jwt-auth.guard";
import { UploadAdmissionInterceptor, UploadRequest } from "./upload-admission.interceptor";
import { CreateJobsGuard } from "../access-control/create-jobs.guard";

@Controller("upload")
@UseGuards(JwtAuthGuard, CreateJobsGuard)
export class FileUploadController {
  constructor(
    private readonly uploads: FileUploadService,
    private readonly jobs: DatabaseJobManagementService,
  ) {}

  @Post()
  @UseInterceptors(UploadAdmissionInterceptor)
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: UploadRequest,
  ) {
    const workbook = await this.uploads.uploadFile(file);
    return this.jobs.createJob(
      file.originalname,
      String((req as any).user?.userId ?? "local-user"),
      workbook,
      req.uploadIdentity,
    );
  }
}
