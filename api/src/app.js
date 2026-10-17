const crypto = require("crypto");
const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const express = require("express");
const multer = require("multer");

const MAX_BYTES = 10 * 1024 * 1024;
const TIPOS = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
  "application/zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

/**
 * API del portal. `repo` guarda los datos (Postgres o memoria) y `carpeta` es el
 * volumen donde quedan los archivos, compartido entre todas las réplicas.
 */
function crearApp({ repo, carpeta, replica = os.hostname() }) {
  const app = express();
  app.use(express.json());

  // Cada respuesta dice qué réplica la atendió, para ver el balanceo.
  app.use((req, res, next) => {
    res.set("X-Replica", replica);
    next();
  });

  const subida = multer({
    storage: multer.diskStorage({
      destination: carpeta,
      filename: (req, file, cb) => cb(null, crypto.randomUUID()),
    }),
    limits: { fileSize: MAX_BYTES, files: 1 },
    fileFilter: (req, file, cb) => cb(null, TIPOS.has(file.mimetype)),
  });

  const ruta = (fn) => (req, res, next) => fn(req, res).catch(next);
  const leerId = (req) => {
    const id = Number(req.params.id);
    return Number.isInteger(id) && id > 0 ? id : null;
  };

  app.get("/health", ruta(async (req, res) => {
    await repo.disponible();
    res.json({ status: "ok", replica });
  }));

  app.get("/categorias", ruta(async (req, res) => res.json(await repo.categorias())));

  app.get("/recursos", ruta(async (req, res) => {
    const categoria = req.query.categoria ? Number(req.query.categoria) : null;
    res.json(await repo.listar({ categoria, texto: String(req.query.q ?? "").trim() }));
  }));

  app.post("/recursos", subida.single("archivo"), ruta(async (req, res) => {
    const errores = {};
    const titulo = String(req.body.titulo ?? "").trim();
    const subidoPor = String(req.body.subido_por ?? "").trim();
    const categoriaId = Number(req.body.categoria_id);
    if (titulo.length < 3 || titulo.length > 120) errores.titulo = "El título debe tener entre 3 y 120 caracteres.";
    if (subidoPor.length < 3 || subidoPor.length > 80) errores.subido_por = "Indique quién lo sube.";
    if (!(await repo.categorias()).some((c) => c.id === categoriaId)) errores.categoria_id = "Elija una categoría.";
    if (!req.file) errores.archivo = "Adjunte un PDF, imagen, texto, ZIP, Word o PowerPoint de hasta 10 MB.";

    if (Object.keys(errores).length) {
      if (req.file) await fs.rm(req.file.path, { force: true });
      return res.status(400).json({ errors: errores });
    }
    const recurso = await repo.crear({
      titulo,
      categoria_id: categoriaId,
      subido_por: subidoPor,
      archivo: req.file.filename,
      nombre_original: req.file.originalname,
      tipo: req.file.mimetype,
      tamano: req.file.size,
    });
    await repo.registrar("subida", recurso.id, replica);
    res.status(201).location(`/recursos/${recurso.id}`).json(recurso);
  }));

  app.get("/recursos/:id/archivo", ruta(async (req, res) => {
    const id = leerId(req);
    const recurso = id && (await repo.buscar(id));
    if (!recurso) return res.status(404).json({ error: "No existe el recurso." });
    await repo.registrar("descarga", id, replica);
    res.type(recurso.tipo);
    res.download(path.join(carpeta, recurso.archivo), recurso.nombre_original);
  }));

  app.delete("/recursos/:id", ruta(async (req, res) => {
    const id = leerId(req);
    const recurso = id && (await repo.eliminar(id));
    if (!recurso) return res.status(404).json({ error: "No existe el recurso." });
    await fs.rm(path.join(carpeta, recurso.archivo), { force: true });
    await repo.registrar("borrado", id, replica);
    res.status(204).end();
  }));

  app.get("/registro", ruta(async (req, res) => res.json(await repo.registro(50))));

  app.use((req, res) => res.status(404).json({ error: "Ruta no encontrada." }));
  app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
      const mensaje = err.code === "LIMIT_FILE_SIZE" ? "El archivo supera los 10 MB." : err.message;
      return res.status(400).json({ errors: { archivo: mensaje } });
    }
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  });

  return app;
}

module.exports = { crearApp };
