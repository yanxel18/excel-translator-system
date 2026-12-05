import { Module } from "@nestjs/common";
import { AuthenticationModule } from "../authentication/authentication.module";
import { ProductSurfacesController } from "./product-surfaces.controller";
import { ProductSurfacesResolver } from "./graphql.resolver";
import { ProductSurfacesService } from "./product-surfaces.service";
import { NotificationsModule } from "../notifications/notifications.module";
import { ArtifactCleanupService } from "./artifact-cleanup.service";

@Module({
  imports: [AuthenticationModule, NotificationsModule],
  controllers: [ProductSurfacesController],
  providers: [ProductSurfacesService, ProductSurfacesResolver, ArtifactCleanupService],
  exports: [ProductSurfacesService],
})
export class ProductSurfacesModule {}
