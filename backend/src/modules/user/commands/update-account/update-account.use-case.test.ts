import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { User } from "../../domain/user.entity";
import { UserNotFoundError } from "../../domain/user.errors";
import type { UserRepositoryPort } from "../../database/user.repository.port";
import { updateAccountDto } from "./update-account.request.dto";
import { UpdateAccountUseCase } from "./update-account.use-case";

const USER_ID = "user-1";

const makeUser = () => User.create({ id: USER_ID, email: "ada@example.com", pseudo: "ada" });

const makeRepository = (options: { userExists?: boolean } = {}) =>
  ({
    saveUser: vi.fn(),
    findByEmail: vi.fn(),
    findByPseudo: vi.fn(),
    findById: vi.fn(async () => (options.userExists === false ? null : makeUser())),
    updateProfile: vi.fn(),
    updateAccount: vi.fn(async () => makeUser()),
  }) satisfies UserRepositoryPort;

const validInput = { name: "Ada Lovelace", birthDate: "1990-12-10", language: "fr" };

describe("UpdateAccountUseCase", () => {
  it("saves the name, the date of birth and the language", async () => {
    const repository = makeRepository();
    const useCase = new UpdateAccountUseCase(repository);

    await useCase.execute(USER_ID, updateAccountDto.parse(validInput));

    expect(repository.updateAccount).toHaveBeenCalledWith(USER_ID, {
      name: "Ada Lovelace",
      birthDate: new Date("1990-12-10T00:00:00.000Z"),
      language: "fr",
    });
  });

  it("rejects an unknown user", async () => {
    const repository = makeRepository({ userExists: false });
    const useCase = new UpdateAccountUseCase(repository);

    await expect(
      useCase.execute(USER_ID, updateAccountDto.parse(validInput)),
    ).rejects.toBeInstanceOf(UserNotFoundError);
    expect(repository.updateAccount).not.toHaveBeenCalled();
  });
});

describe("updateAccountDto", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-18T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("accepts someone who turns 14 today", () => {
    expect(updateAccountDto.safeParse({ ...validInput, birthDate: "2012-12-18" }).success).toBe(
      true,
    );
  });

  it("rejects someone younger than 14 with a clear message", () => {
    const result = updateAccountDto.safeParse({ ...validInput, birthDate: "2012-12-19" });

    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.birthDate).toEqual([
      "Vous devez avoir au moins 14 ans",
    ]);
  });

  it("trims the name", () => {
    expect(updateAccountDto.parse({ ...validInput, name: "  Ada  " }).name).toBe("Ada");
  });

  it.each([
    ["a name that is too short", { name: "A" }],
    ["a name that is too long", { name: "A".repeat(31) }],
    ["a malformed date", { birthDate: "10/12/1990" }],
    ["a date before 1900", { birthDate: "1899-12-31" }],
    ["a date in the future", { birthDate: "2999-01-01" }],
    ["an unsupported language", { language: "xx" }],
    ["an unknown field", { pseudo: "ada" }],
  ])("rejects %s", (_label, override) => {
    expect(updateAccountDto.safeParse({ ...validInput, ...override }).success).toBe(false);
  });
});
