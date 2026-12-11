import { query } from '../config/db.js';
import { AppError } from '../utils/errors.js';

export async function searchCatalog({ q = '', page = 1, limit = 20 }) {
  const offset = (page - 1) * limit;
  const term = `%${q}%`;
  const where = q ? `m.status = 'ACTIVE' AND (m.title LIKE ? OR m.material_code LIKE ? OR m.isbn LIKE ? OR m.subject_area LIKE ? OR EXISTS (SELECT 1 FROM material_authors ma JOIN authors a ON a.author_id=ma.author_id WHERE ma.material_id=m.material_id AND a.author_name LIKE ?))` : `m.status = 'ACTIVE'`;
  const params = q ? [term,term,term,term,term] : [];
  const rows = await query(
    `SELECT m.material_id, m.material_code, m.isbn, m.title, m.description, m.edition, m.publication_year,
            m.subject_area, m.material_type, p.publisher_name,
            (SELECT COUNT(*) FROM copies c WHERE c.material_id=m.material_id AND c.copy_status='AVAILABLE') AS available_copies,
            (SELECT COUNT(*) FROM copies c WHERE c.material_id=m.material_id AND c.copy_status <> 'WITHDRAWN') AS total_copies,
            (SELECT GROUP_CONCAT(a.author_name ORDER BY ma.author_order SEPARATOR ', ')
               FROM material_authors ma JOIN authors a ON a.author_id=ma.author_id
              WHERE ma.material_id=m.material_id) AS authors
       FROM bibliographic_materials m LEFT JOIN publishers p ON p.publisher_id=m.publisher_id
      WHERE ${where}
      ORDER BY m.title LIMIT ? OFFSET ?`, [...params, limit, offset]
  );
  const countRows = await query(`SELECT COUNT(*) AS total FROM bibliographic_materials m WHERE ${where}`, params);
  return { items: rows, page, limit, total: Number(countRows[0].total), pages: Math.ceil(Number(countRows[0].total) / limit) };
}

export async function getCatalogMaterial(id) {
  const rows = await query(
    `SELECT m.material_id, m.material_code, m.isbn, m.title, m.description, m.edition, m.publication_year,
            m.subject_area, m.material_type, m.status, p.publisher_name,
            (SELECT COUNT(*) FROM copies c WHERE c.material_id=m.material_id AND c.copy_status='AVAILABLE') AS available_copies,
            (SELECT COUNT(*) FROM copies c WHERE c.material_id=m.material_id AND c.copy_status <> 'WITHDRAWN') AS total_copies,
            (SELECT GROUP_CONCAT(a.author_name ORDER BY ma.author_order SEPARATOR ', ')
               FROM material_authors ma JOIN authors a ON a.author_id=ma.author_id
              WHERE ma.material_id=m.material_id) AS authors
       FROM bibliographic_materials m LEFT JOIN publishers p ON p.publisher_id=m.publisher_id
      WHERE (m.material_id = ? OR m.material_code = ?) AND m.status='ACTIVE' LIMIT 1`,
    [String(id), String(id)]
  );
  if (!rows.length) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'El material bibliográfico solicitado no existe o no está activo.');
  return rows[0];
}
