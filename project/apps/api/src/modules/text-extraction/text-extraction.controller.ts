import { Controller, Post, Body, UseGuards } from "@nestjs/common";
import { TextExtractionService } from "./text-extraction.service";
import { JwtAuthGuard } from "../authentication/jwt-auth.guard";
import { strictObject } from "../../common/management-validation";
import { workbookBuffer } from "../../common/workbook-input-validation";
import { CreateJobsGuard } from "../access-control/create-jobs.guard";

@Controller("extract")
@UseGuards(JwtAuthGuard, CreateJobsGuard)
export class TextExtractionController {
  constructor(private readonly textExtractionService: TextExtractionService) {}

  @Post()
  async extractText(@Body() payload: unknown) {
    const input = strictObject(payload, ["fileBuffer"]);
    return this.textExtractionService.extractTextFromXlsx(
      workbookBuffer(input.fileBuffer),
    );
  }
}
