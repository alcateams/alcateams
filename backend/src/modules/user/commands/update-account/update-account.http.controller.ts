import { type Request, type Response } from "express";
import { updateAccountDto } from "./update-account.request.dto";
import { UpdateAccountUseCase } from "./update-account.use-case";
import { UserRepository } from "../../database/user.repository";
import { UserNotFoundError } from "../../domain/user.errors";
import { toUserResponse } from "../../user.response";

const updateAccountUseCase = new UpdateAccountUseCase(new UserRepository());

export const updateAccountHandler = async (req: Request, res: Response) => {
  // `requireAuth` guarantees `identityId` is set; guard defensively in case it is mounted without it.
  const identityId = req.identityId;
  if (!identityId) {
    res.status(401).json({ error: "Token manquant" });
    return;
  }

  const validation = updateAccountDto.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({ error: validation.error.flatten().fieldErrors });
    return;
  }

  try {
    const user = await updateAccountUseCase.execute(identityId, validation.data);
    res.status(200).json(toUserResponse(user));
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      res.status(404).json({ error: error.message });
      return;
    }
    console.error("[update-account] erreur inattendue :", error);
    res.status(500).json({ error: "Une erreur inattendue s'est produite" });
  }
};
