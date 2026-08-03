import { serializeProfile } from "../models/serializers.js";

export const createProfileService = ({ profileModel }) => ({
  get: async () => serializeProfile(await profileModel.ensure()),
  save: async (data) => serializeProfile(await profileModel.save(data))
});
