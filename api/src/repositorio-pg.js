const { Pool } = require("pg");

const COLUMNAS = `r.id, r.titulo, r.categoria_id, c.nombre AS categoria, r.subido_por, r.archivo,
  r.nombre_original, r.tipo, r.tamano, r.creado`;

function crearRepositorioPg(config) {
  const pool = new Pool(config);
  const primero = (r) => r.rows[0] ?? null;

  return {
    disponible: () => pool.query("SELECT 1"),
    async categorias() {
      return (await pool.query("SELECT id, nombre FROM categorias ORDER BY id")).rows;
    },
    async listar({ categoria, texto }) {
      const r = await pool.query(
        `SELECT ${COLUMNAS} FROM recursos r JOIN categorias c ON c.id = r.categoria_id
         WHERE ($1::int IS NULL OR r.categoria_id = $1) AND ($2 = '' OR r.titulo ILIKE '%' || $2 || '%')
         ORDER BY r.creado DESC, r.id DESC`,
        [categoria, texto],
      );
      return r.rows;
    },
    async buscar(id) {
      return primero(await pool.query(`SELECT ${COLUMNAS} FROM recursos r JOIN categorias c ON c.id = r.categoria_id WHERE r.id = $1`, [id]));
    },
    async crear(d) {
      const { id } = primero(
        await pool.query(
          `INSERT INTO recursos (titulo, categoria_id, subido_por, archivo, nombre_original, tipo, tamano)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
          [d.titulo, d.categoria_id, d.subido_por, d.archivo, d.nombre_original, d.tipo, d.tamano],
        ),
      );
      return this.buscar(id);
    },
    async eliminar(id) {
      return primero(await pool.query("DELETE FROM recursos WHERE id = $1 RETURNING id, archivo", [id]));
    },
    async registrar(accion, recursoId, replica) {
      await pool.query("INSERT INTO registro (accion, recurso_id, replica) VALUES ($1, $2, $3)", [accion, recursoId, replica]);
    },
    async registro(limite) {
      return (await pool.query("SELECT accion, recurso_id, replica, creado FROM registro ORDER BY id DESC LIMIT $1", [limite])).rows;
    },
    cerrar: () => pool.end(),
  };
}

module.exports = { crearRepositorioPg };
