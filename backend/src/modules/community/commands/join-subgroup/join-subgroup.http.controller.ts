import { type Request, type Response } from "express";
import { toSubGroupResponse } from "../../community.response";
import { CommunityRepository } from "../../database/community.repository";
import {
  AlreadySubGroupMemberError,
  CommunityNotFoundError,
  NotCommunityMemberError,
  SubGroupNotFoundError,
} from "../../domain/community.errors";
import { RainbowIdentityProvider } from "../../../auth/rainbow-identity-provider.adapter";
import { RainbowCommunityProvider } from "../../provider/rainbow-community-provider.adapter";
import { BubbleMembershipSync } from "../../services/bubble-membership";
import { JoinSubGroupUseCase } from "./join-subgroup.use-case";

const joinSubGroupUseCase = new JoinSubGroupUseCase(
  new CommunityRepository(),
  new BubbleMembershipSync(new RainbowCommunityProvider(), new RainbowIdentityProvider()),
);

export const joinSubGroupHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  const communityId = typeof req.params.id === "string" ? req.params.id : "";
  const subGroupId = typeof req.params.subGroupId === "string" ? req.params.subGroupId : "";
  if (!communityId || !subGroupId) {
    res.status(400).json({ error: "Identifiant de communauté ou de sous-groupe manquant" });
    return;
  }

  try {
    const subGroup = await joinSubGroupUseCase.execute({
      communityId,
      subGroupId,
      userId: identityId,
    });
    res.status(200).json(toSubGroupResponse(subGroup));
  } catch (error) {
    if (error instanceof CommunityNotFoundError || error instanceof SubGroupNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof NotCommunityMemberError) {
      res.status(403).json({ error: error.message });
      return;
    }
    if (error instanceof AlreadySubGroupMemberError) {
      res.status(409).json({ error: error.message });
      return;
    }
    console.error("[join-subgroup] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
