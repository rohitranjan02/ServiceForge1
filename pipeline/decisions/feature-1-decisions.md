# Feature 1 — Decision Log

Decisions made while building Feature 1 that later features may need to retrieve. This file exists so a later feature's memory-retrieval step has something concrete to pull a single fact from, instead of needing the entire build history in context.

## Decision: standard travel buffer per job is 45 minutes

**What was decided:** every booked job reserves not just its own start/end time on a technician's calendar, but an additional 45-minute travel buffer, to account for the technician getting to the next job. This is encoded as `TRAVEL_BUFFER_MINUTES = 45` in `TechnicianAvailabilityService`.

**Why it matters beyond Feature 1:** this buffer is what actually limits how many jobs — and, later, how many parts-reservations tied to those jobs — can realistically be scheduled for one technician in a day. Anything built on top of the calendar that reasons about "how many jobs can fit today" needs this number, not a guess.

**Where it lives in code:** `backend/src/main/java/com/serviceforge/service/TechnicianAvailabilityService.java`, `TRAVEL_BUFFER_MINUTES` constant.

## Historical defect: overlap detection compared exact start times

**Original behavior:** the overlap check in `bookJob(...)` rejected a new booking only if its start time exactly matched an existing booking's start time. It did not check whether the two time ranges genuinely overlapped.

**Resolution:** fixed during the Fix the Bug, Twice kata. The service now checks buffered time windows for the same technician and protects the check-and-save operation with the in-memory store lock. The 45-minute buffer above remains the scheduling rule; the overlap fix does not replace or remove it.

**Regression scenario:** a scheduled 09:00-11:00 job and a new 10:00-12:00 job for the same technician must not both be accepted. See `backend/src/test/java/com/serviceforge/service/TechnicianAvailabilityServiceTest.java`.
