export interface Job {
  id: string;
  customerName?: string;
  requiredSkill?: string;
  windowStart: string;
  windowEnd: string;
  assignedTechnicianId?: string;
  status: string;
}

export interface Technician {
  id: string;
  name: string;
  skills: string[];
}

export interface Part {
  sku: string;
  name: string;
  quantityOnHand: number;
}

export interface Reservation {
  reservationId: string;
  sku: string;
  jobId: string;
  quantity: number;
  status?: string;
}

export interface TechnicianAvailability {
  availableTechnicians: Array<{ id: string; name: string }>;
  blockedTechnicians: Array<{ id: string; name: string; reason: string }>;
  reasoning: string;
}

export interface PartStock {
  sku: string;
  name: string;
  quantityOnHand: number;
  available: boolean;
}

export interface ReservationResult {
  reservationCreated: true;
  reservationId: string;
  sku: string;
  jobId: string;
}

export interface DispatchBrief {
  openAfternoonJobs: Array<{
    jobId: string;
    requiredSkill: string;
    windowStart: string;
    windowEnd: string;
    status: string;
    assignedTechnicianId?: string;
  }>;
  reservations: Reservation[];
}
