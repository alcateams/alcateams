import { database } from "../../../lib/database";
import type { FaqContent, FaqEntryProps } from "../domain/faq.types";
import type { TagSource } from "../domain/message.types";
import type { FaqRepositoryPort } from "./faq.repository.port";

// shortcut: loads a community's whole FAQ at once, fine for hundreds of entries; page it if a
// FAQ grows far beyond.
const MAX_ENTRIES = 1000;

export class FaqRepository implements FaqRepositoryPort {
  async list(communityId: string): Promise<FaqEntryProps[]> {
    return database.faqEntry.findMany({
      where: { communityId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: MAX_ENTRIES,
    });
  }

  async create(
    communityId: string,
    content: FaqContent,
    source: TagSource,
  ): Promise<FaqEntryProps> {
    return database.faqEntry.create({ data: { communityId, ...content, source } });
  }

  async update(
    communityId: string,
    entryId: string,
    content: FaqContent,
    source: TagSource,
  ): Promise<FaqEntryProps | null> {
    // Scoped to the community, so an entry id of another community is a miss, not an edit.
    const { count } = await database.faqEntry.updateMany({
      where: { id: entryId, communityId },
      data: { ...content, source },
    });
    return count === 0 ? null : database.faqEntry.findUnique({ where: { id: entryId } });
  }

  async delete(communityId: string, entryId: string): Promise<boolean> {
    const { count } = await database.faqEntry.deleteMany({ where: { id: entryId, communityId } });
    return count > 0;
  }
}
