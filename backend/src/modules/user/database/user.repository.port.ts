import type { User } from "../domain/user.entity";

export type UpdateProfileData = {
  pseudo: string;
  email: string;
  bio: string | null;
  urls: string[];
};

export type UpdateAccountData = {
  name: string;
  birthDate: Date;
  language: string;
};

export interface UserRepositoryPort {
  saveUser(user: User): Promise<User>;
  findByEmail(email: string): Promise<User | null>;
  findByPseudo(pseudo: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  updateProfile(userId: string, data: UpdateProfileData): Promise<User>;
  updateAccount(userId: string, data: UpdateAccountData): Promise<User>;
}
