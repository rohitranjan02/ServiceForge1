package com.serviceforge.data;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.serviceforge.model.SupportRecord;
import com.serviceforge.model.SupportRecordType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class SupportRecordStore {
    private final SupportRecordRepository repository;
    private final ObjectMapper objectMapper;

    public SupportRecordStore(SupportRecordRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public SupportRecord save(String tenantId, SupportRecordType type, String idempotencyKey,
                              Object value) {
        return saveWithId(tenantId, type, idempotencyKey, UUID.randomUUID().toString(), value);
    }

    @Transactional
    public SupportRecord saveWithId(String tenantId, SupportRecordType type, String idempotencyKey,
                                    String id, Object value) {
        if (id == null || id.isBlank()) {
            throw new IllegalArgumentException("Support record ID must be non-empty.");
        }
        String json = write(value);
        SupportRecord record = new SupportRecord(
                id.trim(), tenantId, type, idempotencyKey, json, Instant.now());
        return repository.saveAndFlush(record);
    }

    @Transactional(readOnly = true)
    public <T> Optional<T> find(String tenantId, SupportRecordType type, String id, Class<T> target) {
        return repository.findByTenantAndTypeAndId(tenantId, type, id)
                .map(record -> read(record.getPayload(), target));
    }

    @Transactional(readOnly = true)
    public <T> List<T> list(String tenantId, SupportRecordType type, Class<T> target) {
        return repository.findAllByTenantAndType(tenantId, type).stream()
                .map(record -> read(record.getPayload(), target))
                .toList();
    }

    @Transactional(readOnly = true)
    public <T> Optional<T> findByIdempotencyKey(String tenantId, SupportRecordType type,
                                                String key, Class<T> target) {
        return repository.findByTenantIdAndRecordTypeAndIdempotencyKey(
                        tenantId, type.name(), key)
                .map(record -> read(record.getPayload(), target));
    }

    @Transactional
    public <T> T update(String tenantId, SupportRecordType type, String id, Object value,
                        Class<T> target) {
        SupportRecord record = repository.findByTenantAndTypeAndId(tenantId, type, id)
                .orElseThrow(() -> new SupportNotFoundException("Record not found."));
        SupportRecord updated = new SupportRecord(record.getId(), tenantId, type,
                record.getIdempotencyKey(), write(value), record.getCreatedAt());
        repository.saveAndFlush(updated);
        return read(updated.getPayload(), target);
    }

    private String write(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not persist support record.", e);
        }
    }

    private <T> T read(String json, Class<T> target) {
        try {
            return objectMapper.readValue(json, target);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not read support record.", e);
        }
    }
}
