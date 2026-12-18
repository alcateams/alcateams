import { Router } from "express";
import { RainbowIdentityProvider } from "../auth/rainbow-identity-provider.adapter";
import { requireAuth } from "../auth/require-auth.middleware";
import { changeMemberRoleHandler } from "./commands/change-member-role/change-member-role.http.controller";
import { changeCommunityVisibilityHandler } from "./commands/change-community-visibility/change-community-visibility.http.controller";
import { createCommunityHandler } from "./commands/create-community/create-community.http.controller";
import { excludeMemberHandler } from "./commands/exclude-member/exclude-member.http.controller";
import {
  createFaqEntryHandler,
  deleteFaqEntryHandler,
  updateFaqEntryHandler,
} from "./commands/manage-faq/manage-faq.http.controller";
import { decideJoinRequestHandler } from "./commands/decide-join-request/decide-join-request.http.controller";
import { joinCommunityHandler } from "./commands/join-community/join-community.http.controller";
import { joinSubGroupHandler } from "./commands/join-subgroup/join-subgroup.http.controller";
import { leaveCommunityHandler } from "./commands/leave-community/leave-community.http.controller";
import {
  pinMessageHandler,
  unpinMessageHandler,
} from "./commands/pin-message/pin-message.http.controller";
import { requestToJoinHandler } from "./commands/request-to-join/request-to-join.http.controller";
import { sendMessageHandler } from "./commands/send-message/send-message.http.controller";
import { acceptAttachment } from "./commands/send-message/send-message.upload";
import { downloadAttachmentHandler } from "./queries/download-attachment/download-attachment.http.controller";
import { warnMemberHandler } from "./commands/warn-member/warn-member.http.controller";
import { getCommunityActivityHandler } from "./queries/get-community-activity/get-community-activity.http.controller";
import { getCommunityHandler } from "./queries/get-community/get-community.http.controller";
import { getMemberHandler } from "./queries/get-member/get-member.http.controller";
import { getMemberActivityHandler } from "./queries/get-member-activity/get-member-activity.http.controller";
import { listFaqHandler } from "./queries/list-faq/list-faq.http.controller";
import { listJoinRequestsHandler } from "./queries/list-join-requests/list-join-requests.http.controller";
import { listKnowledgeHandler } from "./queries/list-knowledge/list-knowledge.http.controller";
import { listMembersHandler } from "./queries/list-members/list-members.http.controller";
import { listMessagesHandler } from "./queries/list-messages/list-messages.http.controller";
import { listMyCommunitiesHandler } from "./queries/list-my-communities/list-my-communities.http.controller";
import { searchMessagesHandler } from "./queries/search-messages/search-messages.http.controller";
import { searchFilesHandler } from "./queries/search-files/search-files.http.controller";
import { searchCommunitiesHandler } from "./queries/search-communities/search-communities.http.controller";

const identityProvider = new RainbowIdentityProvider();

export const communityRouter = Router();

// TODO: Add a middleware to validate the request body against the Zod schema.
communityRouter.post("/", requireAuth(identityProvider), createCommunityHandler);
communityRouter.get("/me", requireAuth(identityProvider), listMyCommunitiesHandler);
communityRouter.get("/search", requireAuth(identityProvider), searchCommunitiesHandler);
communityRouter.post("/:id/join", requireAuth(identityProvider), joinCommunityHandler);
communityRouter.post("/:id/leave", requireAuth(identityProvider), leaveCommunityHandler);
communityRouter.post("/:id/join-requests", requireAuth(identityProvider), requestToJoinHandler);
communityRouter.get("/:id/join-requests", requireAuth(identityProvider), listJoinRequestsHandler);
communityRouter.patch(
  "/:id/join-requests/:userId",
  requireAuth(identityProvider),
  decideJoinRequestHandler,
);
communityRouter.patch(
  "/:id/visibility",
  requireAuth(identityProvider),
  changeCommunityVisibilityHandler,
);
communityRouter.get("/:id", requireAuth(identityProvider), getCommunityHandler);
communityRouter.get("/:id/activity", requireAuth(identityProvider), getCommunityActivityHandler);
communityRouter.get("/:id/members", requireAuth(identityProvider), listMembersHandler);
communityRouter.get("/:id/members/:userId", requireAuth(identityProvider), getMemberHandler);
communityRouter.get(
  "/:id/members/:userId/activity",
  requireAuth(identityProvider),
  getMemberActivityHandler,
);
communityRouter.delete("/:id/members/:userId", requireAuth(identityProvider), excludeMemberHandler);
communityRouter.patch(
  "/:id/members/:userId/role",
  requireAuth(identityProvider),
  changeMemberRoleHandler,
);
communityRouter.post(
  "/:id/members/:userId/warnings",
  requireAuth(identityProvider),
  warnMemberHandler,
);
communityRouter.get(
  "/:id/subgroups/:subGroupId/messages",
  requireAuth(identityProvider),
  listMessagesHandler,
);
communityRouter.post(
  "/:id/subgroups/:subGroupId/messages",
  requireAuth(identityProvider),
  acceptAttachment,
  sendMessageHandler,
);
communityRouter.get(
  "/:id/subgroups/:subGroupId/messages/:messageId/attachment",
  requireAuth(identityProvider),
  downloadAttachmentHandler,
);
communityRouter.post(
  "/:id/subgroups/:subGroupId/join",
  requireAuth(identityProvider),
  joinSubGroupHandler,
);
communityRouter.put(
  "/:id/messages/:messageId/pin",
  requireAuth(identityProvider),
  pinMessageHandler,
);
communityRouter.delete(
  "/:id/messages/:messageId/pin",
  requireAuth(identityProvider),
  unpinMessageHandler,
);
communityRouter.get("/:id/knowledge", requireAuth(identityProvider), listKnowledgeHandler);
communityRouter.get("/:id/faq", requireAuth(identityProvider), listFaqHandler);
communityRouter.post("/:id/faq", requireAuth(identityProvider), createFaqEntryHandler);
communityRouter.put("/:id/faq/:entryId", requireAuth(identityProvider), updateFaqEntryHandler);
communityRouter.delete("/:id/faq/:entryId", requireAuth(identityProvider), deleteFaqEntryHandler);

/** Message search across the caller's communities, mounted at `/api/search`. */
export const searchRouter = Router();

searchRouter.get("/messages", requireAuth(identityProvider), searchMessagesHandler);
searchRouter.get("/files", requireAuth(identityProvider), searchFilesHandler);
