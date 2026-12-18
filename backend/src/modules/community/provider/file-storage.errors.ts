export class FileStorageFailedError extends Error {
  constructor(step: string, cause: string) {
    super(`Impossible de stocker ou lire le fichier (${step}) : ${cause}`);
    this.name = "FileStorageFailedError";
  }
}
