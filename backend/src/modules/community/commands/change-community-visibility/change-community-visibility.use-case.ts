
import type { CommunityRepositoryPort } from "../../database/community.repository.port";
import {
    CommunityNotFoundError,
    NotCommunityModeratorError,
} from "../../domain/community.errors";

interface ChangeCommunityVisibilityInput {
    communityId: string;
    callerId: string;
    isPrivate: boolean;
}

export class ChangeCommunityVisibilityUseCase {
    constructor(private readonly communityRepository: CommunityRepositoryPort) {}

    async execute(
        input: ChangeCommunityVisibilityInput,
    ): Promise<{ isPrivate: boolean }> {
        const community = await this.communityRepository.findById(input.communityId);
        if (!community) throw new CommunityNotFoundError();

        const callerRole = await this.communityRepository.findMemberRole(
            input.communityId,
            input.callerId,
        );

        // Seul le rôle MODERATOR peut modifier la visibilité.
        // COMODERATOR et MEMBER ne sont pas autorisés.
        if (callerRole !== "MODERATOR") {
            throw new NotCommunityModeratorError();
        }

        await this.communityRepository.updateVisibility(
            input.communityId,
            input.isPrivate,
        );

        return { isPrivate: input.isPrivate };
    }
}
