import { Prisma } from "../../../generated/prisma/client";
import { database } from "../../../lib/database";
import {
  type CreateMessageProps,
  type MessageProps,
  type RainbowSyncStatus,
  type TagSource,
  validateTags,
} from "../domain/message.types";
import type {
  CommunityMessageActivity,
  MessageCountQuery,
  MessagePage,
  MessageRepositoryPort,
} from "./message.repository.port";

const INCLUDE_AUTHOR = {
  author: { select: { pseudo: true } },
  tags: { select: { tag: true, source: true }, orderBy: { tag: "asc" } },
} satisfies Prisma.MessageInclude;

type MessageRecord = Prisma.MessageGetPayload<{ include: typeof INCLUDE_AUTHOR }>;

// shortcut: the knowledge base loads every pinned message of a community at once, fine for
// thousands; page it (like `listBySubGroup`) if a community pins far more.
const MAX_PINNED = 1000;

/** Raw row of the activity query: Postgres returns `COUNT` as a `bigint`. */
interface ActivityRow {
  communityId: string;
  messageCount: bigint;
  activeMemberCount: bigint;
  lastMessageAt: Date | null;
}

/** Raw row of the per-period count query. */
interface PeriodCountRow {
  bucket: string;
  count: bigint;
}

/** `to_char` pattern matching the keys of `activityBuckets`. */
const BUCKET_FORMAT = { day: "YYYY-MM-DD", month: "YYYY-MM" } as const;

function toProps(record: MessageRecord): MessageProps {
  return {
    id: record.id,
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
  };
}

/** Writes replacing the message's tags set by `source` (see `MessageRepositoryPort.replaceTags`). */
function tagWrites(messageId: string, tags: string[], source: TagSource) {
  // Enforced here too, so a caller skipping the HTTP validation (e.g. a model) can't bypass it.
  const names = validateTags(tags);
  return [
    database.messageTag.deleteMany({
      where: source === "USER" ? { messageId } : { messageId, source },
    }),
    // On a model's list, `skipDuplicates` leaves the tags a member already set untouched.
    database.messageTag.createMany({
      data: names.map((tag) => ({ messageId, tag, source })),
      skipDuplicates: true,
    }),
  ];
}

export class MessageRepository implements MessageRepositoryPort {
  async save({ attachment, ...message }: CreateMessageProps): Promise<MessageProps> {
    const record = await database.message.create({
      data: {
        ...message,
        ...(attachment && {
          attachmentFileId: attachment.fileId,
          attachmentName: attachment.name,
          attachmentSize: attachment.size,
          attachmentMimeType: attachment.mimeType,
        }),
      },
      include: INCLUDE_AUTHOR,
    });
    return toProps(record);
  }

