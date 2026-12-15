# Feature 2 — Technician List API

| Field | Value |
|---|---|
| **Status** | Candidate-built / in progress |
| **One-line intent** | Return the technician list from the scheduling API |
| **Depends on** | None — technician discovery is independent of the prior feature's booking decisions |
| **In scope** | Add or preserve a `GET /api/technicians` scheduling API operation that returns all technicians currently seeded in the in-memory scheduling data |
| **Out of scope** | Technician job listing, job booking, filtering, pagination, sorting, authentication, persistence, and changes to the technician data model |
| **Definition of Done** | - A request to `GET /api/technicians` receives HTTP 200.<br>- The response body is a JSON array containing every technician currently seeded in the in-memory scheduling data.<br>- The response contains no technician that is not currently seeded in the in-memory scheduling data.<br>- The response is returned without requiring a request-body parameter or a technician ID |

## Artifacts this feature touches
- `backend/src/main/java/com/serviceforge/controller/TechnicianController.java` — exposes `GET /api/technicians` and returns the complete technician list.
- `backend/src/main/java/com/serviceforge/service/TechnicianAvailabilityService.java` — delegates technician-list retrieval to the in-memory store.
- `backend/src/main/java/com/serviceforge/data/MockDataStore.java` — provides the currently seeded technicians.
- `pipeline/features/feature-2-technician-list-api.md` — records the feature artifacts.
