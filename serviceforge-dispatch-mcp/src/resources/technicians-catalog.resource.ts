import type { ServiceForgeApi } from "../types/serviceforge.types.js";

export async function buildTechniciansCatalog(api: ServiceForgeApi) {
  const technicians = await api.getTechnicians();
  return {
    technicians: technicians.map((technician) => ({
      technicianId: String(technician.id),
      name: technician.name,
      region: technician.region
    }))
  };
}
