package com.serviceforge.service;

import com.serviceforge.data.MockDataStore;
import com.serviceforge.dto.TechnicianAvailabilityResponse;
import com.serviceforge.model.Job;
import com.serviceforge.model.JobStatus;
import com.serviceforge.model.Technician;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * Feature 1 — Technician Availability Calendar.
 *
 * See pipeline/features/feature-1-technician-availability.md for the spec this was built against,
 * and pipeline/decisions/feature-1-decisions.md for the decisions referenced below.
 */
@Service
public class TechnicianAvailabilityService {

    /**
     * Decision (see pipeline/decisions/feature-1-decisions.md): every booked job reserves an
     * additional 45-minute travel buffer on top of its own start/end time, to account for the
     * technician getting to the next job. This is what actually limits how many jobs can be
     * scheduled for one technician in a day — anything reasoning about daily capacity needs
     * this number, not a guess.
     */
    public static final int TRAVEL_BUFFER_MINUTES = 45;

    private final MockDataStore dataStore;

    public TechnicianAvailabilityService(MockDataStore dataStore) {
        this.dataStore = dataStore;
    }

    public List<Technician> getAllTechnicians() {
        return dataStore.getAllTechnicians();
    }

    public Optional<Technician> findTechnician(Long technicianId) {
        return dataStore.findTechnician(technicianId);
    }

    public List<Job> getJobsForTechnician(Long technicianId) {
        return dataStore.getJobsForTechnician(technicianId);
    }

    public Optional<Job> findConflictingJob(
            Long technicianId, LocalDateTime startTime, LocalDateTime endTime) {
        return findConflictingJob(technicianId, null, startTime, endTime);
    }

    public Optional<Job> findConflictingJob(
            Long technicianId, Long excludedJobId, LocalDateTime startTime, LocalDateTime endTime) {
        return dataStore.getJobsForTechnician(technicianId).stream()
                .filter(existing -> !existing.getId().equals(excludedJobId))
                .filter(existing -> overlapsWithTravelBuffer(existing, startTime, endTime))
                .findFirst();
    }

    public boolean isAvailable(Long technicianId, LocalDateTime startTime, LocalDateTime endTime) {
        if (findTechnician(technicianId).isEmpty()) {
            throw new IllegalArgumentException("No technician with id " + technicianId);
        }
        validateWindow(startTime, endTime);
        return findConflictingJob(technicianId, startTime, endTime).isEmpty();
    }

    public TechnicianAvailabilityResponse checkJobAvailability(
            Long jobId, Long technicianId, LocalDateTime windowStart, LocalDateTime windowEnd) {
        validateWindow(windowStart, windowEnd);
        Technician technician = dataStore.findTechnician(technicianId)
                .orElseThrow(() -> new IllegalArgumentException("No technician with id " + technicianId));
        Job job = dataStore.findJob(jobId)
                .orElseThrow(() -> new IllegalArgumentException("No job with id " + jobId));
        if (job.getStatus() != JobStatus.SCHEDULED) {
            throw new IllegalArgumentException("Job " + jobId + " is not scheduled");
        }
        if (!job.getStartTime().equals(windowStart) || !job.getEndTime().equals(windowEnd)) {
            throw new IllegalArgumentException("Window must match the scheduled time for job " + jobId);
        }

        Optional<Job> conflict = findConflictingJob(technicianId, jobId, windowStart, windowEnd);
        boolean available = conflict.isEmpty();
        String reason = available
                ? "Technician is available for the requested time window."
                : "A conflicting job is scheduled from " + conflict.orElseThrow().getStartTime()
                        + " to " + conflict.orElseThrow().getEndTime() + ".";
        return new TechnicianAvailabilityResponse(
                String.valueOf(jobId),
                technician.getId(),
                available,
                reason,
                TRAVEL_BUFFER_MINUTES,
                conflict.map(Job::getStartTime).orElse(null),
                conflict.map(Job::getEndTime).orElse(null));
    }

    /** Books a new job for a technician, rejecting conflicts with existing bookings. */
    public Job bookJob(Long technicianId, String customerName, LocalDateTime startTime, LocalDateTime endTime) {
        synchronized (dataStore) {
            Technician technician = dataStore.findTechnician(technicianId)
                    .orElseThrow(() -> new IllegalArgumentException("No technician with id " + technicianId));

            validateWindow(startTime, endTime);
            boolean hasConflict = findConflictingJob(technicianId, startTime, endTime).isPresent();

            if (hasConflict) {
                throw new IllegalStateException(
                        "Technician " + technician.getName() + " already has a job at " + startTime);
            }

            Job job = new Job(dataStore.nextJobId(), technicianId, customerName, startTime, endTime,
                    JobStatus.SCHEDULED);
            return dataStore.save(job);
        }
    }

    private boolean overlapsWithTravelBuffer(Job existing, LocalDateTime startTime, LocalDateTime endTime) {
        return startTime.isBefore(existing.getEndTime().plusMinutes(TRAVEL_BUFFER_MINUTES))
                && existing.getStartTime().isBefore(endTime.plusMinutes(TRAVEL_BUFFER_MINUTES));
    }

    private void validateWindow(LocalDateTime startTime, LocalDateTime endTime) {
        if (startTime == null || endTime == null || !endTime.isAfter(startTime)) {
            throw new IllegalArgumentException("Window end must be after window start");
        }
    }
}
