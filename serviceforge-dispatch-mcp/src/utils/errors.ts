export type McpErrorCode =
  | "VALIDATION_ERROR"
  | "UNKNOWN_SKU"
  | "UNKNOWN_JOB"
  | "INSUFFICIENT_STOCK"
  | "SERVICE_UNAVAILABLE"
  | "UPSTREAM_ERROR"
  | "RESOURCE_TOO_LARGE";

export class McpActionError extends Error {
  constructor(
    readonly code: McpErrorCode,
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = "McpActionError";
  }
}

export class ServiceForgeHttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly responseBody?: unknown,
  ) {
    super(message);
    this.name = "ServiceForgeHttpError";
  }
}

export function toMcpErrorResult(error: unknown) {
  const mapped =
    error instanceof McpActionError
      ? error
      : error instanceof ServiceForgeHttpError
        ? mapHttpError(error)
        : isConnectionError(error)
          ? new McpActionError(
              "SERVICE_UNAVAILABLE",
              "ServiceForge at localhost:8080 did not respond. Verify mvn spring-boot:run is running.",
            )
          : new McpActionError(
              "UPSTREAM_ERROR",
              "ServiceForge returned an unexpected response. Retry or check the ServiceForge API.",
            );

  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({
          error: {
            code: mapped.code,
            ...(mapped.field ? { field: mapped.field } : {}),
            message: mapped.message,
          },
        }),
      },
    ],
  };
}

export function mapHttpError(error: ServiceForgeHttpError): McpActionError {
  if (error.status === 404) {
    return new McpActionError("UPSTREAM_ERROR", error.message);
  }
  if (error.status === 409) {
    return new McpActionError("INSUFFICIENT_STOCK", error.message);
  }
  if (error.status === 400) {
    return new McpActionError("VALIDATION_ERROR", error.message);
  }
  if (error.status >= 500) {
    return new McpActionError(
      "UPSTREAM_ERROR",
      "ServiceForge returned an unexpected response. Retry or check the ServiceForge API.",
    );
  }
  return new McpActionError("UPSTREAM_ERROR", error.message);
}

function isConnectionError(error: unknown): boolean {
  return (
    error instanceof TypeError ||
    (error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError"))
  );
}
