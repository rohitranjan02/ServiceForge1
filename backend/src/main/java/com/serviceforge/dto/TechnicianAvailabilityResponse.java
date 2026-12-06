package com.serviceforge.dto;

import java.time.LocalDateTime;

public class TechnicianAvailabilityResponse {

    private final String jobId;
    private final Long technicianId;
    private final boolean available;
    private final String reason;
    private final int travelBufferMinutes;
    private final LocalDateTime conflictingJobStart;
    private final LocalDateTime conflictingJobEnd;

    public TechnicianAvailabilityResponse(
            String jobId,
            Long technicianId,
            boolean available,
            String reason,
            int travelBufferMinutes,
            LocalDateTime conflictingJobStart,
            LocalDateTime conflictingJobEnd) {
        this.jobId = jobId;
        this.technicianId = technicianId;
        this.available = available;
        this.reason = reason;
        this.travelBufferMinutes = travelBufferMinutes;
        this.conflictingJobStart = conflictingJobStart;
        this.conflictingJobEnd = conflictingJobEnd;
    }

    public String getJobId() {
        return jobId;
    }

    public Long getTechnicianId() {
        return technicianId;
    }

    public boolean isAvailable() {
        return available;
    }

    public String getReason() {
        return reason;
    }

    public int getTravelBufferMinutes() {
        return travelBufferMinutes;
    }

    public LocalDateTime getConflictingJobStart() {
        return conflictingJobStart;
    }

    public LocalDateTime getConflictingJobEnd() {
        return conflictingJobEnd;
    }
}
