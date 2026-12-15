# Dependency Map

## Backend Maven

| Package | Version | Relationship |
|---|---:|---|
| spring-boot-starter-parent | 3.2.5 | Parent POM |
| spring-boot-starter-data-jpa | managed | persistence repositories |
| spring-boot-starter-web | managed | MVC REST APIs |
| spring-boot-starter-validation | managed | DTO validation |
| flyway-core | managed | schema migration |
| h2 | managed | runtime file-backed database |
| spring-boot-starter-test | managed | JUnit/Mockito tests |

## Frontend npm

| Package | Version | Relationship |
|---|---:|---|
| @angular/core | 16.2.0 | framework |
| @angular/common | 16.2.0 | HTTP/common APIs |
| @angular/forms | 16.2.0 | form directives |
| rxjs | 7.8.1 | observable streams |
| typescript | 5.1.6 | compilation |
| zone.js | 0.13.0 | Angular runtime |

## Internal relationships

- Angular TechnicianService calls /api/technicians and /api/jobs.
- JobController delegates to TechnicianAvailabilityService.
- TechnicianController delegates to TechnicianAvailabilityService.
- SupportController delegates to SupportService.
- SupportService uses SupportRecordStore, RefundDecisionCritic, SupportProperties, and tenant context.
- SupportRecordStore serializes DTOs to SupportRecordRepository.
