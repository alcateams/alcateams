import { type Request, type Response } from "express";
import { DecideJoinRequestUseCase } from "./decide-join-request.use-case";
import { decideJoinRequestDto } from "./decide-join-request.request.dto";
import { RainbowIdentityProvider } from "../../../auth/rainbow-identity-provider.adapter";
import { CommunityRepository } from "../../database/community.repository";
import { JoinRequestRepository } from "../../database/join-request.repository";
import {
  CommunityNotFoundError,
  JoinRequestNotFoundError,
  NotCommunityModeratorError,
} from "../../domain/community.errors";
import { RainbowCommunityProvider } from "../../provider/rainbow-community-provider.adapter";
import { BubbleMembershipSync } from "../../services/bubble-membership";

const decideJoinRequestUseCase = new DecideJoinRequestUseCase(
  new CommunityRepository(),
  new JoinRequestRepository(),
  new BubbleMembershipSync(new RainbowCommunityProvider(), new RainbowIdentityProvider()),
);

export const decideJoinRequestHandler = async (req: Request, res: Response) => {
  const validation = decideJoinRequestDto.safeParse(req.body);
  if (!validation.success) {
    res.status(400).json({ error: validation.error.flatten().fieldErrors });
    return;
  }

  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  const communityId = typeof req.params.id === "string" ? req.params.id : "";
  const requesterId = typeof req.params.userId === "string" ? req.params.userId : "";
  if (!communityId || !requesterId) {
    res.status(400).json({ error: "Identifiant de communauté ou d'utilisateur manquant" });
    return;
  }

  try {
    await decideJoinRequestUseCase.execute({
      communityId,
      callerId: identityId,
      requesterId,
      decision: validation.data.status,
    });
    res.status(204).end();
  } catch (error) {
    if (error instanceof CommunityNotFoundError || error instanceof JoinRequestNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof NotCommunityModeratorError) {
      res.status(403).json({ error: error.message });
      return;
    }
    console.error("[decide-join-request] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
