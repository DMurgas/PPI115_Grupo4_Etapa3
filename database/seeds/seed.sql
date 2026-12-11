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
 (2002,'PUB-002','Proveedor Bibliográfico de Prueba','El Salvador','ACTIVE'),
 (2003,'PUB-003','Editorial Académica Centroamericana','El Salvador','ACTIVE')
ON DUPLICATE KEY UPDATE publisher_name=VALUES(publisher_name),country=VALUES(country),status=VALUES(status);

INSERT INTO authors (author_id,author_name,normalized_name) VALUES
 (1301,'Autor Sintético A','autor sintetico a'),(1302,'Autor Sintético B','autor sintetico b'),
 (1303,'Autor Sintético C','autor sintetico c'),(1304,'Autor Sintético D','autor sintetico d'),
 (1305,'Valeria Campos','valeria campos'),(1306,'Tomás Ibarra','tomas ibarra'),
 (1307,'Lucía Méndez','lucia mendez'),(1308,'Andrés Molina','andres molina'),
 (1309,'Sofía Pineda','sofia pineda'),(1310,'Daniel Rivas','daniel rivas'),
 (1311,'Camila Fuentes','camila fuentes'),(1312,'Rafael Portillo','rafael portillo'),
 (1313,'Elena Arévalo','elena arevalo'),(1314,'Mauricio Peña','mauricio pena')
ON DUPLICATE KEY UPDATE author_name=VALUES(author_name);

INSERT INTO bibliographic_materials (material_id,material_code,isbn,title,description,edition,publication_year,subject_area,material_type,publisher_id,status,created_by,modified_by) VALUES
 (3001,'MAT-001','SYN-UES-0001','Sistemas Distribuidos: edición de prueba','Introducción práctica a la arquitectura distribuida, la comunicación entre servicios y los retos de disponibilidad y consistencia.','1.ª',2022,'Ingeniería de Sistemas','LIBRO',2001,'ACTIVE',1005,1005),
 (3002,'MAT-002','SYN-UES-0002','Bases de Datos: edición de prueba','Recorrido por el modelado relacional, SQL, normalización e integridad para diseñar bases de datos mantenibles.','2.ª',2021,'Informática','LIBRO',2001,'ACTIVE',1005,1005),
 (3003,'MAT-003','SYN-UES-0003','Redes de Computadoras: edición de prueba','Presenta los fundamentos de redes, direccionamiento, protocolos y diagnóstico de la comunicación entre equipos.','1.ª',2020,'Redes','LIBRO',2002,'ACTIVE',1005,1005),
 (3004,'MAT-004','SYN-UES-0004','Ingeniería de Software: edición de prueba','Explica requisitos, diseño, pruebas, mantenimiento y colaboración en proyectos de software.','3.ª',2023,'Ingeniería de Sistemas','LIBRO',2002,'ACTIVE',1005,1005),
 (3005,'MAT-005','SYN-UES-0005','Arquitectura de Sistemas: edición de prueba','Explora estilos y decisiones de arquitectura, y cómo evaluarlos según las necesidades de un sistema.','1.ª',2024,'Arquitectura','LIBRO',2001,'ACTIVE',1005,1005)
ON DUPLICATE KEY UPDATE title=VALUES(title),description=VALUES(description),edition=VALUES(edition),publication_year=VALUES(publication_year),subject_area=VALUES(subject_area),material_type=VALUES(material_type),publisher_id=VALUES(publisher_id),modified_by=VALUES(modified_by);

