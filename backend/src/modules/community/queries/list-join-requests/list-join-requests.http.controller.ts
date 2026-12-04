import { type Request, type Response } from "express";
import { ListJoinRequestsUseCase } from "./list-join-requests.use-case";
import { CommunityRepository } from "../../database/community.repository";
import { JoinRequestRepository } from "../../database/join-request.repository";
import { CommunityNotFoundError, NotCommunityModeratorError } from "../../domain/community.errors";
import { toJoinRequestResponse } from "../../community.response";

const listJoinRequestsUseCase = new ListJoinRequestsUseCase(
  new CommunityRepository(),
  new JoinRequestRepository(),
);

export const listJoinRequestsHandler = async (req: Request, res: Response) => {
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
    const requests = await listJoinRequestsUseCase.execute({ communityId, callerId: identityId });
    res.status(200).json(requests.map(toJoinRequestResponse));
  } catch (error) {
    if (error instanceof CommunityNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    if (error instanceof NotCommunityModeratorError) {
      res.status(403).json({ error: error.message });
      return;
    }
    console.error("[list-join-requests] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
