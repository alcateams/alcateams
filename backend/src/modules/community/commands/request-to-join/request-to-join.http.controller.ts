import { type Request, type Response } from "express";
import { RequestToJoinUseCase } from "./request-to-join.use-case";
import { CommunityRepository } from "../../database/community.repository";
import { JoinRequestRepository } from "../../database/join-request.repository";
import {
  AlreadyMemberError,
  CommunityNotFoundError,
  JoinRequestAlreadyPendingError,
  PublicCommunityError,
} from "../../domain/community.errors";

const requestToJoinUseCase = new RequestToJoinUseCase(
  new CommunityRepository(),
  new JoinRequestRepository(),
);

export const requestToJoinHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  const communityId = typeof req.params.id === "string" ? req.params.id : "";
  if (!communityId) {
    res.status(400).json({ error: "Identifiant de communauté manquant" });
    return;
  }

  try {
    await requestToJoinUseCase.execute({ communityId, userId: identityId });
    res.status(201).json({ status: "PENDING" });
  } catch (error) {
    if (error instanceof CommunityNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (
      error instanceof AlreadyMemberError ||
      error instanceof PublicCommunityError ||
      error instanceof JoinRequestAlreadyPendingError
    ) {
      res.status(409).json({ error: error.message });
      return;
    }
    console.error("[request-to-join] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
