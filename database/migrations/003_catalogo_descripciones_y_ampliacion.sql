-- Ampliación aditiva del catálogo de demostración. Se puede ejecutar más de una vez.
-- No cambia el estado de ejemplares que ya existan ni borra información bibliotecaria.
ALTER TABLE bibliographic_materials
  ADD COLUMN IF NOT EXISTS description TEXT NULL AFTER title;

UPDATE bibliographic_materials SET description='Introducción práctica a la arquitectura distribuida, la comunicación entre servicios y los retos de disponibilidad y consistencia.' WHERE material_code='MAT-001';
UPDATE bibliographic_materials SET description='Recorrido por el modelado relacional, SQL, normalización e integridad para diseñar bases de datos mantenibles.' WHERE material_code='MAT-002';
UPDATE bibliographic_materials SET description='Presenta los fundamentos de redes, direccionamiento, protocolos y diagnóstico de la comunicación entre equipos.' WHERE material_code='MAT-003';
UPDATE bibliographic_materials SET description='Explica requisitos, diseño, pruebas, mantenimiento y colaboración en proyectos de software.' WHERE material_code='MAT-004';
UPDATE bibliographic_materials SET description='Explora estilos y decisiones de arquitectura, y cómo evaluarlos según las necesidades de un sistema.' WHERE material_code='MAT-005';

INSERT INTO publishers (publisher_code,publisher_name,country,status)
VALUES ('PUB-003','Editorial Académica Centroamericana','El Salvador','ACTIVE')
ON DUPLICATE KEY UPDATE publisher_name=VALUES(publisher_name),country=VALUES(country),status=VALUES(status);

INSERT INTO authors (author_name,normalized_name) VALUES
 ('Valeria Campos','valeria campos'),('Tomás Ibarra','tomas ibarra'),
 ('Lucía Méndez','lucia mendez'),('Andrés Molina','andres molina'),
 ('Sofía Pineda','sofia pineda'),('Daniel Rivas','daniel rivas'),
 ('Camila Fuentes','camila fuentes'),('Rafael Portillo','rafael portillo'),
 ('Elena Arévalo','elena arevalo'),('Mauricio Peña','mauricio pena')
ON DUPLICATE KEY UPDATE author_name=VALUES(author_name);

INSERT INTO bibliographic_materials (material_code,isbn,title,description,edition,publication_year,subject_area,material_type,publisher_id,status)
SELECT d.material_code,d.isbn,d.title,d.description,d.edition,d.publication_year,d.subject_area,'LIBRO',p.publisher_id,'ACTIVE'
FROM (
  SELECT 'MAT-006' material_code,'SYN-UES-0006' isbn,'Diseño de algoritmos' title,'Introduce estrategias para resolver problemas mediante algoritmos, estructuras de datos y análisis de eficiencia.' description,'1.ª' edition,2023 publication_year,'Programación' subject_area,'PUB-003' publisher_code UNION ALL
  SELECT 'MAT-007','SYN-UES-0007','Estadística aplicada a la investigación','Guía para organizar datos, interpretar medidas estadísticas y comunicar resultados de investigaciones.','2.ª',2022,'Matemática y estadística','PUB-003' UNION ALL
  SELECT 'MAT-008','SYN-UES-0008','Historia de Centroamérica','Síntesis de procesos sociales, políticos y culturales que han marcado la historia centroamericana.','1.ª',2021,'Historia','PUB-003' UNION ALL
  SELECT 'MAT-009','SYN-UES-0009','Ecología de los ecosistemas tropicales','Describe relaciones ecológicas, biodiversidad y conservación en bosques y otros ecosistemas tropicales.','1.ª',2024,'Ciencias naturales','PUB-003' UNION ALL
  SELECT 'MAT-010','SYN-UES-0010','Economía para la vida cotidiana','Explica conceptos de mercados, precios, ahorro y decisiones económicas con ejemplos accesibles.','1.ª',2020,'Economía','PUB-003' UNION ALL
  SELECT 'MAT-011','SYN-UES-0011','Ética y ciudadanía digital','Aborda privacidad, convivencia, derechos y responsabilidad en el uso de tecnologías digitales.','1.ª',2025,'Humanidades y tecnología','PUB-003' UNION ALL
  SELECT 'MAT-012','SYN-UES-0012','Literatura salvadoreña: voces contemporáneas','Selección de relatos y poemas de muestra para explorar temas, estilos y voces de la literatura salvadoreña actual.','1.ª',2023,'Literatura','PUB-003' UNION ALL
  SELECT 'MAT-013','SYN-UES-0013','Física: energía, materia y movimiento','Presenta principios de mecánica, energía y materia con situaciones de la vida diaria.','2.ª',2021,'Física','PUB-003' UNION ALL
  SELECT 'MAT-014','SYN-UES-0014','Gestión de proyectos de software','Revisa planificación, seguimiento de riesgos y coordinación de equipos durante el desarrollo de software.','1.ª',2024,'Gestión de proyectos','PUB-003' UNION ALL
  SELECT 'MAT-015','SYN-UES-0015','Métodos de investigación académica','Orienta la formulación de preguntas, selección de métodos y redacción clara de trabajos académicos.','1.ª',2022,'Metodología de investigación','PUB-003'
) d JOIN publishers p ON p.publisher_code=d.publisher_code
ON DUPLICATE KEY UPDATE title=VALUES(title),description=VALUES(description),edition=VALUES(edition),publication_year=VALUES(publication_year),subject_area=VALUES(subject_area),publisher_id=VALUES(publisher_id);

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

