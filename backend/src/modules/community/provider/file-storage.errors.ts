export class FileUploadFailedError extends Error {
  constructor(reason: string) {
    super(`Impossible d'envoyer l'image à Rainbow : ${reason}`);
    this.name = "FileUploadFailedError";
  }
}

export class FileDownloadFailedError extends Error {
  constructor(reason: string) {
    super(`Impossible de récupérer l'image depuis Rainbow : ${reason}`);
    this.name = "FileDownloadFailedError";
  }
}
