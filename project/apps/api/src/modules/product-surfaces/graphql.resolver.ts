import { Args, Context, ID, Mutation, Query, Resolver } from "@nestjs/graphql";
import { ProductSurfacesService } from "./product-surfaces.service";
import {
  ChangelogPage,
  JobPage,
  MutationResult,
  NotificationPage,
  ProfileRecord,
  WorkbookPreview,
} from "./graphql.types";
import { NotificationsService } from "../notifications/notifications.service";
import { choice, requiredText, uuid } from "../../common/management-validation";
import { AccessPolicyService } from "../access-control/access-policy.service";

@Resolver()
export class ProductSurfacesResolver {
  constructor(
    private readonly surfaces: ProductSurfacesService,
    private readonly notificationsService: NotificationsService,
    private readonly policies: AccessPolicyService,
  ) {}
  private owner(context: any): string {
    return String(context.req.user.userId);
  }

  @Query(() => JobPage)
  history(
    @Context() context: any,
    @Args("cursor", { type: () => String, nullable: true }) cursor?: string,
  ) {
    const owner = this.owner(context);
    const validCursor = cursor == null ? undefined : uuid(cursor);
    const operation = () => this.surfaces.history(owner, validCursor);
    return this.policies.require(owner, "jobs").then(operation);
  }

  @Query(() => ProfileRecord)
  profile(@Context() context: any) {
    return this.surfaces.getProfile(this.owner(context));
  }

  @Query(() => NotificationPage)
  notifications(
    @Context() context: any,
    @Args("cursor", { type: () => String, nullable: true }) cursor?: string,
  ) {
    const owner = this.owner(context);
    const validCursor = cursor == null ? undefined : uuid(cursor);
    const operation = () => this.notificationsService.list(owner, validCursor);
    return this.policies.require(owner, "notices").then(operation);
  }

  @Query(() => ChangelogPage)
  changelog(
    @Args("cursor", { type: () => String, nullable: true }) cursor?: string,
  ) {
    return this.surfaces.changelog(
      cursor == null ? undefined : requiredText(cursor, "Cursor", 128),
    );
  }

  @Query(() => WorkbookPreview)
  preview(
    @Context() context: any,
    @Args("jobId", { type: () => ID }) jobId: string,
    @Args("version", { type: () => String, nullable: true })
    version = "translated",
  ) {
    const owner = this.owner(context);
    const id = uuid(jobId);
    const selectedVersion = choice(
        version ?? "translated",
        ["source", "translated"] as const,
        "preview version",
      );
    const operation = () => this.surfaces.preview(id, owner, selectedVersion);
    return this.policies.require(owner, "jobs").then(operation);
  }

  @Query(() => String)
  downloadUrl(
    @Context() context: any,
    @Args("jobId", { type: () => ID }) jobId: string,
  ) {
    const owner = this.owner(context);
    const id = uuid(jobId);
    const operation = () => this.surfaces.downloadUrl(id, owner);
    return this.policies.require(owner, "jobs").then(operation);
  }

  @Mutation(() => MutationResult)
  deleteHistoryItem(
    @Context() context: any,
    @Args("id", { type: () => ID }) id: string,
  ) {
    const owner = this.owner(context);
    const jobId = uuid(id);
    const operation = () => this.surfaces.deleteHistoryItem(jobId, owner);
    return this.policies.require(owner, "jobs").then(operation);
  }

  @Mutation(() => ProfileRecord)
  updateProfile(
    @Context() context: any,
    @Args("fullName", { type: () => String, nullable: true }) fullName?: string,
    @Args("email", { type: () => String, nullable: true }) email?: string,
  ) {
    const owner = this.owner(context);
    const input = {
      fullName,
      email,
    };
    const operation = () => this.surfaces.updateProfile(owner, input);
    return this.policies.require(owner, "profile").then(operation);
  }

  @Mutation(() => MutationResult)
  markNotificationRead(
    @Context() context: any,
    @Args("id", { type: () => ID }) id: string,
  ) {
    const owner = this.owner(context);
    const notificationId = uuid(id);
    const operation = () => this.notificationsService.markRead(owner, notificationId);
    return this.policies.require(owner, "notices").then(operation);
  }
}
