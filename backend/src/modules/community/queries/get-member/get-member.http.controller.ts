import { type Request, type Response } from "express";
import { GetMemberUseCase } from "./get-member.use-case";
import { CommunityRepository } from "../../database/community.repository";
import {
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import { toCommunityMemberProfileResponse } from "../../community.response";

const getMemberUseCase = new GetMemberUseCase(new CommunityRepository());

export const getMemberHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  const communityId = typeof req.params.id === "string" ? req.params.id : "";
  const targetUserId = typeof req.params.userId === "string" ? req.params.userId : "";
  if (!communityId || !targetUserId) {
    res.status(400).json({ error: "Identifiant de communauté ou de membre manquant" });
    return;
  }

  try {
    const profile = await getMemberUseCase.execute({
      communityId,
      callerId: identityId,
      targetUserId,
    });
    res.status(200).json(toCommunityMemberProfileResponse(profile));
  } catch (error) {
    if (error instanceof CommunityNotFoundError || error instanceof MemberNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof NotCommunityModeratorError) {
      res.status(403).json({ error: error.message });
      return;
    }
    console.error("[get-member] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
