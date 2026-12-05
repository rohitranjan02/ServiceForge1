---
name: overlap-booking
description: Investigates and validates technician booking conflicts using ServiceForge's existing scheduling rules.
---

# Overlap Booking

Use this skill when investigating or changing technician scheduling conflict behavior. Read `pipeline/features/feature-1-technician-availability.md` and `pipeline/decisions/feature-1-decisions.md` first; existing repository rules are the source of truth. Do not invent booking policies.

Check:

- Technician identity: bookings for different technicians must not conflict solely because their times match.
- Both start and end times, including identical, partial, and nested windows.
- Exact boundaries: adjacent windows, equal endpoints, and the repository's established interval semantics.
- Existing booking statuses and cancellation rules. Inspect how statuses are actually used; do not infer new status policy from enum names alone.
- The recorded 45-minute travel buffer. Preserve its meaning and determine how it affects before/after scheduling and boundary tests.
- Existing date/time and timezone conventions. In ServiceForge, do not introduce timezone conversions or new date types without a project decision.
- Concurrent booking requests: determine whether the check-and-save operation can interleave and whether the current storage architecture provides a suitable atomicity mechanism.
- Application/request validation and persistence-level protections only where the existing architecture requires them. This project uses an in-memory `MockDataStore`; do not add a database or claim database-level guarantees.

For half-open intervals `[startA, endA)` and `[startB, endB)`, overlap is `startA < endB && startB < endA`. Use this model only if it agrees with the existing booking semantics and the recorded travel-buffer policy. Cover identical, partial, nested, adjacent, different-technician, and relevant status/buffer cases in tests as appropriate.
