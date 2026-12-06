import { Module } from "@nestjs/common";
import { TextExtractionController } from "./text-extraction.controller";
import { TextExtractionService } from "./text-extraction.service";
import { AuthenticationModule } from "../authentication/authentication.module";
import { CreateJobsGuard } from "../access-control/create-jobs.guard";

@Module({
  imports: [AuthenticationModule],
  controllers: [TextExtractionController],
  providers: [TextExtractionService, CreateJobsGuard],
  exports: [TextExtractionService],
})
export class TextExtractionModule {}
