import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { FaqRepositoryPort } from "../../database/faq.repository.port";
import type { FaqEntryProps } from "../../domain/faq.types";
import { loadCommunityForMember } from "../../services/community-access";

export class ListFaqUseCase {
  constructor(
    private readonly communityRepository: CommunityRepositoryPort,
    private readonly faqRepository: FaqRepositoryPort,
  ) {}

  /** The community's FAQ. Members only. */
  async execute(input: { communityId: string; userId: string }): Promise<FaqEntryProps[]> {
    const { community } = await loadCommunityForMember(
      this.communityRepository,
      input.communityId,
      input.userId,
    );
    return this.faqRepository.list(community.id);
  }
}
