import {
  ACTIVITY_TIME_ZONE,
  type ActivityPeriod,
  activityBuckets,
  type CommunityActivityHistory,
  firstDayOf,
  granularityOf,
} from "../../domain/community-activity";
import { CommunityNotFoundError } from "../../domain/community.errors";
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import type { MessageRepositoryPort } from "../../database/message.repository.port";

interface GetCommunityActivityInput {
  communityId: string;
  period: ActivityPeriod;
}

/**
 * Message history of a community for its "statistiques avancées" histogram (US-028). Like the
 * search stats it complements, it is open to every signed-in user, member or not, so they can
 * see how a community lives before joining it.
 */
export class GetCommunityActivityUseCase {
  constructor(
    private readonly communityRepository: Pick<CommunityRepositoryPort, "findById">,
    private readonly messageRepository: Pick<MessageRepositoryPort, "countByPeriod">,
  ) {}

  async execute({
    communityId,
    period,
  }: GetCommunityActivityInput): Promise<CommunityActivityHistory> {
    const community = await this.communityRepository.findById(communityId);
    if (!community) throw new CommunityNotFoundError();

    const granularity = granularityOf(period);
    const buckets = activityBuckets(period, new Date(), ACTIVITY_TIME_ZONE);
    const counts = await this.messageRepository.countByPeriod(communityId, {
      granularity,
      from: firstDayOf(buckets, granularity),
      timeZone: ACTIVITY_TIME_ZONE,
    });

    // The repository leaves out the days or months without messages: the chart still needs a
    // bar for each of them, at zero.
    const points = buckets.map((date) => ({ date, count: counts.get(date) ?? 0 }));
    const total = points.reduce((sum, point) => sum + point.count, 0);
    return { period, granularity, points, total };
  }
}
