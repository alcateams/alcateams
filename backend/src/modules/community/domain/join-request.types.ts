/** `PENDING` until a moderator accepts or rejects the request. */
export type JoinRequestStatus = "PENDING" | "ACCEPTED" | "REJECTED";

/** A moderator's decision on a pending join request. */
export type JoinRequestDecision = Exclude<JoinRequestStatus, "PENDING">;

/** A pending request to join a private community, with the requester's public identity. */
export interface JoinRequestDetails {
  userId: string;
  email: string;
  pseudo: string;
  requestedAt: Date;
}
