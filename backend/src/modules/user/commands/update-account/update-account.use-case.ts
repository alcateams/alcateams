import type { User } from "../../domain/user.entity";
import { UserNotFoundError } from "../../domain/user.errors";
import type { UserRepositoryPort } from "../../database/user.repository.port";
import type { UpdateAccountRequest } from "./update-account.request.dto";

/** US-015: a user edits the information of their account (name, date of birth, language). */
export class UpdateAccountUseCase {
  constructor(private readonly userRepository: UserRepositoryPort) {}

  async execute(userId: string, input: UpdateAccountRequest): Promise<User> {
    const currentUser = await this.userRepository.findById(userId);
    if (!currentUser) {
      throw new UserNotFoundError();
    }

    return this.userRepository.updateAccount(userId, {
      name: input.name,
      // `YYYY-MM-DD` is parsed as UTC midnight, which is what the `DATE` column stores.
      birthDate: new Date(input.birthDate),
      language: input.language,
    });
  }
}
