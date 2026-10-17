const $ = (id) => document.getElementById(id);
const atendidas = new Map(); // réplica -> cantidad de respuestas

async function api(ruta, opciones) {
  const res = await fetch(`/api${ruta}`, opciones);
  const replica = res.headers.get("X-Replica");
  if (replica) {
    atendidas.set(replica, (atendidas.get(replica) ?? 0) + 1);
    dibujarReplicas();
  }
  return res;
}

function dibujarReplicas() {
  $("replicas").replaceChildren(
    ...[...atendidas].sort().map(([replica, n]) => {
      const li = document.createElement("li");
      li.textContent = `${replica}: ${n} ${n === 1 ? "respuesta" : "respuestas"}`;
      return li;
    }),
  );
}

function tamano(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function cargarCategorias() {
  const categorias = await (await api("/categorias")).json();
  for (const select of [$("categoria-form"), $("categoria-filtro")]) {
    for (const c of categorias) select.append(new Option(c.nombre, c.id));
  }
}

async function cargarRecursos() {
  const params = new URLSearchParams({ q: $("buscar").value, categoria: $("categoria-filtro").value });
  const recursos = await (await api(`/recursos?${params}`)).json();
  $("vacio").hidden = recursos.length > 0;
  $("recursos").replaceChildren(
    ...recursos.map((r) => {
      const tr = document.createElement("tr");
      const celdas = [r.titulo, r.categoria, r.subido_por, tamano(r.tamano)];
      for (const texto of celdas) {
        const td = document.createElement("td");
        td.textContent = texto;
        tr.append(td);
      }
      tr.cells[0].append(document.createElement("br"), Object.assign(document.createElement("small"), { textContent: r.nombre_original }));
      const acciones = document.createElement("td");
      acciones.className = "acciones";
      const bajar = Object.assign(document.createElement("a"), { href: `/api/recursos/${r.id}/archivo`, textContent: "Descargar" });
      const borrar = Object.assign(document.createElement("button"), { type: "button", textContent: "Borrar" });
      borrar.onclick = async () => {
        if (!confirm(`¿Borrar "${r.titulo}"?`)) return;
        await api(`/recursos/${r.id}`, { method: "DELETE" });
        cargarRecursos();
      };
      acciones.append(bajar, borrar);
      tr.append(acciones);
      return tr;
    }),
  );
}

$("subir").addEventListener("submit", async (e) => {
  e.preventDefault();
  const res = await api("/recursos", { method: "POST", body: new FormData(e.target) });
  const datos = await res.json();
  if (!res.ok) {
    $("mensaje").className = "error";
    $("mensaje").textContent = Object.values(datos.errors ?? { error: datos.error }).join(" ");
    return;
  }
  $("mensaje").className = "ok";
  $("mensaje").textContent = `Se subió "${datos.titulo}".`;
  e.target.reset();
  cargarRecursos();
});

let espera;
$("buscar").addEventListener("input", () => {
  clearTimeout(espera);
  espera = setTimeout(cargarRecursos, 250);
});
$("categoria-filtro").addEventListener("change", cargarRecursos);

cargarCategorias().then(cargarRecursos);
