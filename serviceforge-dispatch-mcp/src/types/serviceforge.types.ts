export type JobStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";

export interface Technician {
  id: number;
  name: string;
  region: string;
}

export interface Job {
  id: number;
  technicianId: number;
  customerName: string;
  startTime: string;
  endTime: string;
  status: JobStatus;
}

export interface TechnicianAvailability {
  jobId: string;
  technicianId: number;
  available: boolean;
  reason: string;
  travelBufferMinutes: number;
  conflictingJobStart: string | null;
  conflictingJobEnd: string | null;
}

export interface ServiceForgeApi {
  getTechnicians(): Promise<Technician[]>;
  getTechnicianJobs(technicianId: number): Promise<Job[]>;
  getTechnicianAvailability(
    jobId: string,
    technicianId: number,
    windowStart: string,
    windowEnd: string
  ): Promise<TechnicianAvailability>;
}
