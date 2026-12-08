package com.serviceforge.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.Instant;

@Entity
@Table(
        name = "support_record",
        indexes = @Index(name = "ix_support_record_tenant_type", columnList = "tenant_id,record_type,created_at"),
        uniqueConstraints = @UniqueConstraint(
                name = "uq_support_record_idempotency",
                columnNames = {"tenant_id", "record_type", "idempotency_key"}))
public class SupportRecord {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "tenant_id", nullable = false, length = 120)
    private String tenantId;

    @Column(name = "record_type", nullable = false, length = 40)
    private String recordType;

    @Column(name = "idempotency_key", length = 200)
    private String idempotencyKey;

    @Lob
    @Column(nullable = false)
    private String payload;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected SupportRecord() {
    }

    public SupportRecord(String id, String tenantId, SupportRecordType recordType,
                         String idempotencyKey, String payload, Instant createdAt) {
        this.id = id;
        this.tenantId = tenantId;
        this.recordType = recordType.name();
        this.idempotencyKey = idempotencyKey;
        this.payload = payload;
        this.createdAt = createdAt;
    }

    public String getId() {
        return id;
    }

    public String getTenantId() {
        return tenantId;
    }

    public SupportRecordType getRecordType() {
        return SupportRecordType.valueOf(recordType);
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public String getPayload() {
        return payload;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
