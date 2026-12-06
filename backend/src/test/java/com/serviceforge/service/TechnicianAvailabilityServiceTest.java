package com.serviceforge.service;

import com.serviceforge.data.MockDataStore;
import com.serviceforge.model.Job;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TechnicianAvailabilityServiceTest {

    private MockDataStore dataStore;
    private TechnicianAvailabilityService service;

    @BeforeEach
    void setUp() {
        dataStore = new MockDataStore();
        dataStore.seed();
        service = new TechnicianAvailabilityService(dataStore);
    }

    @Test
    void booksAJobForAnAvailableTechnician() {
        LocalDateTime start = LocalDateTime.now().withHour(17).withMinute(0).withSecond(0).withNano(0);
        LocalDateTime end = start.plusHours(1);

        Job job = service.bookJob(1L, "New Customer", start, end);

        assertEquals("New Customer", job.getCustomerName());
        assertEquals(1L, job.getTechnicianId());
    }

    @Test
    void rejectsABookingAtAnIdenticalStartTimeAsAnExistingJob() {
        LocalDateTime start = LocalDateTime.now().withHour(9).withMinute(0).withSecond(0).withNano(0);
        LocalDateTime end = start.plusHours(1);
        // Technician 1 already has a seeded job starting at 09:00 (see MockDataStore.seed()).

        assertThrows(IllegalStateException.class, () -> service.bookJob(1L, "Conflicting Customer", start, end));
    }

    @Test
    void throwsForAnUnknownTechnician() {
        LocalDateTime start = LocalDateTime.now().plusDays(1);
        LocalDateTime end = start.plusHours(1);

        assertThrows(IllegalArgumentException.class, () -> service.bookJob(999L, "Nobody", start, end));
    }

    @Test
    void availabilityRejectsOverlappingWindow() {
        LocalDateTime start = LocalDateTime.now().withHour(10).withMinute(0).withSecond(0).withNano(0);

        assertFalse(service.isAvailable(1L, start, start.plusHours(1)));
    }

    @Test
    void availabilityRejectsJobsInsideTheTravelBufferOnEitherSide() {
        LocalDateTime beforeExisting = LocalDateTime.now().withHour(11).withMinute(30).withSecond(0).withNano(0);
        LocalDateTime afterExisting = LocalDateTime.now().withHour(15).withMinute(45).withSecond(0).withNano(0);

        assertFalse(service.isAvailable(1L, beforeExisting, beforeExisting.plusMinutes(30)));
        assertFalse(service.isAvailable(1L, afterExisting, afterExisting.plusMinutes(30)));
    }

    @Test
    void availabilityAllowsWindowsOutsideTheTravelBuffer() {
        LocalDateTime afterMorningJob = LocalDateTime.now().withHour(11).withMinute(45).withSecond(0).withNano(0);
        LocalDateTime beforeAfternoonJob = LocalDateTime.now().withHour(12).withMinute(45).withSecond(0).withNano(0);

        assertTrue(service.isAvailable(1L, afterMorningJob, afterMorningJob.plusMinutes(30)));
        assertTrue(service.isAvailable(1L, beforeAfternoonJob, beforeAfternoonJob.plusMinutes(30)));
    }

    @Test
    void availabilityAllowsTechnicianWithNoConflictingJobs() {
        LocalDateTime start = LocalDateTime.now().withHour(9).withMinute(0).withSecond(0).withNano(0);

        assertTrue(service.isAvailable(3L, start, start.plusHours(1)));
    }

    @Test
    void availabilityRejectsInvalidWindow() {
        LocalDateTime start = LocalDateTime.now();

        assertThrows(IllegalArgumentException.class, () -> service.isAvailable(1L, start, start));
    }

    @Test
    void jobAvailabilityExcludesTheJobBeingEvaluatedFromConflicts() {
        LocalDateTime start = LocalDateTime.now().withHour(14).withMinute(0).withSecond(0).withNano(0);

        assertTrue(service.checkJobAvailability(2L, 1L, start, start.plusMinutes(90)).isAvailable());
    }

    @Test
    void jobAvailabilityRejectsAWindowThatDoesNotMatchTheJob() {
        LocalDateTime start = LocalDateTime.now().withHour(13).withMinute(0).withSecond(0).withNano(0);

        assertThrows(IllegalArgumentException.class,
                () -> service.checkJobAvailability(2L, 1L, start, start.plusMinutes(90)));
    }

    @Test
    void jobAvailabilityReturnsConflictWithoutCustomerDetails() {
        LocalDateTime start = LocalDateTime.now().withHour(10).withMinute(0).withSecond(0).withNano(0);

        var result = service.checkJobAvailability(3L, 1L, start, start.plusHours(2));

        assertFalse(result.isAvailable());
        assertEquals(45, result.getTravelBufferMinutes());
        assertEquals(start.withHour(9), result.getConflictingJobStart());
    }
}
