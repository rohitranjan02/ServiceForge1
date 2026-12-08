CREATE TABLE support_record (
    id VARCHAR(36) PRIMARY KEY,
    tenant_id VARCHAR(120) NOT NULL,
    record_type VARCHAR(40) NOT NULL,
    idempotency_key VARCHAR(200),
    payload CLOB NOT NULL,
    created_at TIMESTAMP NOT NULL,
    CONSTRAINT uq_support_record_idempotency UNIQUE (tenant_id, record_type, idempotency_key)
);

CREATE INDEX ix_support_record_tenant_type
    ON support_record (tenant_id, record_type, created_at);
