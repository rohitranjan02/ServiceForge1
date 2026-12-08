package com.serviceforge.data;

import com.serviceforge.model.SupportRecord;
import com.serviceforge.model.SupportRecordType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SupportRecordRepository extends JpaRepository<SupportRecord, String> {
    Optional<SupportRecord> findByTenantIdAndRecordTypeAndId(
            String tenantId, String recordType, String id);

    Optional<SupportRecord> findByTenantIdAndRecordTypeAndIdempotencyKey(
            String tenantId, String recordType, String idempotencyKey);

    List<SupportRecord> findAllByTenantIdAndRecordTypeOrderByCreatedAtDesc(
            String tenantId, String recordType);

    default Optional<SupportRecord> findByTenantAndTypeAndId(
            String tenantId, SupportRecordType type, String id) {
        return findByTenantIdAndRecordTypeAndId(tenantId, type.name(), id);
    }

    default List<SupportRecord> findAllByTenantAndType(String tenantId, SupportRecordType type) {
        return findAllByTenantIdAndRecordTypeOrderByCreatedAtDesc(tenantId, type.name());
    }
}
