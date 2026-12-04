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

export class LastModeratorError extends Error {
  constructor() {
    super(
      "Vous êtes le seul modérateur de cette communauté : nommez un autre modérateur avant de la quitter",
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
