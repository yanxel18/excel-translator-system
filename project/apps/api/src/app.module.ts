import { Module } from "@nestjs/common";
import { FileUploadModule } from "./modules/file-upload/file-upload.module";
import { TextExtractionModule } from "./modules/text-extraction/text-extraction.module";
import { TranslationModule } from "./modules/translation/translation.module";
import { JobManagementModule } from "./modules/job-management/job-management.module";
import { AuthenticationModule } from "./modules/authentication/authentication.module";
import { ProgressTrackingModule } from "./modules/progress-tracking/progress-tracking.module";
import { PersistenceModule } from "./modules/persistence/persistence.module";
import { VocabularyModule } from "./modules/vocabulary/vocabulary.module";
import { GraphQLSchemaBuilderModule } from "@nestjs/graphql";
import { ProductSurfacesModule } from "./modules/product-surfaces/product-surfaces.module";
import { AdminUsersModule } from "./modules/admin-users/admin-users.module";
import { BaseModule } from "./modules/base-management/base.module";
import { SystemInfoModule } from "./modules/system-info/system-info.module";
import { MaintenanceModule } from "./modules/maintenance/maintenance.module";
import { AccessControlModule } from "./modules/access-control/access-control.module";

@Module({
  imports: [
    PersistenceModule,
    FileUploadModule,
    TextExtractionModule,
    TranslationModule,
    ProductSurfacesModule,
    JobManagementModule,
    AuthenticationModule,
    AdminUsersModule,
    BaseModule,
    SystemInfoModule,
    MaintenanceModule,
    AccessControlModule,
    ProgressTrackingModule,
    VocabularyModule,
    GraphQLSchemaBuilderModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
