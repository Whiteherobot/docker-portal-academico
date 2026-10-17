const { crearApp } = require("./app");
const { crearRepositorioPg } = require("./repositorio-pg");

const repo = crearRepositorioPg({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || "portal",
  password: process.env.DB_PASSWORD || "portal123",
  database: process.env.DB_NAME || "portaldb",
});

const servidor = crearApp({ repo, carpeta: process.env.CARPETA_ARCHIVOS || "/datos/archivos" }).listen(3000, () => {
  console.log("API del portal escuchando en el puerto 3000");
});

process.on("SIGTERM", () => servidor.close(() => repo.cerrar().finally(() => process.exit(0))));