INSERT INTO bibliographic_materials (material_code,isbn,title,description,edition,publication_year,subject_area,material_type,publisher_id,status,created_by,modified_by) VALUES
 ('MAT-006','SYN-UES-0006','Diseño de algoritmos','Introduce estrategias para resolver problemas mediante algoritmos, estructuras de datos y análisis de eficiencia.','1.ª',2023,'Programación','LIBRO',2003,'ACTIVE',1005,1005),
 ('MAT-007','SYN-UES-0007','Estadística aplicada a la investigación','Guía para organizar datos, interpretar medidas estadísticas y comunicar resultados de investigaciones.','2.ª',2022,'Matemática y estadística','LIBRO',2003,'ACTIVE',1005,1005),
 ('MAT-008','SYN-UES-0008','Historia de Centroamérica','Síntesis de procesos sociales, políticos y culturales que han marcado la historia centroamericana.','1.ª',2021,'Historia','LIBRO',2003,'ACTIVE',1005,1005),
 ('MAT-009','SYN-UES-0009','Ecología de los ecosistemas tropicales','Describe relaciones ecológicas, biodiversidad y conservación en bosques y otros ecosistemas tropicales.','1.ª',2024,'Ciencias naturales','LIBRO',2003,'ACTIVE',1005,1005),
 ('MAT-010','SYN-UES-0010','Economía para la vida cotidiana','Explica conceptos de mercados, precios, ahorro y decisiones económicas con ejemplos accesibles.','1.ª',2020,'Economía','LIBRO',2003,'ACTIVE',1005,1005),
 ('MAT-011','SYN-UES-0011','Ética y ciudadanía digital','Aborda privacidad, convivencia, derechos y responsabilidad en el uso de tecnologías digitales.','1.ª',2025,'Humanidades y tecnología','LIBRO',2003,'ACTIVE',1005,1005),
 ('MAT-012','SYN-UES-0012','Literatura salvadoreña: voces contemporáneas','Selección de relatos y poemas de muestra para explorar temas, estilos y voces de la literatura salvadoreña actual.','1.ª',2023,'Literatura','LIBRO',2003,'ACTIVE',1005,1005),
 ('MAT-013','SYN-UES-0013','Física: energía, materia y movimiento','Presenta principios de mecánica, energía y materia con situaciones de la vida diaria.','2.ª',2021,'Física','LIBRO',2003,'ACTIVE',1005,1005),
 ('MAT-014','SYN-UES-0014','Gestión de proyectos de software','Revisa planificación, seguimiento de riesgos y coordinación de equipos durante el desarrollo de software.','1.ª',2024,'Gestión de proyectos','LIBRO',2003,'ACTIVE',1005,1005),
 ('MAT-015','SYN-UES-0015','Métodos de investigación académica','Orienta la formulación de preguntas, selección de métodos y redacción clara de trabajos académicos.','1.ª',2022,'Metodología de investigación','LIBRO',2003,'ACTIVE',1005,1005)
ON DUPLICATE KEY UPDATE title=VALUES(title),description=VALUES(description),edition=VALUES(edition),publication_year=VALUES(publication_year),subject_area=VALUES(subject_area),material_type=VALUES(material_type),publisher_id=VALUES(publisher_id),modified_by=VALUES(modified_by);

INSERT IGNORE INTO material_authors (material_id,author_id,author_order) VALUES
 (3001,1301,1),(3001,1302,2),(3002,1302,1),(3003,1303,1),(3004,1304,1),(3005,1301,1);

INSERT IGNORE INTO material_authors (material_id,author_id,author_order)
SELECT m.material_id,a.author_id,1 FROM bibliographic_materials m JOIN authors a ON a.normalized_name='valeria campos' WHERE m.material_code='MAT-006'
UNION ALL SELECT m.material_id,a.author_id,1 FROM bibliographic_materials m JOIN authors a ON a.normalized_name='tomas ibarra' WHERE m.material_code='MAT-007'
UNION ALL SELECT m.material_id,a.author_id,1 FROM bibliographic_materials m JOIN authors a ON a.normalized_name='lucia mendez' WHERE m.material_code='MAT-008'
UNION ALL SELECT m.material_id,a.author_id,1 FROM bibliographic_materials m JOIN authors a ON a.normalized_name='andres molina' WHERE m.material_code='MAT-009'
UNION ALL SELECT m.material_id,a.author_id,1 FROM bibliographic_materials m JOIN authors a ON a.normalized_name='sofia pineda' WHERE m.material_code='MAT-010'
UNION ALL SELECT m.material_id,a.author_id,1 FROM bibliographic_materials m JOIN authors a ON a.normalized_name='daniel rivas' WHERE m.material_code='MAT-011'
UNION ALL SELECT m.material_id,a.author_id,1 FROM bibliographic_materials m JOIN authors a ON a.normalized_name='camila fuentes' WHERE m.material_code='MAT-012'
UNION ALL SELECT m.material_id,a.author_id,1 FROM bibliographic_materials m JOIN authors a ON a.normalized_name='rafael portillo' WHERE m.material_code='MAT-013'
UNION ALL SELECT m.material_id,a.author_id,1 FROM bibliographic_materials m JOIN authors a ON a.normalized_name='elena arevalo' WHERE m.material_code='MAT-014'
UNION ALL SELECT m.material_id,a.author_id,1 FROM bibliographic_materials m JOIN authors a ON a.normalized_name='mauricio pena' WHERE m.material_code='MAT-015';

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

