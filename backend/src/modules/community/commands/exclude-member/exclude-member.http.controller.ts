import { type Request, type Response } from "express";
import { ExcludeMemberUseCase } from "./exclude-member.use-case";
import { CommunityRepository } from "../../database/community.repository";
import {
  CannotExcludeModeratorError,
  CannotExcludeSelfError,
  CommunityNotFoundError,
  MemberNotFoundError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import { RainbowIdentityProvider } from "../../../auth/rainbow-identity-provider.adapter";
import { RainbowCommunityProvider } from "../../provider/rainbow-community-provider.adapter";
import { BubbleMembershipSync } from "../../services/bubble-membership";

const excludeMemberUseCase = new ExcludeMemberUseCase(
  new CommunityRepository(),
  new BubbleMembershipSync(new RainbowCommunityProvider(), new RainbowIdentityProvider()),
);

export const excludeMemberHandler = async (req: Request, res: Response) => {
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
    await excludeMemberUseCase.execute({ communityId, callerId: identityId, targetUserId });
    res.status(204).end();
  } catch (error) {
    if (error instanceof CommunityNotFoundError || error instanceof MemberNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (
      error instanceof NotCommunityModeratorError ||
      error instanceof CannotExcludeSelfError ||
      error instanceof CannotExcludeModeratorError
    ) {
      res.status(403).json({ error: error.message });
      return;
    }
    console.error("[exclude-member] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
