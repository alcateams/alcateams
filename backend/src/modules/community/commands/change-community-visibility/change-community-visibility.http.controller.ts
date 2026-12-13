
import { type Request, type Response } from "express";
import { ChangeCommunityVisibilityUseCase } from "./change-community-visibility.use-case";
import { CommunityRepository } from "../../database/community.repository";
import {
    CommunityNotFoundError,
    NotCommunityModeratorError,
} from "../../domain/community.errors";

const changeCommunityVisibilityUseCase = new ChangeCommunityVisibilityUseCase(
    new CommunityRepository(),
);

export const changeCommunityVisibilityHandler = async (
    req: Request,
    res: Response,
) => {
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

    const isPrivate = req.body?.isPrivate;

    if (typeof isPrivate !== "boolean") {
        res.status(400).json({ error: "Le champ isPrivate doit être un booléen" });
        return;
    }

    try {
        const result = await changeCommunityVisibilityUseCase.execute({
            communityId,
            callerId: identityId,
            isPrivate,
        });

        res.status(200).json(result);
    } catch (error) {
        if (error instanceof CommunityNotFoundError) {
            res.status(404).json({ error: error.message });
            return;
        }

        if (error instanceof NotCommunityModeratorError) {
            res.status(403).json({ error: error.message });
            return;
        }

        console.error("[change-community-visibility] erreur inattendue :", error);
        res.status(500).json({ error: "Une erreur inattendue s'est produite" });
    }
};
