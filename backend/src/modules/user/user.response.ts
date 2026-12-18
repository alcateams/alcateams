import type { User } from "./domain/user.entity";

export interface UserResponse {
  id: string;
  email: string;
  pseudo: string;
  bio: string | null;
  urls: string[];
  name: string | null;
  /** Calendar date formatted as `YYYY-MM-DD`, or `null` when not set. */
  birthDate: string | null;
  language: string | null;
}

/** Maps a domain user to the shape exposed over the HTTP API (no internal fields leaked). */
export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    email: user.email,
    pseudo: user.pseudo,
    bio: user.bio,
    urls: user.urls,
    name: user.name,
    birthDate: user.birthDate ? user.birthDate.toISOString().slice(0, 10) : null,
    language: user.language,
  };
}
