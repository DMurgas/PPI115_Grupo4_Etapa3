-- Ajustes aditivos para Etapa 3 respecto al schema.sql de Etapa 2.
-- La distribución entregada usa database/schema.sql (ya contiene estos ajustes).
-- Este archivo es solo una referencia para una instalación preexistente de Etapa 2.
-- Ejecutar una sola vez como biblioteca_migrator, tras respaldar la BD.
ALTER TABLE users
  MODIFY user_type ENUM('ESTUDIANTE','DOCENTE','BIBLIOTECARIO','DIRECTOR','EMPLEADO') NOT NULL,
  ADD COLUMN card_code VARCHAR(60) NULL,
  ADD UNIQUE KEY uq_users_card_code (card_code);

ALTER TABLE reservations
  ADD COLUMN copy_id BIGINT UNSIGNED NULL AFTER reservation_status,
  ADD COLUMN active_copy_id BIGINT UNSIGNED NULL,
  ADD UNIQUE KEY uq_reservations_one_active_per_copy (active_copy_id),
  ADD KEY idx_reservations_copy_status (copy_id, reservation_status),
  ADD CONSTRAINT fk_reservations_copy FOREIGN KEY (copy_id)
    REFERENCES copies(copy_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT fk_reservations_active_copy FOREIGN KEY (active_copy_id)
    REFERENCES copies(copy_id) ON DELETE RESTRICT ON UPDATE CASCADE;

-- En el esquema de Etapa 2, loans.active_copy_id y
-- renewal_requests.pending_loan_id eran columnas generadas. En MariaDB 10.11
-- deben convertirse a columnas normales antes de usar el nuevo flujo transaccional.
-- Esta migración de referencia requiere respaldo y adaptación al estado real de la BD.
ALTER TABLE loans
  DROP INDEX uq_loans_one_active_per_copy,
  MODIFY COLUMN active_copy_id BIGINT UNSIGNED NULL,
  ADD UNIQUE KEY uq_loans_one_active_per_copy (active_copy_id),
  ADD CONSTRAINT fk_loans_active_copy FOREIGN KEY (active_copy_id)
    REFERENCES copies(copy_id) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE renewal_requests
  DROP INDEX uq_renewals_one_pending_per_loan,
  MODIFY COLUMN pending_loan_id BIGINT UNSIGNED NULL,
  ADD UNIQUE KEY uq_renewals_one_pending_per_loan (pending_loan_id),
  ADD CONSTRAINT fk_renewals_pending_loan FOREIGN KEY (pending_loan_id)
    REFERENCES loans(loan_id) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS external_integration_events (
  integration_event_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  interface_id VARCHAR(10) NOT NULL,
  operation_code VARCHAR(80) NOT NULL,
  correlation_id VARCHAR(100) NOT NULL,
  direction ENUM('INBOUND','OUTBOUND') NOT NULL,
  event_status ENUM('PENDING','ACCEPTED','FAILED','RETRY_REQUIRED') NOT NULL,
  request_summary VARCHAR(500) NULL,
  response_summary VARCHAR(500) NULL,
  error_code VARCHAR(60) NULL,
  occurred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (integration_event_id),
  UNIQUE KEY uq_integration_correlation (correlation_id),
  KEY idx_integration_interface_status (interface_id, event_status, occurred_at)
) ENGINE=InnoDB;
