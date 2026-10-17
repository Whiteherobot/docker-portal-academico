const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { crearApp } = require("../src/app");

function repoEnMemoria() {
  const categorias = [{ id: 1, nombre: "Apuntes" }, { id: 2, nombre: "Exámenes resueltos" }];
  let recursos = [];
  const registro = [];
  let siguiente = 1;
  const conCategoria = (r) => ({ ...r, categoria: categorias.find((c) => c.id === r.categoria_id).nombre });
  return {
    async disponible() {},
    async categorias() { return categorias; },
    async listar({ categoria, texto }) {
      return recursos
        .filter((r) => (!categoria || r.categoria_id === categoria) && r.titulo.toLowerCase().includes(texto.toLowerCase()))
        .reverse().map(conCategoria);
    },
    async buscar(id) { const r = recursos.find((x) => x.id === id); return r ? conCategoria(r) : null; },
    async crear(d) { const r = { id: siguiente++, ...d, creado: new Date().toISOString() }; recursos.push(r); return conCategoria(r); },
    async eliminar(id) { const r = recursos.find((x) => x.id === id); recursos = recursos.filter((x) => x.id !== id); return r ?? null; },
    async registrar(accion, recurso_id, replica) { registro.unshift({ accion, recurso_id, replica }); },
    async registro() { return registro; },
  };
}

let servidor, base, carpeta;

beforeEach(async () => {
  carpeta = fs.mkdtempSync(path.join(os.tmpdir(), "portal-"));
  servidor = crearApp({ repo: repoEnMemoria(), carpeta, replica: "api-prueba" }).listen(0);
  await new Promise((r) => servidor.once("listening", r));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
afterEach(async () => {
  await new Promise((r) => servidor.close(r));
  fs.rmSync(carpeta, { recursive: true, force: true });
});

function subir(campos, archivo = { contenido: "%PDF-1.4 apuntes", nombre: "redes.pdf", tipo: "application/pdf" }) {
  const form = new FormData();
  for (const [k, v] of Object.entries(campos)) form.append(k, v);
  if (archivo) form.append("archivo", new Blob([archivo.contenido], { type: archivo.tipo }), archivo.nombre);
  return fetch(`${base}/recursos`, { method: "POST", body: form });
}

const valido = { titulo: "Apuntes de Redes I", subido_por: "Jordy Romero", categoria_id: "1" };

test("sube un archivo, lo lista y lo descarga con su nombre original", async () => {
  const res = await subir(valido);
  assert.equal(res.status, 201);
  const creado = await res.json();
  assert.equal(creado.categoria, "Apuntes");
  assert.equal(creado.tamano, 16);
  assert.equal(fs.readdirSync(carpeta).length, 1);

  const lista = await (await fetch(`${base}/recursos?q=redes`)).json();
  assert.deepEqual(lista.map((r) => r.titulo), ["Apuntes de Redes I"]);

  const descarga = await fetch(`${base}/recursos/${creado.id}/archivo`);
  assert.equal(await descarga.text(), "%PDF-1.4 apuntes");
  assert.match(descarga.headers.get("content-disposition"), /redes\.pdf/);
});

test("valida los campos y no deja el archivo suelto si algo falla", async () => {
  const res = await subir({ titulo: "x", subido_por: "", categoria_id: "9" });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys((await res.json()).errors).sort(), ["categoria_id", "subido_por", "titulo"]);
  assert.equal(fs.readdirSync(carpeta).length, 0);
});

test("rechaza tipos de archivo no permitidos y archivos de más de 10 MB", async () => {
  const exe = await subir(valido, { contenido: "MZ", nombre: "virus.exe", tipo: "application/x-msdownload" });
  assert.equal(exe.status, 400);
  assert.ok((await exe.json()).errors.archivo);

  const grande = await subir(valido, { contenido: Buffer.alloc(10 * 1024 * 1024 + 1), nombre: "grande.pdf", tipo: "application/pdf" });
  assert.equal(grande.status, 400);
  assert.equal((await grande.json()).errors.archivo, "El archivo supera los 10 MB.");
});

test("borra el recurso y su archivo, y anota todo en el registro con la réplica", async () => {
  const { id } = await (await subir(valido)).json();
  await fetch(`${base}/recursos/${id}/archivo`);
  const borrado = await fetch(`${base}/recursos/${id}`, { method: "DELETE" });
  assert.equal(borrado.status, 204);
  assert.equal(fs.readdirSync(carpeta).length, 0);
  assert.equal((await fetch(`${base}/recursos/${id}/archivo`)).status, 404);

  const registro = await (await fetch(`${base}/registro`)).json();
  assert.deepEqual(registro.map((r) => r.accion), ["borrado", "descarga", "subida"]);
  assert.ok(registro.every((r) => r.replica === "api-prueba"));
});

test("cada respuesta dice qué réplica la atendió", async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.headers.get("x-replica"), "api-prueba");
  assert.equal((await fetch(`${base}/categorias`)).status, 200);
  assert.equal((await fetch(`${base}/nada`)).status, 404);
});
