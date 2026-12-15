Feature: Technician booking

Scenario: Existing technician books a valid job
  Given a technician exists and the requested time respects the travel buffer
  When the job is submitted
  Then the API returns 201 and stores the job

Scenario: Conflicting booking is rejected
  Given a technician has a conflicting job
  When the requested range overlaps or violates the travel buffer
  Then the API returns 409 with an ApiError
