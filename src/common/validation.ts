import { ZodError, type ZodType } from "zod";
import { AppError } from "./errors.js";

export function parseSchema<T>(schema: ZodType<T>, input: unknown): T {
  try {
    return schema.parse(input);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new AppError(400, "Validation failed", error.flatten());
    }

    throw error;
  }
}
