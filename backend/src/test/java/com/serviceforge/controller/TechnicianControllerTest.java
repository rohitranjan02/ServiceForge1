package com.serviceforge.controller;

import com.serviceforge.data.MockDataStore;
import com.serviceforge.service.TechnicianAvailabilityService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class TechnicianControllerTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        MockDataStore dataStore = new MockDataStore();
        dataStore.seed();
        TechnicianAvailabilityService service = new TechnicianAvailabilityService(dataStore);
        mockMvc = MockMvcBuilders.standaloneSetup(new TechnicianController(service)).build();
    }

    @Test
    void getAllTechniciansReturnsHttp200() throws Exception {
        mockMvc.perform(get("/api/technicians"))
                .andExpect(status().isOk());
    }

    @Test
    void getAllTechniciansReturnsAJsonArrayContainingEverySeededTechnician() throws Exception {
        mockMvc.perform(get("/api/technicians"))
                .andExpect(content().contentTypeCompatibleWith("application/json"))
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].name").value("Jordan Reyes"))
                .andExpect(jsonPath("$[0].region").value("North"))
                .andExpect(jsonPath("$[1].id").value(2))
                .andExpect(jsonPath("$[1].name").value("Priya Nair"))
                .andExpect(jsonPath("$[1].region").value("South"))
                .andExpect(jsonPath("$[2].id").value(3))
                .andExpect(jsonPath("$[2].name").value("Sam Okafor"))
                .andExpect(jsonPath("$[2].region").value("East"));
    }

    @Test
    void getAllTechniciansReturnsNoTechnicianOutsideTheSeededData() throws Exception {
        mockMvc.perform(get("/api/technicians"))
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[*].id").value(org.hamcrest.Matchers.contains(1, 2, 3)));
    }

    @Test
    void getAllTechniciansRequiresNeitherARequestBodyNorTechnicianId() throws Exception {
        mockMvc.perform(get("/api/technicians"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }
}
