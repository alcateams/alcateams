import {
  ACTIVITY_TIME_ZONE,
  type ActivityPeriod,
  activityBuckets,
  type CommunityActivityHistory,
  firstDayOf,
  granularityOf,
} from "../../domain/community-activity";
import {
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityMemberError,
} from "../../domain/community.errors";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";

interface GetMemberActivityInput {
  communityId: string;
  callerId: string;
  targetUserId: string;
  period: ActivityPeriod;
}

/**
 * One member's message history in a community, for the histogram of their profile (opened by
 * clicking an author in a discussion). Same buckets as the community's "statistiques avancées"
 * (US-028), restricted to the member's messages. Open to every member of the community.
 */
export class GetMemberActivityUseCase {
  constructor(
    private readonly communityRepository: Pick<
      CommunityRepositoryPort,
      "findById" | "findMemberRole"
    >,
    private readonly messageRepository: Pick<MessageRepositoryPort, "countByPeriod">,
  ) {}

  async execute(input: GetMemberActivityInput): Promise<CommunityActivityHistory> {
    const community = await this.communityRepository.findById(input.communityId);
    if (!community) throw new CommunityNotFoundError();

    const callerRole = await this.communityRepository.findMemberRole(
      input.communityId,
      input.callerId,
    );
    if (!callerRole) throw new NotCommunityMemberError();

    const targetRole = await this.communityRepository.findMemberRole(
      input.communityId,
      input.targetUserId,
    );
    if (!targetRole) throw new MemberNotFoundError();

    const granularity = granularityOf(input.period);
    const buckets = activityBuckets(input.period, new Date(), ACTIVITY_TIME_ZONE);
    const counts = await this.messageRepository.countByPeriod(input.communityId, {
      granularity,
      from: firstDayOf(buckets, granularity),
      timeZone: ACTIVITY_TIME_ZONE,
      authorId: input.targetUserId,
    });

    // Days or months without messages are absent from the counts: the chart needs them at zero.
    const points = buckets.map((date) => ({ date, count: counts.get(date) ?? 0 }));
    const total = points.reduce((sum, point) => sum + point.count, 0);
    return { period: input.period, granularity, points, total };
  }
}
