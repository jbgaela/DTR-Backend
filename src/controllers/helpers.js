import { parseDateOnly } from "../domain/date.js";
import { invalidDateError } from "../errors.js";

export const parseRequestDate = (value) => {
  try {
    return parseDateOnly(value);
  } catch {
    throw invalidDateError();
  }
};
