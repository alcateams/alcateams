import { type Request, type Response } from "express";
import { CommunityRepository } from "../../database/community.repository";
import { MessageRepository } from "../../database/message.repository";
import { CommunityNotFoundError } from "../../domain/community.errors";
import { getCommunityActivityDto } from "./get-community-activity.request.dto";
import { GetCommunityActivityUseCase } from "./get-community-activity.use-case";

const getCommunityActivityUseCase = new GetCommunityActivityUseCase(
  new CommunityRepository(),
  new MessageRepository(),
);

export const getCommunityActivityHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  if (!req.identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  // An unknown period or an array (`?period=3m&period=12m`) fails validation instead of being coerced.
  const validation = getCommunityActivityDto.safeParse(req.query);
  if (!validation.success) {
    res.status(400).json({ error: validation.error.flatten().fieldErrors });
    return;
  }

  const communityId = typeof req.params.id === "string" ? req.params.id : "";

  try {
    const history = await getCommunityActivityUseCase.execute({
      communityId,
      period: validation.data.period,
    });
    res.status(200).json(history);
  } catch (error) {
    if (error instanceof CommunityNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    console.error("[get-community-activity] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
