export const CONNECTION_FAILURE =
  "ServiceForge at localhost:8080 did not respond; is mvn spring-boot:run up?";
export const INTERNAL_FAILURE =
  "ServiceForge encountered an internal error while processing the request.";

export class ServiceForgeRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ServiceForgeRequestError";
  }
}

export function messageForHttpError(
  status: number,
  apiMessage: string | undefined,
  path: string
): string {
  if (status === 400) {
    return apiMessage ? `Invalid request: ${apiMessage}` : "Invalid request sent to ServiceForge.";
  }
  if (status === 404) {
    const jobId = apiMessage?.match(/^No job with id (\S+)/i)?.[1];
    if (jobId) {
      return `Job '${jobId}' was not found in ServiceForge.`;
    }
    const technicianId = path.match(/^\/api\/technicians\/(\d+)/)?.[1];
    if (technicianId) {
      return `Technician '${technicianId}' was not found in ServiceForge.`;
    }
    return apiMessage || "The requested ServiceForge resource was not found.";
  }
  if (status === 409) {
    return apiMessage || "ServiceForge could not complete the request because it conflicts with current data.";
  }
  if (status >= 500) {
    return INTERNAL_FAILURE;
  }
  return apiMessage || `ServiceForge returned HTTP ${status}.`;
}

export function isConnectionFailure(error: unknown): boolean {
  if (error instanceof Error) {
    return error.name === "AbortError" || error.name === "TimeoutError" || error instanceof TypeError;
  }
  return false;
}
