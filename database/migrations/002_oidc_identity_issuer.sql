-- Vincula identidades OIDC usando el par exacto (issuer, sub).
-- Aplicar una sola vez a una base existente antes de habilitar AUTH_MODE=oidc.
ALTER TABLE users
  DROP INDEX uq_users_identity_subject,
  ADD COLUMN identity_issuer VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER identity_subject,
  MODIFY COLUMN identity_subject VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
  ADD UNIQUE KEY uq_users_identity_issuer_subject (identity_issuer, identity_subject);
