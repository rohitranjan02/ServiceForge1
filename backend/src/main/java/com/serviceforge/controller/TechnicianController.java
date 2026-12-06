package com.serviceforge.controller;

import com.serviceforge.dto.ApiError;
import com.serviceforge.dto.TechnicianAvailabilityResponse;
import com.serviceforge.model.Job;
import com.serviceforge.model.Technician;
import com.serviceforge.service.TechnicianAvailabilityService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.List;

@RestController
@RequestMapping("/api/technicians")
public class TechnicianController {

    private final TechnicianAvailabilityService availabilityService;

    public TechnicianController(TechnicianAvailabilityService availabilityService) {
        this.availabilityService = availabilityService;
    }

    @GetMapping
    public ResponseEntity<List<Technician>> getAllTechnicians() {
        return ResponseEntity.ok(availabilityService.getAllTechnicians());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getTechnician(@PathVariable Long id) {
        return availabilityService.findTechnician(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(404).body(new ApiError("No technician with id " + id)));
    }

    @GetMapping("/{id}/jobs")
    public ResponseEntity<?> getJobsForTechnician(@PathVariable Long id) {
        if (availabilityService.findTechnician(id).isEmpty()) {
            return ResponseEntity.status(404).body(new ApiError("No technician with id " + id));
        }
        List<Job> jobs = availabilityService.getJobsForTechnician(id);
        return ResponseEntity.ok(jobs);
    }

    @GetMapping("/{id}/availability")
    public ResponseEntity<?> getAvailability(
            @PathVariable Long id,
            @RequestParam(required = false) String jobId,
            @RequestParam(required = false) String windowStart,
            @RequestParam(required = false) String windowEnd) {
        if (jobId == null || jobId.isBlank()) {
            return ResponseEntity.badRequest().body(new ApiError("jobId must not be empty"));
        }
        LocalDateTime parsedWindowStart;
        LocalDateTime parsedWindowEnd;
        try {
            parsedWindowStart = LocalDateTime.parse(windowStart);
            parsedWindowEnd = LocalDateTime.parse(windowEnd);
        } catch (DateTimeParseException | NullPointerException e) {
            return ResponseEntity.badRequest()
                    .body(new ApiError("windowStart and windowEnd must be valid ISO-8601 local date-times"));
        }
        try {
            Long parsedJobId;
            try {
                parsedJobId = Long.valueOf(jobId);
            } catch (NumberFormatException e) {
                return ResponseEntity.badRequest()
                        .body(new ApiError("jobId must be a numeric ServiceForge job id"));
            }
            TechnicianAvailabilityResponse response =
                    availabilityService.checkJobAvailability(parsedJobId, id, parsedWindowStart, parsedWindowEnd);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            if (e.getMessage().startsWith("No technician") || e.getMessage().startsWith("No job")) {
                return ResponseEntity.status(404).body(new ApiError(e.getMessage()));
            }
            return ResponseEntity.badRequest().body(new ApiError(e.getMessage()));
        }
    }
}
