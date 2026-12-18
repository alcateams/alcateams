export class CommunityNameAlreadyTakenError extends Error {
  constructor() {
    super("Une communauté avec ce nom existe déjà");
    this.name = "CommunityNameAlreadyTakenError";
  }
}

export class CommunityNotFoundError extends Error {
  constructor() {
    super("Cette communauté est introuvable");
    this.name = "CommunityNotFoundError";
  }
}

export class AlreadyMemberError extends Error {
  constructor() {
    super("Vous êtes déjà membre de cette communauté");
    this.name = "AlreadyMemberError";
  }
}

export class PrivateCommunityError extends Error {
  constructor() {
    super("Cette communauté est privée et ne peut pas être rejointe directement");
    this.name = "PrivateCommunityError";
  }
}

export class NotCommunityMemberError extends Error {
  constructor() {
    super("Vous devez être membre de cette communauté");
    this.name = "NotCommunityMemberError";
  }
}

export class NotCommunityModeratorError extends Error {
  constructor() {
    super("Seul un modérateur de cette communauté peut effectuer cette action");
    this.name = "NotCommunityModeratorError";
  }
}

export class MemberNotFoundError extends Error {
  constructor() {
    super("Ce membre ne fait pas partie de la communauté");
    this.name = "MemberNotFoundError";
  }
}

export class CannotEditOwnRoleError extends Error {
  constructor() {
    super("Vous ne pouvez pas modifier votre propre rôle");
    this.name = "CannotEditOwnRoleError";
  }
}

export class CannotWarnSelfError extends Error {
  constructor() {
    super("Vous ne pouvez pas vous donner un avertissement à vous-même");
    this.name = "CannotWarnSelfError";
  }
}

export class CannotExcludeSelfError extends Error {
  constructor() {
    super("Vous ne pouvez pas vous exclure vous-même");
    this.name = "CannotExcludeSelfError";
  }
}

export class CannotExcludeModeratorError extends Error {
  constructor() {
    super("Un modérateur ne peut pas être exclu de la communauté");
    this.name = "CannotExcludeModeratorError";
  }
}

export class LastModeratorError extends Error {
  constructor() {
    super(
      "Vous êtes le seul modérateur de cette communauté : nommez un autre modérateur avant de rétrograder ou de quitter",
    );
    this.name = "LastModeratorError";
  }
}

export class SubGroupNotFoundError extends Error {
  constructor() {
    super("Ce sous-groupe est introuvable");
    this.name = "SubGroupNotFoundError";
  }
}

/** Raised when two requests race to create the same community's general channel. */
export class GeneralChannelAlreadyExistsError extends Error {
  constructor() {
    super("Le canal général de cette communauté existe déjà");
    this.name = "GeneralChannelAlreadyExistsError";
  }
}

export class AlreadySubGroupMemberError extends Error {
  constructor() {
    super("Vous avez déjà rejoint ce sous-groupe");
    this.name = "AlreadySubGroupMemberError";
  }
}

export class NotSubGroupMemberError extends Error {
  constructor() {
    super("Vous devez rejoindre ce sous-groupe");
    this.name = "NotSubGroupMemberError";
  }
}

/** Raised when asking to join a public community, which can be joined directly instead. */
export class PublicCommunityError extends Error {
  constructor() {
    super("Cette communauté est publique : vous pouvez la rejoindre directement");
    this.name = "PublicCommunityError";
  }
}

export class JoinRequestAlreadyPendingError extends Error {
  constructor() {
    super("Vous avez déjà une demande en attente pour cette communauté");
    this.name = "JoinRequestAlreadyPendingError";
  }
}

export class JoinRequestNotFoundError extends Error {
  constructor() {
    super("Aucune demande en attente pour cet utilisateur");
    this.name = "JoinRequestNotFoundError";
  }
}

export class MessageNotFoundError extends Error {
  constructor() {
    super("Ce message est introuvable");
    this.name = "MessageNotFoundError";
  }
}

export class FaqEntryNotFoundError extends Error {
  constructor() {
    super("Cette question de la FAQ est introuvable");
    this.name = "FaqEntryNotFoundError";
  }
}

export class UnsupportedImageError extends Error {
  constructor() {
    super("Format d'image non pris en charge : utilisez une image JPEG, PNG, GIF ou WebP");
    this.name = "UnsupportedImageError";
  }
}

export class ImageTooLargeError extends Error {
  constructor(maxMegabytes: number) {
    super(`L'image dépasse la taille maximale de ${maxMegabytes} Mo`);
    this.name = "ImageTooLargeError";
  }
}
