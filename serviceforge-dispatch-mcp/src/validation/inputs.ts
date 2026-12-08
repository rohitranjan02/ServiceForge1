import { McpActionError } from "../utils/errors.js";

export function requiredText(value: unknown, field: string, label = field): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new McpActionError(
      "VALIDATION_ERROR",
      `${label} must be non-empty.`,
      field,
    );
  }
  return value.trim();
}

export function positiveInteger(value: unknown): number {
  if (!Number.isInteger(value) || typeof value !== "number" || value < 1) {
    throw new McpActionError(
      "VALIDATION_ERROR",
      "Quantity must be greater than zero.",
      "quantity",
    );
  }
  return value;
}
