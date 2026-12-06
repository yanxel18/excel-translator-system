import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Language } from "../../generated/prisma/client";
import { PrismaService } from "../persistence/prisma.service";
import { isSupportedLanguagePair } from "../job-management/language-pairs";
import { requiredText } from "../../common/management-validation";
import { AccessPolicyService } from "../access-control/access-policy.service";
import { effectiveAccessLevel } from "../access-control/access-level";

const MAX_GROUP_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_TERM_LENGTH = 200;
const MAX_ENTRIES_PER_GROUP = 500;

interface GroupInput {
  name?: unknown;
  description?: unknown;
  sourceLanguage?: unknown;
  targetLanguage?: unknown;
}

interface EntryInput {
  source?: unknown;
  target?: unknown;
}

@Injectable()
export class VocabularyService {
  constructor(private readonly prisma: PrismaService, private readonly policies: AccessPolicyService) {}

  private async actor(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { accessLevel: true, baseId: true, username: true } });
    if (!user) throw new NotFoundException("User not found.");
    return { ...user, accessLevel: effectiveAccessLevel(user.accessLevel, user.username) };
  }

  private async canEdit(actorId: string, groupId?: string) {
    const actor = await this.actor(actorId);
    if (!(await this.policies.allows(actor.accessLevel, groupId ? "vocabularyEdit" : "vocabularyCreate"))) return false;
    if (!groupId) return true;
    const group = await this.prisma.vocabularyGroup.findUnique({
      where: { id: groupId },
      select: { ownerId: true, owner: { select: { accessLevel: true, baseId: true, username: true } } },
    });
    if (!group) throw new NotFoundException("Vocabulary group not found.");
    if (actor.accessLevel === "ADMINISTRATOR") return true;
    return effectiveAccessLevel(group.owner.accessLevel, group.owner.username) !== "ADMINISTRATOR" &&
      (actor.baseId ? group.owner.baseId === actor.baseId : group.ownerId === actorId);
  }

  private async group(id: string, ownerId: string) {
    if (!(await this.canEdit(ownerId, id))) throw new NotFoundException("Vocabulary group not found.");
    const group = await this.prisma.vocabularyGroup.findUnique({ where: { id } });
    if (!group) throw new NotFoundException("Vocabulary group not found.");
    return group;
  }

  private languagePair(
    source: unknown,
    target: unknown,
  ): asserts source is Language {
    if (!isSupportedLanguagePair(source, target)) {
      throw new BadRequestException(
        "Choose two different supported languages.",
      );
    }
  }

  private async unique<T>(operation: Promise<T>): Promise<T> {
    try {
      return await operation;
    } catch (error) {
      if ((error as { code?: string })?.code === "P2002")
        throw new ConflictException(
          "A vocabulary group or term with that value already exists.",
        );
      throw error;
    }
  }

  private async visibility(ownerId: string) {
    const actor = await this.actor(ownerId);
    if (!(await this.policies.allows(actor.accessLevel, "vocabularyRead")))
      throw new ForbiddenException("Vocabulary access is disabled by access policy.");
    const policy = await this.policies.get();
    const where = actor.accessLevel === "ADMINISTRATOR"
      ? {}
      : actor.accessLevel === "MODERATOR"
        ? {
            owner: {
              OR: [{ accessLevel: { not: "ADMINISTRATOR" as const } }, { accessLevel: null }],
              ...(!policy.vocabularySharingAcrossBases && actor.baseId ? { baseId: actor.baseId } : {}),
            },
            ...(!policy.vocabularySharingAcrossBases && !actor.baseId ? { ownerId } : {}),
          }
        : policy.vocabularySharingAcrossBases
          ? {}
          : actor.baseId ? { owner: { baseId: actor.baseId } } : { ownerId };
    return { actor, where };
  }

  async findForTranslation(ownerId: string, groupId: string, sourceLanguage: Language, targetLanguage: Language) {
    const { actor, where } = await this.visibility(ownerId);
    const group = await this.prisma.vocabularyGroup.findFirst({
      where: { ...where, id: groupId, sourceLanguage, targetLanguage },
      include: {
        entries: { select: { source: true, target: true } },
        owner: { select: { accessLevel: true, username: true } },
      },
    });
    if (!group) return null;
    const { owner, ...visibleGroup } = group;
    if (actor.accessLevel === "MODERATOR" &&
        effectiveAccessLevel(owner.accessLevel, owner.username) === "ADMINISTRATOR")
      return null;
    return visibleGroup;
  }

  async list(ownerId: string) {
    const { actor, where } = await this.visibility(ownerId);
    const groups = await this.prisma.vocabularyGroup.findMany({
      where,
      include: {
        entries: { orderBy: { source: "asc" } },
        owner: { select: { accessLevel: true, baseId: true, username: true } },
      },
      orderBy: { name: "asc" },
    });
    const canEditVocabulary = await this.policies.allows(actor.accessLevel, "vocabularyEdit");
    return groups.filter(({ owner }) =>
      actor.accessLevel !== "MODERATOR" ||
      effectiveAccessLevel(owner.accessLevel, owner.username) !== "ADMINISTRATOR"
    ).map(({ owner, ...group }) => ({
      ...group,
      canEdit: canEditVocabulary && (actor.accessLevel === "ADMINISTRATOR" ||
        (effectiveAccessLevel(owner.accessLevel, owner.username) !== "ADMINISTRATOR" &&
          (actor.baseId ? owner.baseId === actor.baseId : group.ownerId === ownerId))
      ),
    }));
  }

  async createGroup(ownerId: string, input: GroupInput) {
    if (!(await this.canEdit(ownerId))) throw new ForbiddenException("Vocabulary editing access is required.");
    if (!input || typeof input !== "object")
      throw new BadRequestException("Vocabulary group details are required.");
    const name = requiredText(input.name, "Name", MAX_GROUP_NAME_LENGTH);
    const description =
      input.description === undefined || input.description === null
        ? null
        : requiredText(
            input.description,
            "Description",
            MAX_DESCRIPTION_LENGTH,
          );
    this.languagePair(input.sourceLanguage, input.targetLanguage);
    return this.unique(
      this.prisma.vocabularyGroup.create({
        data: {
          ownerId,
          name,
          description,
          sourceLanguage: input.sourceLanguage as Language,
          targetLanguage: input.targetLanguage as Language,
        },
        include: { entries: true },
      }),
    );
  }

  async updateGroup(id: string, ownerId: string, input: GroupInput) {
    if (!input || typeof input !== "object")
      throw new BadRequestException("Vocabulary group details are required.");
    const group = await this.group(id, ownerId);
    const sourceLanguage =
      input.sourceLanguage === undefined
        ? group.sourceLanguage
        : input.sourceLanguage;
    const targetLanguage =
      input.targetLanguage === undefined
        ? group.targetLanguage
        : input.targetLanguage;
    this.languagePair(sourceLanguage, targetLanguage);
    if (
      sourceLanguage !== group.sourceLanguage ||
      targetLanguage !== group.targetLanguage
    ) {
      const activeJob = await this.prisma.translationJob.findFirst({
        where: { vocabularyGroupId: id, status: "PROCESSING" },
        select: { id: true },
      });
      if (activeJob)
        throw new BadRequestException(
          "A vocabulary group cannot change languages while a job is processing.",
        );
    }
    const data: Record<string, unknown> = { sourceLanguage, targetLanguage };
    if (input.name !== undefined)
      data.name = requiredText(input.name, "Name", MAX_GROUP_NAME_LENGTH);
    if (input.description !== undefined)
      data.description =
        input.description === null
          ? null
          : requiredText(
              input.description,
              "Description",
              MAX_DESCRIPTION_LENGTH,
            );
    return this.unique(
      this.prisma.vocabularyGroup.update({
        where: { id },
        data,
        include: { entries: true },
      }),
    );
  }

  async deleteGroup(id: string, ownerId: string) {
    await this.group(id, ownerId);
    await this.prisma.vocabularyGroup.delete({ where: { id } });
    return { ok: true };
  }

  async createEntry(groupId: string, ownerId: string, input: EntryInput) {
    await this.group(groupId, ownerId);
    const source = requiredText(input?.source, "Source term", MAX_TERM_LENGTH);
    const target = requiredText(input?.target, "Target term", MAX_TERM_LENGTH);
    const count = await this.prisma.vocabularyEntry.count({
      where: { groupId },
    });
    if (count >= MAX_ENTRIES_PER_GROUP)
      throw new BadRequestException(
        `A vocabulary group can contain at most ${MAX_ENTRIES_PER_GROUP} terms.`,
      );
    return this.unique(
      this.prisma.vocabularyEntry.create({ data: { groupId, source, target } }),
    );
  }

  async updateEntry(
    groupId: string,
    entryId: string,
    ownerId: string,
    input: EntryInput,
  ) {
    await this.group(groupId, ownerId);
    const entry = await this.prisma.vocabularyEntry.findFirst({
      where: { id: entryId, groupId },
    });
    if (!entry) throw new NotFoundException("Vocabulary term not found.");
    const data: Record<string, string> = {};
    if (input?.source !== undefined)
      data.source = requiredText(input.source, "Source term", MAX_TERM_LENGTH);
    if (input?.target !== undefined)
      data.target = requiredText(input.target, "Target term", MAX_TERM_LENGTH);
    if (!Object.keys(data).length)
      throw new BadRequestException(
        "Provide a source or target term to update.",
      );
    return this.unique(
      this.prisma.vocabularyEntry.update({ where: { id: entryId }, data }),
    );
  }

  async deleteEntry(groupId: string, entryId: string, ownerId: string) {
    await this.group(groupId, ownerId);
    const entry = await this.prisma.vocabularyEntry.findFirst({
      where: { id: entryId, groupId },
      select: { id: true },
    });
    if (!entry) throw new NotFoundException("Vocabulary term not found.");
    await this.prisma.vocabularyEntry.delete({ where: { id: entryId } });
    return { ok: true };
  }
}
