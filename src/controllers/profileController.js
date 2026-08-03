import { parseBody, profileSchema } from "../validation.js";

export const createProfileController = ({ profileService }) => ({
  get: async (_request, response) => response.json(await profileService.get()),
  save: async (request, response) => response.json(await profileService.save(parseBody(profileSchema, request.body)))
});
