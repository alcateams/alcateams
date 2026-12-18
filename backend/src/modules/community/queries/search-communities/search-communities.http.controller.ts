import { type Request, type Response } from "express";
import { searchCommunitiesDto } from "./search-communities.request.dto";
import { SearchCommunitiesUseCase } from "./search-communities.use-case";
import { CommunityRepository } from "../../database/community.repository";
import { JoinRequestRepository } from "../../database/join-request.repository";
import { MessageRepository } from "../../database/message.repository";
import { toCommunitySearchResultResponse } from "../../community.response";

const searchCommunitiesUseCase = new SearchCommunitiesUseCase(
  new CommunityRepository(),
  new MessageRepository(),
  new JoinRequestRepository(),
);

export const searchCommunitiesHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  // An array (`?q=a&q=b`) or an over-long term fails validation instead of being coerced.
  const validation = searchCommunitiesDto.safeParse(req.query);
  if (!validation.success) {
    res.status(400).json({ error: validation.error.flatten().fieldErrors });
    return;
  }
  const { q: term, page } = validation.data;

  try {
    const results = await searchCommunitiesUseCase.execute(term, identityId, page);
    res.status(200).json(results.map(toCommunitySearchResultResponse));
  } catch (error) {
    console.error("[search-communities] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