INSERT IGNORE INTO copies (copy_code,material_id,barcode,location_code,acquisition_date,copy_status)
SELECT d.copy_code,m.material_id,d.barcode,d.location_code,'2025-06-10','AVAILABLE'
FROM (
  SELECT 'COP-011' copy_code,'MAT-001' material_code,'BAR-011' barcode,'ESTANTE-A1' location_code UNION ALL
  SELECT 'COP-012','MAT-001','BAR-012','ESTANTE-A1' UNION ALL
  SELECT 'COP-013','MAT-002','BAR-013','ESTANTE-A2' UNION ALL
  SELECT 'COP-014','MAT-002','BAR-014','ESTANTE-A2' UNION ALL
  SELECT 'COP-015','MAT-003','BAR-015','ESTANTE-B1' UNION ALL
  SELECT 'COP-016','MAT-003','BAR-016','ESTANTE-B1' UNION ALL
  SELECT 'COP-017','MAT-004','BAR-017','ESTANTE-B2' UNION ALL
  SELECT 'COP-018','MAT-004','BAR-018','ESTANTE-B2' UNION ALL
  SELECT 'COP-019','MAT-005','BAR-019','ESTANTE-C1' UNION ALL
  SELECT 'COP-020','MAT-005','BAR-020','ESTANTE-C1' UNION ALL
  SELECT 'COP-021','MAT-006','BAR-021','ESTANTE-A3' UNION ALL
  SELECT 'COP-022','MAT-006','BAR-022','ESTANTE-A3' UNION ALL
  SELECT 'COP-023','MAT-007','BAR-023','ESTANTE-A4' UNION ALL
  SELECT 'COP-024','MAT-007','BAR-024','ESTANTE-A4' UNION ALL
  SELECT 'COP-025','MAT-008','BAR-025','ESTANTE-B3' UNION ALL
  SELECT 'COP-026','MAT-008','BAR-026','ESTANTE-B3' UNION ALL
  SELECT 'COP-027','MAT-009','BAR-027','ESTANTE-B4' UNION ALL
  SELECT 'COP-028','MAT-009','BAR-028','ESTANTE-B4' UNION ALL
  SELECT 'COP-029','MAT-010','BAR-029','ESTANTE-C2' UNION ALL
  SELECT 'COP-030','MAT-010','BAR-030','ESTANTE-C2' UNION ALL
  SELECT 'COP-031','MAT-011','BAR-031','ESTANTE-C3' UNION ALL
  SELECT 'COP-032','MAT-011','BAR-032','ESTANTE-C3' UNION ALL
  SELECT 'COP-033','MAT-012','BAR-033','ESTANTE-D1' UNION ALL
  SELECT 'COP-034','MAT-012','BAR-034','ESTANTE-D1' UNION ALL
  SELECT 'COP-035','MAT-013','BAR-035','ESTANTE-D2' UNION ALL
  SELECT 'COP-036','MAT-013','BAR-036','ESTANTE-D2' UNION ALL
  SELECT 'COP-037','MAT-014','BAR-037','ESTANTE-D3' UNION ALL
  SELECT 'COP-038','MAT-014','BAR-038','ESTANTE-D3' UNION ALL
  SELECT 'COP-039','MAT-015','BAR-039','ESTANTE-D4' UNION ALL
  SELECT 'COP-040','MAT-015','BAR-040','ESTANTE-D4'
) d JOIN bibliographic_materials m ON m.material_code=d.material_code;
