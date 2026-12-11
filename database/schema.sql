-- Sistema de Biblioteca Universitaria - Grupo 4
-- Propuesta de esquema MariaDB / InnoDB / utf8mb4
-- Compatible como diseño objetivo con MariaDB 10.11.x; validar en una instancia
-- de pruebas antes de integrarlo al entorno institucional.
-- No contiene datos reales ni credenciales.

-- El cliente de MariaDB debe seleccionar previamente la base objetivo. Compose
-- selecciona MARIADB_DATABASE; la misma definición sirve para biblioteca_ues_test.

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS roles (
  role_id SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_code VARCHAR(30) NOT NULL,
  role_name VARCHAR(80) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (role_id),
  UNIQUE KEY uq_roles_code (role_code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  user_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  institutional_id VARCHAR(30) NOT NULL,
  identity_issuer VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
  identity_subject VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NULL,
  user_type ENUM('ESTUDIANTE','DOCENTE','BIBLIOTECARIO','DIRECTOR','EMPLEADO') NOT NULL,
  card_code VARCHAR(60) NULL,
  status ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_institutional_id (institutional_id),
  UNIQUE KEY uq_users_identity_issuer_subject (identity_issuer, identity_subject),
  UNIQUE KEY uq_users_card_code (card_code),
  KEY idx_users_name (full_name),
  KEY idx_users_type_status (user_type, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_roles (
  user_id BIGINT UNSIGNED NOT NULL,
  role_id SMALLINT UNSIGNED NOT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id)
    REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id)
    REFERENCES roles(role_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS publishers (
  publisher_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  publisher_code VARCHAR(30) NOT NULL,
  publisher_name VARCHAR(150) NOT NULL,
  country VARCHAR(80) NULL,
  status ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (publisher_id),
  UNIQUE KEY uq_publishers_code (publisher_code),
  UNIQUE KEY uq_publishers_name_country (publisher_name, country)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS authors (
  author_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  author_name VARCHAR(180) NOT NULL,
  normalized_name VARCHAR(180) NOT NULL,
  PRIMARY KEY (author_id),
  UNIQUE KEY uq_authors_normalized_name (normalized_name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bibliographic_materials (
  material_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  material_code VARCHAR(30) NOT NULL,
  isbn VARCHAR(20) NULL,
  title VARCHAR(250) NOT NULL,
  description TEXT NULL,
  edition VARCHAR(50) NULL,
  publication_year SMALLINT UNSIGNED NULL,
  subject_area VARCHAR(120) NULL,
  material_type VARCHAR(60) NOT NULL,
  publisher_id BIGINT UNSIGNED NULL,
  status ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_by BIGINT UNSIGNED NULL,
  modified_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (material_id),
  UNIQUE KEY uq_materials_code (material_code),
  UNIQUE KEY uq_materials_isbn (isbn),
  KEY idx_materials_title (title),
  KEY idx_materials_area (subject_area),
  KEY idx_materials_status (status),
  CONSTRAINT fk_materials_publisher FOREIGN KEY (publisher_id)
    REFERENCES publishers(publisher_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_materials_created_by FOREIGN KEY (created_by)
    REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_materials_modified_by FOREIGN KEY (modified_by)
    REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_materials_year CHECK (publication_year IS NULL OR publication_year BETWEEN 1450 AND 2100)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS material_authors (
  material_id BIGINT UNSIGNED NOT NULL,
  author_id BIGINT UNSIGNED NOT NULL,
  author_order SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (material_id, author_id),
  UNIQUE KEY uq_material_author_order (material_id, author_order),
  CONSTRAINT fk_material_authors_material FOREIGN KEY (material_id)
    REFERENCES bibliographic_materials(material_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_material_authors_author FOREIGN KEY (author_id)
    REFERENCES authors(author_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS copies (
  copy_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  copy_code VARCHAR(30) NOT NULL,
  material_id BIGINT UNSIGNED NOT NULL,
  barcode VARCHAR(60) NOT NULL,
  location_code VARCHAR(80) NOT NULL,
  acquisition_date DATE NULL,
  copy_status ENUM('AVAILABLE','ON_LOAN','RESERVED','MAINTENANCE','WITHDRAWN') NOT NULL DEFAULT 'AVAILABLE',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (copy_id),
  UNIQUE KEY uq_copies_code (copy_code),
  UNIQUE KEY uq_copies_barcode (barcode),
  KEY idx_copies_material_status (material_id, copy_status),
  CONSTRAINT fk_copies_material FOREIGN KEY (material_id)
    REFERENCES bibliographic_materials(material_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reservations (
  reservation_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reservation_code VARCHAR(30) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  material_id BIGINT UNSIGNED NOT NULL,
  reservation_status ENUM('ACTIVE','FULFILLED','CANCELLED','EXPIRED') NOT NULL DEFAULT 'ACTIVE',
  copy_id BIGINT UNSIGNED NULL,
  -- Columna normal, sincronizada por el Servicio de Dominio dentro de la transacción.
  -- UNIQUE permite varios NULL y evita dos reservas activas para el mismo ejemplar.
  active_copy_id BIGINT UNSIGNED NULL,
  reservation_channel ENUM('ONLINE','IN_PERSON') NOT NULL,
  reserved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  cancelled_at DATETIME NULL,
  fulfilled_at DATETIME NULL,
  created_by BIGINT UNSIGNED NULL,
  PRIMARY KEY (reservation_id),
  UNIQUE KEY uq_reservations_code (reservation_code),
  UNIQUE KEY uq_reservations_one_active_per_copy (active_copy_id),
  KEY idx_reservations_copy_status (copy_id, reservation_status),
  KEY idx_reservations_user_status (user_id, reservation_status, reserved_at),
  KEY idx_reservations_material_status (material_id, reservation_status),
  CONSTRAINT fk_reservations_user FOREIGN KEY (user_id)
    REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_reservations_material FOREIGN KEY (material_id)
    REFERENCES bibliographic_materials(material_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_reservations_copy FOREIGN KEY (copy_id)
    REFERENCES copies(copy_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_reservations_active_copy FOREIGN KEY (active_copy_id)
    REFERENCES copies(copy_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_reservations_created_by FOREIGN KEY (created_by)
    REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_reservations_cancelled CHECK (reservation_status <> 'CANCELLED' OR cancelled_at IS NOT NULL)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS loans (
  loan_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  loan_code VARCHAR(30) NOT NULL,
  copy_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  registered_by BIGINT UNSIGNED NOT NULL,
  loan_type ENUM('INTERNAL','EXTERNAL') NOT NULL,
  loan_status ENUM('ACTIVE','RETURNED','CANCELLED') NOT NULL DEFAULT 'ACTIVE',
  loaned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  due_at DATETIME NOT NULL,
  returned_at DATETIME NULL,
  -- Columna normal para indexar únicamente préstamos activos. El Servicio de Dominio
  -- la sincroniza con copy_id/status en la misma transacción; UNIQUE evita doble préstamo.
  active_copy_id BIGINT UNSIGNED NULL,
  PRIMARY KEY (loan_id),
  UNIQUE KEY uq_loans_code (loan_code),
  UNIQUE KEY uq_loans_one_active_per_copy (active_copy_id),
  KEY idx_loans_user_date (user_id, loaned_at),
  KEY idx_loans_due_status (loan_status, due_at),
  KEY idx_loans_copy (copy_id),
  CONSTRAINT fk_loans_copy FOREIGN KEY (copy_id)
    REFERENCES copies(copy_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_loans_active_copy FOREIGN KEY (active_copy_id)
    REFERENCES copies(copy_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_loans_user FOREIGN KEY (user_id)
    REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_loans_registered_by FOREIGN KEY (registered_by)
    REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_loans_returned CHECK
    ((loan_status = 'RETURNED' AND returned_at IS NOT NULL) OR
     (loan_status <> 'RETURNED' AND returned_at IS NULL))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS returns (
  return_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  loan_id BIGINT UNSIGNED NOT NULL,
  received_by BIGINT UNSIGNED NOT NULL,
  returned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  condition_notes VARCHAR(500) NULL,
  PRIMARY KEY (return_id),
  UNIQUE KEY uq_returns_loan (loan_id),
  CONSTRAINT fk_returns_loan FOREIGN KEY (loan_id)
    REFERENCES loans(loan_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_returns_received_by FOREIGN KEY (received_by)
    REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Copia mínima de la información recibida de Colecturía para que la API INT-08
-- pueda consultar multas bibliotecarias pendientes. Colecturía sigue siendo
-- la fuente institucional del cálculo y del estado oficial.
CREATE TABLE IF NOT EXISTS library_fines (
  fine_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  colecturia_fine_id VARCHAR(80) NOT NULL,
  institutional_id VARCHAR(30) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  loan_id BIGINT UNSIGNED NULL,
  amount DECIMAL(10,2) NOT NULL,
  days_late SMALLINT UNSIGNED NULL,
  fine_status ENUM('PENDING','PAID','CANCELLED') NOT NULL,
  source_system VARCHAR(80) NOT NULL DEFAULT 'COLECTURIA',
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status_updated_at DATETIME NULL,
  PRIMARY KEY (fine_id),
  UNIQUE KEY uq_fines_remote_id (colecturia_fine_id),
  KEY idx_fines_student_status (institutional_id, fine_status),
  KEY idx_fines_user_status (user_id, fine_status),
  CONSTRAINT fk_fines_user FOREIGN KEY (user_id)
    REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_fines_loan FOREIGN KEY (loan_id)
    REFERENCES loans(loan_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_fines_amount CHECK (amount >= 0)
) ENGINE=InnoDB;

-- La solicitud no renueva el préstamo. Su estado inicial es PENDING y requiere
-- decisión de un Bibliotecario autorizado.
CREATE TABLE IF NOT EXISTS renewal_requests (
  renewal_request_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_code VARCHAR(30) NOT NULL,
  loan_id BIGINT UNSIGNED NOT NULL,
  requested_by BIGINT UNSIGNED NOT NULL,
  request_status ENUM('PENDING','APPROVED','REJECTED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_by BIGINT UNSIGNED NULL,
  decided_at DATETIME NULL,
  decision_notes VARCHAR(500) NULL,
  -- Columna normal indexada para impedir más de una renovación pendiente por préstamo.
  -- El Servicio de Dominio la sincroniza con loan_id/request_status en la misma transacción.
  pending_loan_id BIGINT UNSIGNED NULL,
  PRIMARY KEY (renewal_request_id),
  UNIQUE KEY uq_renewals_code (request_code),
  UNIQUE KEY uq_renewals_one_pending_per_loan (pending_loan_id),
  KEY idx_renewals_requester_status (requested_by, request_status, requested_at),
  CONSTRAINT fk_renewals_loan FOREIGN KEY (loan_id)
    REFERENCES loans(loan_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_renewals_pending_loan FOREIGN KEY (pending_loan_id)
    REFERENCES loans(loan_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_renewals_requester FOREIGN KEY (requested_by)
    REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_renewals_decider FOREIGN KEY (decided_by)
    REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Bitácora de solicitudes de Mensajería; no sustituye al servicio institucional.
CREATE TABLE IF NOT EXISTS notification_events (
  notification_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  idempotency_key VARCHAR(100) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  reservation_id BIGINT UNSIGNED NULL,
  loan_id BIGINT UNSIGNED NULL,
  notification_type ENUM('RESERVATION_ONLINE','RESERVATION_IN_PERSON','LOAN_OVERDUE') NOT NULL,
  channel VARCHAR(40) NOT NULL DEFAULT 'INSTITUTIONAL',
  delivery_status ENUM('PENDING','ACCEPTED','FAILED','DELIVERED') NOT NULL DEFAULT 'PENDING',
  external_message_id VARCHAR(100) NULL,
  payload_summary VARCHAR(500) NULL,
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  delivered_at DATETIME NULL,
  error_code VARCHAR(60) NULL,
  PRIMARY KEY (notification_id),
  UNIQUE KEY uq_notifications_idempotency (idempotency_key),
  KEY idx_notifications_user_date (user_id, requested_at),
  KEY idx_notifications_status (delivery_status, requested_at),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id)
    REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_notifications_reservation FOREIGN KEY (reservation_id)
    REFERENCES reservations(reservation_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_notifications_loan FOREIGN KEY (loan_id)
    REFERENCES loans(loan_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Registro de intercambio y correlación. El contenido de facturas se mantiene
-- en la contraparte; esta tabla conserva metadatos técnicos de intercambio.
-- Bitácora de integraciones externas. Registra fallos/pendientes sin afirmar que la
-- contraparte procesó una operación cuando no hubo confirmación.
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

CREATE TABLE IF NOT EXISTS publisher_exchange_events (
  exchange_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  exchange_code VARCHAR(40) NOT NULL,
  publisher_id BIGINT UNSIGNED NOT NULL,
  exchange_type ENUM('CATALOG','INVOICE') NOT NULL,
  direction ENUM('INBOUND','OUTBOUND') NOT NULL,
  external_reference VARCHAR(120) NULL,
  exchange_status ENUM('RECEIVED','SENT','REJECTED','FAILED','PENDING') NOT NULL,
  occurred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  summary VARCHAR(500) NULL,
  PRIMARY KEY (exchange_id),
  UNIQUE KEY uq_publisher_exchange_code (exchange_code),
  KEY idx_publisher_exchange_date (publisher_id, occurred_at),
  KEY idx_publisher_exchange_type_status (exchange_type, exchange_status),
  CONSTRAINT fk_exchange_publisher FOREIGN KEY (publisher_id)
    REFERENCES publishers(publisher_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_events (
  audit_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_user_id BIGINT UNSIGNED NULL,
  entity_name VARCHAR(80) NOT NULL,
  entity_id VARCHAR(80) NOT NULL,
  action ENUM('CREATE','UPDATE','STATUS_CHANGE','RETURN','NOTIFICATION','EXTERNAL_EXCHANGE','OTHER') NOT NULL,
  occurred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  summary VARCHAR(500) NULL,
  PRIMARY KEY (audit_id),
  KEY idx_audit_entity (entity_name, entity_id, occurred_at),
  KEY idx_audit_actor (actor_user_id, occurred_at),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id)
    REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- La cuenta de aplicación se define aparte, con privilegios mínimos. Véase
-- privileges.sql. Este esquema no crea usuarios ni contraseñas reales.
