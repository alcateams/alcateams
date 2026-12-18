import { type Request, type Response } from "express";
import { CommunityRepository } from "../../database/community.repository";
import { MessageRepository } from "../../database/message.repository";
import {
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityMemberError,
} from "../../domain/community.errors";
import { getMemberActivityDto } from "./get-member-activity.request.dto";
import { GetMemberActivityUseCase } from "./get-member-activity.use-case";

const getMemberActivityUseCase = new GetMemberActivityUseCase(
  new CommunityRepository(),
  new MessageRepository(),
);

export const getMemberActivityHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  // An unknown period or an array (`?period=3m&period=12m`) fails validation instead of being coerced.
  const validation = getMemberActivityDto.safeParse(req.query);
  if (!validation.success) {
    res.status(400).json({ error: validation.error.flatten().fieldErrors });
    return;
  }

  const communityId = typeof req.params.id === "string" ? req.params.id : "";
  const targetUserId = typeof req.params.userId === "string" ? req.params.userId : "";
  if (!communityId || !targetUserId) {
    res.status(400).json({ error: "Identifiant de communauté ou de membre manquant" });
    return;
  }

  try {
    const history = await getMemberActivityUseCase.execute({
      communityId,
      callerId: identityId,
      targetUserId,
      period: validation.data.period,
    });
    res.status(200).json(history);
  } catch (error) {
    if (error instanceof CommunityNotFoundError || error instanceof MemberNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof NotCommunityMemberError) {
      res.status(403).json({ error: error.message });
      return;
    }
    console.error("[get-member-activity] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
