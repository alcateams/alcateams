/**
 * Pushes every stored message and FAQ entry to Meilisearch, e.g. after enabling search or wiping the index.
 * Safe to rerun: documents are replaced by id. Run with `pnpm search:reindex` from a checkout (not in the production image).
 */
import { meilisearchConfig } from "../config/meilisearch.config";
import { database } from "../lib/database";
import { MeilisearchFaqIndexer } from "../modules/community/provider/meilisearch-faq-indexer.adapter";
import { MeilisearchMessageIndexer } from "../modules/community/provider/meilisearch-message-indexer.adapter";

const BATCH_SIZE = 1000;

async function reindexFaq(config: NonNullable<typeof meilisearchConfig>) {
  const indexer = new MeilisearchFaqIndexer(config);
  // Entries deleted while the engine was down would otherwise stay searchable.
  await indexer.clear();
  let cursor: string | undefined;
  let total = 0;
  for (;;) {
    const records = await database.faqEntry.findMany({
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    if (records.length === 0) break;
    await indexer.index(records);
    total += records.length;
    cursor = records[records.length - 1]?.id;
    console.log(`${total} entrées de FAQ envoyées à Meilisearch…`);
  }
  console.log(`Terminé : ${total} entrées de FAQ envoyées.`);
}

async function main() {
  if (!meilisearchConfig) {
    throw new Error("MEILISEARCH_HOST et MEILISEARCH_API_KEY doivent être définis.");
  }
  const indexer = new MeilisearchMessageIndexer(meilisearchConfig);

  let cursor: string | undefined;
  let total = 0;
  for (;;) {
    const records = await database.message.findMany({
      include: {
        author: { select: { pseudo: true } },
        subGroup: { select: { communityId: true } },
        tags: { select: { tag: true, source: true }, orderBy: { tag: "asc" } },
      },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    if (records.length === 0) break;

    await indexer.index(
      records.map((record) => ({
        id: record.id,
        communityId: record.subGroup.communityId,
        subGroupId: record.subGroupId,
        authorId: record.authorId,
        authorPseudo: record.author.pseudo,
        text: record.text,
        attachment: record.attachmentFileId
          ? {
              fileId: record.attachmentFileId,
              name: record.attachmentName ?? "fichier",
              size: record.attachmentSize ?? 0,
              mimeType: record.attachmentMimeType ?? "application/octet-stream",
            }
          : null,
        rainbowSyncStatus: record.rainbowSyncStatus,
        createdAt: record.createdAt,
        pinnedAt: record.pinnedAt,
        tags: record.tags.map(({ tag, source }) => ({ name: tag, source })),
      })),
    );
    total += records.length;
    cursor = records[records.length - 1]?.id;
    console.log(`${total} messages envoyés à Meilisearch…`);
  }

  console.log(`Terminé : ${total} messages envoyés (indexation asynchrone côté Meilisearch).`);
  await reindexFaq(meilisearchConfig);
}

try {
  await main();
} finally {
  await database.$disconnect();
}
