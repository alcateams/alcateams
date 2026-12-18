export class MessageDeliveryFailedError extends Error {
  constructor(
    step: string,
    cause: string,
    /** HTTP status when Rainbow answered with an error; absent when the failure is ours. */
    readonly status?: number,
  ) {
    super(`Impossible d'envoyer le message (${step}) : ${cause}`);
    this.name = "MessageDeliveryFailedError";
  }
}