  async listBySubGroup(
    subGroupId: string,
    { before, limit }: { before?: string; limit: number },
  ): Promise<MessagePage> {
    if (before) {
      // An unknown cursor, or one from another sub-group, yields an empty page rather than an error.
      const cursor = await database.message.findFirst({
        where: { id: before, subGroupId },
        select: { id: true },
      });
      if (!cursor) return { messages: [], nextCursor: null };
    }

    // Fetch one extra row to know whether an older page exists. The id tie-breaker keeps the
    // order stable for messages sharing the same timestamp.
    const records = await database.message.findMany({
      where: { subGroupId },
      include: INCLUDE_AUTHOR,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(before && { cursor: { id: before }, skip: 1 }),
    });

    const hasMore = records.length > limit;
    const page = records.slice(0, limit);
    return {
      messages: page.map(toProps),
      nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async updateRainbowSync(
    messageId: string,
    status: RainbowSyncStatus,
    rainbowMessageId?: string,
  ): Promise<void> {
    await database.message.update({
      where: { id: messageId },
      data: { rainbowSyncStatus: status, rainbowMessageId },
    });
  }

  async findById(messageId: string): Promise<MessageProps | null> {
    const record = await database.message.findUnique({
      where: { id: messageId },
      include: INCLUDE_AUTHOR,
    });
    return record && toProps(record);
  }

  async setPinned(messageId: string, pinned: boolean, tags?: string[]): Promise<void> {
    // `updateMany` rather than `update`: a message deleted meanwhile is a no-op, not a P2025.
    // Pinning an already pinned message keeps its original date.
    const pin = database.message.updateMany({
      where: pinned ? { id: messageId, pinnedAt: null } : { id: messageId },
      data: { pinnedAt: pinned ? new Date() : null },
    });
    await database.$transaction([pin, ...(tags ? tagWrites(messageId, tags, "USER") : [])]);
  }

  async replaceTags(messageId: string, tags: string[], source: TagSource): Promise<void> {
    await database.$transaction(tagWrites(messageId, tags, source));
  }

  async listPinned(communityId: string): Promise<MessageProps[]> {
    const records = await database.message.findMany({
      where: { pinnedAt: { not: null }, subGroup: { communityId } },
      include: INCLUDE_AUTHOR,
      orderBy: [{ pinnedAt: "desc" }, { id: "desc" }],
      take: MAX_PINNED,
    });
    return records.map(toProps);
  }

  async getActivity(
    communityIds: string[],
    since: Date,
  ): Promise<Map<string, CommunityMessageActivity>> {
    // `IN ()` is invalid SQL: nothing to query for no community.
    if (communityIds.length === 0) return new Map();

    // Raw SQL because Prisma's `groupBy` cannot group by a related column (`SubGroup.communityId`)
    // nor count distinct values. Values are bound as query parameters, never interpolated.
    // The membership join is a LEFT JOIN: messages of former members still count as activity,
    // but their authors are not counted as active members (`cm` is NULL for them).
    // Both parts stay on the `(subGroupId, createdAt)` index rather than reading the whole history:
    // `recent` scans only the window, `latest` reads one row per sub-group for the last message.
    const ids = Prisma.join(communityIds);
    const rows = await database.$queryRaw<ActivityRow[]>`
      WITH recent AS (
        SELECT sg."communityId",
               COUNT(*) AS "messageCount",
               COUNT(DISTINCT m."authorId") FILTER (WHERE cm."userId" IS NOT NULL)
                 AS "activeMemberCount"
        FROM "Message" m
        JOIN "SubGroup" sg ON sg."id" = m."subGroupId"
        LEFT JOIN "CommunityMember" cm
          ON cm."communityId" = sg."communityId" AND cm."userId" = m."authorId"
        WHERE sg."communityId" IN (${ids}) AND m."createdAt" >= ${since}
        GROUP BY sg."communityId"
      ),
      latest AS (
        SELECT sg."communityId", MAX(last."createdAt") AS "lastMessageAt"
        FROM "SubGroup" sg
        CROSS JOIN LATERAL (
          SELECT m."createdAt" FROM "Message" m
          WHERE m."subGroupId" = sg."id"
          ORDER BY m."createdAt" DESC
          LIMIT 1
        ) last
        WHERE sg."communityId" IN (${ids})
        GROUP BY sg."communityId"
      )
      SELECT l."communityId",
             COALESCE(r."messageCount", 0) AS "messageCount",
             COALESCE(r."activeMemberCount", 0) AS "activeMemberCount",
             l."lastMessageAt"
      FROM latest l
      LEFT JOIN recent r ON r."communityId" = l."communityId"
    `;

    return new Map(
      rows.map((row) => [
        row.communityId,
        {
          messageCount: Number(row.messageCount),
          activeMemberCount: Number(row.activeMemberCount),
          lastMessageAt: row.lastMessageAt,
        },
      ]),
    );
  }

  async countByPeriod(communityId: string, query: MessageCountQuery): Promise<Map<string, number>> {
    // `createdAt` is a `timestamp` holding UTC: `AT TIME ZONE 'UTC'` makes it a `timestamptz`,
    // then `AT TIME ZONE <zone>` gives the wall-clock time in that zone, whose day or month is
    // the message's bucket. The lower bound goes the other way, from the zone's midnight back to
    // a UTC `timestamp`, so the comparison stays on the raw column. Values are bound as query
    // parameters, never interpolated; `GROUP BY 1` groups on the selected expression itself.
    const rows = await database.$queryRaw<PeriodCountRow[]>`
      SELECT to_char(
               date_trunc(${query.granularity}::text,
                          m."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${query.timeZone}::text),
               ${BUCKET_FORMAT[query.granularity]}::text
             ) AS "bucket",
             COUNT(*) AS "count"
      FROM "Message" m
      JOIN "SubGroup" sg ON sg."id" = m."subGroupId"
      WHERE sg."communityId" = ${communityId}
        AND m."createdAt" >= (${query.from}::timestamp AT TIME ZONE ${query.timeZone}::text)
                             AT TIME ZONE 'UTC'
        ${query.authorId ? Prisma.sql`AND m."authorId" = ${query.authorId}` : Prisma.empty}
      GROUP BY 1
    `;

    return new Map(rows.map((row) => [row.bucket, Number(row.count)]));
  }
}
