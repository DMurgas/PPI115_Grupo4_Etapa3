-- Datos sintéticos reproducibles para laboratorio. No son usuarios reales.
INSERT INTO roles (role_id, role_code, role_name) VALUES
 (1,'ESTUDIANTE','Estudiante'),(2,'DOCENTE','Docente'),(3,'BIBLIOTECARIO','Bibliotecario'),
 (4,'DIRECTOR_BIBLIOTECA','Director de Biblioteca'),(5,'EMPLEADO','Empleado')
ON DUPLICATE KEY UPDATE role_name=VALUES(role_name);

INSERT INTO users (user_id,institutional_id,identity_subject,full_name,email,user_type,status,card_code) VALUES
 (1001,'EST-001','sub-test-est-001','Estudiante Sintético 001','est001@example.invalid','ESTUDIANTE','ACTIVE','CAR-001'),
 (1002,'EST-002','sub-test-est-002','Estudiante Sintético 002','est002@example.invalid','ESTUDIANTE','ACTIVE','CAR-007'),
 (1003,'DOC-001','sub-test-doc-001','Docente Sintético 001','doc001@example.invalid','DOCENTE','ACTIVE','CAR-008'),
 (1004,'BIB-001','sub-test-bib-001','Bibliotecario Sintético 001','bib001@example.invalid','BIBLIOTECARIO','ACTIVE',NULL),
 (1005,'DIR-001','sub-test-dir-001','Director Sintético 001','dir001@example.invalid','DIRECTOR','ACTIVE',NULL),
 (1006,'EMP-001','sub-test-emp-001','Empleado Sintético 001','emp001@example.invalid','EMPLEADO','ACTIVE',NULL),
 -- Usuario sintético de laboratorio; CAR-VR24001 solo aplica en CARD_API_MODE=stub.
 (1007,'VR24001','sub-test-vr24001','Estudiante de prueba VR24001','vr24001@ues.edu.sv','ESTUDIANTE','ACTIVE','CAR-VR24001')
ON DUPLICATE KEY UPDATE identity_subject=VALUES(identity_subject),full_name=VALUES(full_name),email=VALUES(email),user_type=VALUES(user_type),status=VALUES(status),card_code=VALUES(card_code);

INSERT IGNORE INTO user_roles (user_id,role_id) VALUES (1001,1),(1002,1),(1003,2),(1004,3),(1005,4),(1006,5),(1007,1);

INSERT INTO publishers (publisher_id,publisher_code,publisher_name,country,status) VALUES
 (2001,'PUB-001','Editorial Sintética Central','El Salvador','ACTIVE'),
 (2002,'PUB-002','Proveedor Bibliográfico de Prueba','El Salvador','ACTIVE')
ON DUPLICATE KEY UPDATE publisher_name=VALUES(publisher_name),country=VALUES(country),status=VALUES(status);

INSERT INTO authors (author_id,author_name,normalized_name) VALUES
 (1301,'Autor Sintético A','autor sintetico a'),(1302,'Autor Sintético B','autor sintetico b'),
 (1303,'Autor Sintético C','autor sintetico c'),(1304,'Autor Sintético D','autor sintetico d')
ON DUPLICATE KEY UPDATE author_name=VALUES(author_name);

INSERT INTO bibliographic_materials (material_id,material_code,isbn,title,edition,publication_year,subject_area,material_type,publisher_id,status,created_by,modified_by) VALUES
 (3001,'MAT-001','SYN-UES-0001','Sistemas Distribuidos: edición de prueba','1.ª',2022,'Ingeniería de Sistemas','LIBRO',2001,'ACTIVE',1005,1005),
 (3002,'MAT-002','SYN-UES-0002','Bases de Datos: edición de prueba','2.ª',2021,'Informática','LIBRO',2001,'ACTIVE',1005,1005),
 (3003,'MAT-003','SYN-UES-0003','Redes de Computadoras: edición de prueba','1.ª',2020,'Redes','LIBRO',2002,'ACTIVE',1005,1005),
 (3004,'MAT-004','SYN-UES-0004','Ingeniería de Software: edición de prueba','3.ª',2023,'Ingeniería de Sistemas','LIBRO',2002,'ACTIVE',1005,1005),
 (3005,'MAT-005','SYN-UES-0005','Arquitectura de Sistemas: edición de prueba','1.ª',2024,'Arquitectura','LIBRO',2001,'ACTIVE',1005,1005)
ON DUPLICATE KEY UPDATE title=VALUES(title),edition=VALUES(edition),publication_year=VALUES(publication_year),subject_area=VALUES(subject_area),material_type=VALUES(material_type),publisher_id=VALUES(publisher_id),status=VALUES(status),modified_by=VALUES(modified_by);

INSERT IGNORE INTO material_authors (material_id,author_id,author_order) VALUES
 (3001,1301,1),(3001,1302,2),(3002,1302,1),(3003,1303,1),(3004,1304,1),(3005,1301,1);

INSERT INTO copies (copy_id,copy_code,material_id,barcode,location_code,acquisition_date,copy_status) VALUES
 (4001,'COP-001',3001,'BAR-001','ESTANTE-A1','2025-01-10','AVAILABLE'),
 (4002,'COP-002',3001,'BAR-002','ESTANTE-A1','2025-01-10','AVAILABLE'),
 (4003,'COP-003',3002,'BAR-003','ESTANTE-A2','2025-02-10','AVAILABLE'),
 (4004,'COP-004',3002,'BAR-004','ESTANTE-A2','2025-02-10','AVAILABLE'),
 (4005,'COP-005',3003,'BAR-005','ESTANTE-B1','2025-03-10','AVAILABLE'),
 (4006,'COP-006',3003,'BAR-006','ESTANTE-B1','2025-03-10','AVAILABLE'),
 (4007,'COP-007',3004,'BAR-007','ESTANTE-B2','2025-04-10','AVAILABLE'),
 (4008,'COP-008',3004,'BAR-008','ESTANTE-B2','2025-04-10','AVAILABLE'),
 (4009,'COP-009',3005,'BAR-009','ESTANTE-C1','2025-05-10','AVAILABLE'),
 (4010,'COP-010',3005,'BAR-010','ESTANTE-C1','2025-05-10','AVAILABLE')
ON DUPLICATE KEY UPDATE material_id=VALUES(material_id),location_code=VALUES(location_code),copy_status=VALUES(copy_status);

-- Multa sintética a nombre de EST-002 para validar INT-08 en laboratorio.
INSERT INTO library_fines (fine_id,colecturia_fine_id,institutional_id,user_id,loan_id,amount,days_late,fine_status,source_system,received_at)
VALUES (8001,'COL-SYN-0001','EST-002',1002,NULL,12.50,2,'PENDING','COLECTURIA','2026-11-30 08:00:00')
ON DUPLICATE KEY UPDATE institutional_id=VALUES(institutional_id),user_id=VALUES(user_id),amount=VALUES(amount),days_late=VALUES(days_late),fine_status=VALUES(fine_status);
