import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { FaqRepositoryPort } from "../../database/faq.repository.port";
import { FaqEntryNotFoundError, NotCommunityModeratorError } from "../../domain/community.errors";
import type { CommunityRole } from "../../domain/community.types";
import type { FaqContent, FaqEntryProps } from "../../domain/faq.types";
import type { FaqIndexerPort } from "../../provider/faq-indexer.port";
import { loadCommunityForMember } from "../../services/community-access";

const FAQ_EDITORS: CommunityRole[] = ["MODERATOR", "COMODERATOR"];

interface FaqInput {
  communityId: string;
  userId: string;
}

/** Writes the community's FAQ. Moderators and co-moderators only; members just read it. */
export class ManageFaqUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly faqRepository: FaqRepositoryPort,
    private readonly faqIndexer: FaqIndexerPort,
  ) {}

  async create(input: FaqInput & FaqContent): Promise<FaqEntryProps> {
    const communityId = await this.authorize(input);
    const entry = await this.faqRepository.create(communityId, pick(input), "USER");
    this.reindex(entry);
    return entry;
  }

  /** A moderator's edit makes the entry theirs (`USER`), even if a model wrote it. */
  async update(input: FaqInput & FaqContent & { entryId: string }): Promise<FaqEntryProps> {
    const communityId = await this.authorize(input);
    const entry = await this.faqRepository.update(communityId, input.entryId, pick(input), "USER");
    if (!entry) throw new FaqEntryNotFoundError();
    this.reindex(entry);
    return entry;
  }

  async delete(input: FaqInput & { entryId: string }): Promise<void> {
    const communityId = await this.authorize(input);
    if (!(await this.faqRepository.delete(communityId, input.entryId))) {
      throw new FaqEntryNotFoundError();
    }
    this.faqIndexer.remove(input.entryId).catch((error: unknown) => {
      console.error(
        "[manage-faq] suppression de l'entrée %s de l'index impossible :",
        input.entryId,
        error,
      );
    });
  }

  /** The index is refreshed in the background: a search engine outage must not block the FAQ. */
  private reindex(entry: FaqEntryProps): void {
    this.faqIndexer.index([entry]).catch((error: unknown) => {
      console.error("[manage-faq] indexation de l'entrée %s impossible :", entry.id, error);
    });
  }

  private async authorize({ communityId, userId }: FaqInput): Promise<string> {
    const { community, role } = await loadCommunityForMember(
      this.communityRepository,
      communityId,
      userId,
    );
    if (!FAQ_EDITORS.includes(role)) throw new NotCommunityModeratorError();
    return community.id;
  }
}

const pick = ({ question, answer }: FaqContent): FaqContent => ({ question, answer });
