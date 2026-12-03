/* ====================== TABS ====================== */
document.querySelectorAll("#tabs .nav-link").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#tabs .nav-link").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.tab;
    document.querySelectorAll("[data-panel]").forEach(p => {
      p.classList.toggle("d-none", p.dataset.panel !== tab);
    });
    if (tab !== "busquedas") cargar(tab);
  });
});

const esc = v => String(v ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ====================== CRUD GENÉRICO ====================== */
const campos = {
  envios: ["codigo", "departamento", "estado", "costoEnvio", "clienteId", "repartidorId"],
  repartidores: ["nombre", "zona", "disponible", "telefono"],
  clientes: ["nombre", "email", "telefono", "direccion"]
};

let cache = { envios: [], repartidores: [], clientes: [] };

async function cargar(recurso) {
  try {
    const r = await fetch(`/api/${recurso}`);
    cache[recurso] = await r.json();
    renderizar(recurso);
  } catch (e) { console.error(e); }
}

function renderizar(recurso) {
  const tbody = document.getElementById(`tabla-${recurso}`);
  const lista = cache[recurso] || [];

  const cols = {
    envios: p => [p.codigo, p.departamento, p.estado, p.costoEnvio, p.clienteId || "—", p.repartidorId || "—"],
    repartidores: p => [p.nombre, p.zona, p.telefono || "—", p.disponible ? "✅ Sí" : "❌ No"],
    clientes: p => [p.nombre, p.email, p.telefono || "—", p.direccion || "—"]
  }[recurso];

  tbody.innerHTML = lista.map(p => `
    <tr>
      ${cols(p).map(v => `<td>${esc(v)}</td>`).join("")}
      <td>
        <button class="btn btn-warning btn-sm" onclick="editar('${recurso}','${p._id}')">Editar</button>
        <button class="btn btn-danger btn-sm" onclick="eliminar('${recurso}','${p._id}')">Eliminar</button>
      </td>
    </tr>`).join("") || `<tr><td colspan="7" class="text-center text-muted">Sin registros</td></tr>`;
}

/* ====================== SUBMIT FORM ====================== */
Object.keys(campos).forEach(recurso => {
  document.getElementById(`form-${recurso}`).addEventListener("submit", async e => {
    e.preventDefault();
    const id = document.getElementById(`${recurso}-id`).value;
    const datos = {};

    campos[recurso].forEach(c => {
      let input = document.getElementById(`${recurso}-${c}`);
      let v = input.value;
      if (c === "costoEnvio" || c === "precio") v = Number(v);
      if (c === "disponible") v = v === "true";
      if (v === "") v = null;
      datos[c] = v;
    });

    const url = id ? `/api/${recurso}/${id}` : `/api/${recurso}`;
    const method = id ? "PUT" : "POST";

    const r = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos)
    });

    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      alert("Error: " + (err.error || r.statusText));
      return;
    }
    limpiarForm(recurso);
    cargar(recurso);
  });
});

/* ====================== EDITAR / ELIMINAR ====================== */
function editar(recurso, id) {
  const doc = cache[recurso].find(x => x._id === id);
  if (!doc) return;

  document.getElementById(`${recurso}-id`).value = id;
  campos[recurso].forEach(c => {
    let input = document.getElementById(`${recurso}-${c}`);
    if (!input) return;
    let v = doc[c];
    if (typeof v === "boolean") v = String(v);
    input.value = v ?? "";
  });
  document.getElementById(`titulo-${recurso}`).textContent = `Actualizar ${recurso.slice(0, -1)}`;
}

async function eliminar(recurso, id) {
  if (!confirm("¿Eliminar este registro?")) return;
  const r = await fetch(`/api/${recurso}/${id}`, { method: "DELETE" });
  if (!r.ok) { alert("No se pudo eliminar"); return; }
  cargar(recurso);
}

function limpiarForm(recurso) {
  document.getElementById(`form-${recurso}`).reset();
  document.getElementById(`${recurso}-id`).value = "";
  document.getElementById(`titulo-${recurso}`).textContent = `Registrar ${recurso.slice(0, -1)}`;
}

/* ====================== BÚSQUEDAS ====================== */
async function buscar1() {
  const q = new URLSearchParams();
  if (val("b1-estado")) q.set("estado", val("b1-estado"));
  if (val("b1-depto")) q.set("departamento", val("b1-depto"));
  if (val("b1-min")) q.set("costoMin", val("b1-min"));
  if (val("b1-max")) q.set("costoMax", val("b1-max"));
  await pintar("/api/busquedas/envios?" + q, "out1");
}

async function buscar2() {
  const q = new URLSearchParams();
  if (val("b2-zona")) q.set("zona", val("b2-zona"));
  if (val("b2-disp")) q.set("disponible", val("b2-disp"));
  await pintar("/api/busquedas/repartidores?" + q, "out2");
}

async function buscar3() {
  const q = new URLSearchParams();
  if (val("b3-estado")) q.set("estado", val("b3-estado"));
  if (val("b3-metodo")) q.set("metodo", val("b3-metodo"));
  if (val("b3-min")) q.set("montoMin", val("b3-min"));
  if (val("b3-max")) q.set("montoMax", val("b3-max"));
  await pintar("/api/busquedas/pagos?" + q, "out3");
}

async function buscar4() {
  const q = new URLSearchParams();
  if (val("b4-limite")) q.set("limite", val("b4-limite"));
  await pintar("/api/busquedas/clientes-top?" + q, "out4");
}

async function buscar5() {
  const q = new URLSearchParams();
  if (val("b5-min")) q.set("minEntregas", val("b5-min"));
  await pintar("/api/busquedas/repartidores-top?" + q, "out5");
}

const val = id => document.getElementById(id).value.trim();

async function pintar(url, target) {
  try {
    const r = await fetch(url);
    const data = await r.json();
    document.getElementById(target).textContent = JSON.stringify(data, null, 2);
  } catch (e) {
    document.getElementById(target).textContent = "Error: " + e.message;
  }
}

/* ====================== INIT ====================== */
cargar("envios");
cargar("repartidores");
cargar("clientes");