INSERT IGNORE INTO copies (copy_code,material_id,barcode,location_code,acquisition_date,copy_status)
SELECT 'COP-011',material_id,'BAR-011','ESTANTE-A1','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-001'
UNION ALL SELECT 'COP-012',material_id,'BAR-012','ESTANTE-A1','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-001'
UNION ALL SELECT 'COP-013',material_id,'BAR-013','ESTANTE-A2','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-002'
UNION ALL SELECT 'COP-014',material_id,'BAR-014','ESTANTE-A2','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-002'
UNION ALL SELECT 'COP-015',material_id,'BAR-015','ESTANTE-B1','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-003'
UNION ALL SELECT 'COP-016',material_id,'BAR-016','ESTANTE-B1','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-003'
UNION ALL SELECT 'COP-017',material_id,'BAR-017','ESTANTE-B2','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-004'
UNION ALL SELECT 'COP-018',material_id,'BAR-018','ESTANTE-B2','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-004'
UNION ALL SELECT 'COP-019',material_id,'BAR-019','ESTANTE-C1','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-005'
UNION ALL SELECT 'COP-020',material_id,'BAR-020','ESTANTE-C1','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-005'
UNION ALL SELECT 'COP-021',material_id,'BAR-021','ESTANTE-A3','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-006'
UNION ALL SELECT 'COP-022',material_id,'BAR-022','ESTANTE-A3','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-006'
UNION ALL SELECT 'COP-023',material_id,'BAR-023','ESTANTE-A4','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-007'
UNION ALL SELECT 'COP-024',material_id,'BAR-024','ESTANTE-A4','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-007'
UNION ALL SELECT 'COP-025',material_id,'BAR-025','ESTANTE-B3','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-008'
UNION ALL SELECT 'COP-026',material_id,'BAR-026','ESTANTE-B3','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-008'
UNION ALL SELECT 'COP-027',material_id,'BAR-027','ESTANTE-B4','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-009'
UNION ALL SELECT 'COP-028',material_id,'BAR-028','ESTANTE-B4','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-009'
UNION ALL SELECT 'COP-029',material_id,'BAR-029','ESTANTE-C2','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-010'
UNION ALL SELECT 'COP-030',material_id,'BAR-030','ESTANTE-C2','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-010'
UNION ALL SELECT 'COP-031',material_id,'BAR-031','ESTANTE-C3','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-011'
UNION ALL SELECT 'COP-032',material_id,'BAR-032','ESTANTE-C3','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-011'
UNION ALL SELECT 'COP-033',material_id,'BAR-033','ESTANTE-D1','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-012'
UNION ALL SELECT 'COP-034',material_id,'BAR-034','ESTANTE-D1','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-012'
UNION ALL SELECT 'COP-035',material_id,'BAR-035','ESTANTE-D2','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-013'
UNION ALL SELECT 'COP-036',material_id,'BAR-036','ESTANTE-D2','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-013'
UNION ALL SELECT 'COP-037',material_id,'BAR-037','ESTANTE-D3','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-014'
UNION ALL SELECT 'COP-038',material_id,'BAR-038','ESTANTE-D3','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-014'
UNION ALL SELECT 'COP-039',material_id,'BAR-039','ESTANTE-D4','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-015'
UNION ALL SELECT 'COP-040',material_id,'BAR-040','ESTANTE-D4','2025-06-10','AVAILABLE' FROM bibliographic_materials WHERE material_code='MAT-015';

-- Multa sintética a nombre de EST-002 para validar INT-08 en laboratorio.
INSERT INTO library_fines (fine_id,colecturia_fine_id,institutional_id,user_id,loan_id,amount,days_late,fine_status,source_system,received_at)
VALUES (8001,'COL-SYN-0001','EST-002',1002,NULL,12.50,2,'PENDING','COLECTURIA','2026-11-30 08:00:00')
ON DUPLICATE KEY UPDATE institutional_id=VALUES(institutional_id),user_id=VALUES(user_id),amount=VALUES(amount),days_late=VALUES(days_late),fine_status=VALUES(fine_status);
