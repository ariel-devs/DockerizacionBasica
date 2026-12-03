/* ====================== UTILIDADES ====================== */
const esc = v => String(v ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const val = id => document.getElementById(id).value.trim();
const $ = id => document.getElementById(id);

/* Toasts */
function toast(msg, tipo = "success") {
  const colores = {
    success: "text-bg-success",
    danger: "text-bg-danger",
    info: "text-bg-info",
    warning: "text-bg-warning"
  };
  const el = document.createElement("div");
  el.className = `toast align-items-center ${colores[tipo] || "text-bg-secondary"} border-0`;
  el.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">${esc(msg)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
    </div>`;
  $("toastContainer").appendChild(el);
  const t = new bootstrap.Toast(el, { delay: 3000 });
  t.show();
  el.addEventListener("hidden.bs.toast", () => el.remove());
}

/* Modal de confirmación (Promise) */
function confirmar(msg) {
  return new Promise(resolve => {
    $("modalConfirmMsg").textContent = msg;
    const modalEl = $("modalConfirm");
    const modal = new bootstrap.Modal(modalEl);
    const btn = $("modalConfirmBtn");
    const handler = () => { modal.hide(); resolve(true); btn.removeEventListener("click", handler); };
    btn.addEventListener("click", handler);
    modalEl.addEventListener("hidden.bs.modal", () => {
      btn.removeEventListener("click", handler);
      resolve(false);
    }, { once: true });
    modal.show();
  });
}

/* Spinner en botón */
function setLoading(recurso, on) {
  const sp = $(`spinner-${recurso}`);
  if (sp) sp.classList.toggle("d-none", !on);
  const btn = $(`btn-${recurso}`);
  if (btn) btn.disabled = on;
}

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

/* ====================== CRUD GENÉRICO ====================== */
const campos = {
  envios: ["codigo", "departamento", "estado", "costoEnvio", "clienteId", "repartidorId"],
  repartidores: ["nombre", "zona", "disponible", "telefono"],
  clientes: ["nombre", "email", "telefono", "direccion"]
};

let cache = { envios: [], repartidores: [], clientes: [] };
let editando = { envios: null, repartidores: null, clientes: null };

/* ---------- Llenar los <select> de clientes y repartidores ---------- */
function llenarSelects() {
  const selCli = $("envios-cliente");
  const selRep = $("envios-repartidor");
  if (!selCli || !selRep) return;

  const valorCli = selCli.value;
  const valorRep = selRep.value;

  selCli.innerHTML = `<option value="">— Sin cliente —</option>` +
    cache.clientes.map(c =>
      `<option value="${c._id}">${esc(c.nombre)} · ${esc(c.email || "")}</option>`
    ).join("");

  selRep.innerHTML = `<option value="">— Sin repartidor —</option>` +
    cache.repartidores.map(r =>
      `<option value="${r._id}">${esc(r.nombre)} · ${esc(r.zona)}${r.disponible ? " ✅" : ""}</option>`
    ).join("");

  if (valorCli) selCli.value = valorCli;
  if (valorRep) selRep.value = valorRep;
}

/* ---------- Cargar recurso ---------- */
async function cargar(recurso) {
  try {
    const r = await fetch(`/api/${recurso}`);
    if (!r.ok) throw new Error("Error " + r.status);
    cache[recurso] = await r.json();
    renderizar(recurso);
    $(`count-${recurso}`).textContent = cache[recurso].length;

    if (recurso === "clientes" || recurso === "repartidores") llenarSelects();
  } catch (e) {
    toast("No se pudo cargar " + recurso + ": " + e.message, "danger");
  }
}

/* ---------- Badge de estado de envío ---------- */
function badgeEstado(estado) {
  const clases = {
    pendiente: "text-bg-warning",
    "en ruta": "text-bg-info",
    entregado: "text-bg-success"
  };
  return `<span class="badge ${clases[estado] || "text-bg-secondary"}">${esc(estado)}</span>`;
}

/* ---------- Render de tablas ---------- */
function renderizar(recurso) {
  const tbody = $(`tabla-${recurso}`);
  const lista = cache[recurso] || [];
  if (lista.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-3">Sin registros</td></tr>`;
    return;
  }

  if (recurso === "envios") {
    tbody.innerHTML = lista.map(p => {
      const clienteNombre = p.cliente?.nombre || (p.clienteId ? "(cliente eliminado)" : "—");
      const repNombre = p.repartidor?.nombre || (p.repartidorId ? "(repartidor eliminado)" : "—");
      return `
        <tr data-id="${p._id}" class="${editando.envios === p._id ? "table-warning" : ""}">
          <td><code>${esc(p.codigo)}</code></td>
          <td>${esc(p.departamento)}</td>
          <td>${badgeEstado(p.estado)}</td>
          <td>$${Number(p.costoEnvio).toFixed(2)}</td>
          <td>${esc(clienteNombre)}</td>
          <td>${esc(repNombre)}</td>
          <td class="text-end">
            <button class="btn btn-warning btn-sm" onclick="editar('envios','${p._id}')" title="Editar">✏️</button>
            <button class="btn btn-danger btn-sm" onclick="eliminar('envios','${p._id}')" title="Eliminar">🗑️</button>
          </td>
        </tr>`;
    }).join("");
    return;
  }

  if (recurso === "repartidores") {
    tbody.innerHTML = lista.map(p => `
      <tr data-id="${p._id}" class="${editando.repartidores === p._id ? "table-warning" : ""}">
        <td>${esc(p.nombre)}</td>
        <td><span class="badge text-bg-secondary">${esc(p.zona)}</span></td>
        <td>${esc(p.telefono || "—")}</td>
        <td>${p.disponible ? '<span class="badge text-bg-success">Disponible</span>' : '<span class="badge text-bg-danger">Ocupado</span>'}</td>
        <td class="text-end">
          <button class="btn btn-warning btn-sm" onclick="editar('repartidores','${p._id}')" title="Editar">✏️</button>
          <button class="btn btn-danger btn-sm" onclick="eliminar('repartidores','${p._id}')" title="Eliminar">🗑️</button>
        </td>
      </tr>`).join("");
    return;
  }

  if (recurso === "clientes") {
    tbody.innerHTML = lista.map(p => `
      <tr data-id="${p._id}" class="${editando.clientes === p._id ? "table-warning" : ""}">
        <td>${esc(p.nombre)}</td>
        <td>${esc(p.email || "—")}</td>
        <td>${esc(p.telefono || "—")}</td>
        <td>${esc(p.direccion || "—")}</td>
        <td class="text-end">
          <button class="btn btn-warning btn-sm" onclick="editar('clientes','${p._id}')" title="Editar">✏️</button>
          <button class="btn btn-danger btn-sm" onclick="eliminar('clientes','${p._id}')" title="Eliminar">🗑️</button>
        </td>
      </tr>`).join("");
  }
}

/* ====================== SUBMIT FORM ====================== */
Object.keys(campos).forEach(recurso => {
  $(`form-${recurso}`).addEventListener("submit", async e => {
    e.preventDefault();
    setLoading(recurso, true);

    const id = $(`${recurso}-id`).value;
    const datos = {};

    campos[recurso].forEach(c => {
      let input = $(`${recurso}-${c}`);
      if (!input) return;
      let v = input.value;
      if (c === "costoEnvio" || c === "precio") v = Number(v);
      if (c === "disponible") v = v === "true";
      if (v === "") v = null;
      datos[c] = v;
    });

    const url = id ? `/api/${recurso}/${id}` : `/api/${recurso}`;
    const method = id ? "PUT" : "POST";

    try {
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
      });
      const resp = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(resp.error || "Error " + r.status);

      toast(id ? "Registro actualizado ✅" : "Registro creado ✅", "success");
      limpiarForm(recurso);
      await cargar(recurso);
    } catch (err) {
      toast("Error: " + err.message, "danger");
    } finally {
      setLoading(recurso, false);
    }
  });
});

/* ====================== EDITAR / ELIMINAR ====================== */
function editar(recurso, id) {
  const doc = cache[recurso].find(x => x._id === id);
  if (!doc) return;

  $(`${recurso}-id`).value = id;

  campos[recurso].forEach(c => {
    let input = $(`${recurso}-${c}`);
    if (!input) return;
    let v = doc[c];

    if (v && typeof v === "object" && v._bsontype === "ObjectId") v = v.toString();
    if (typeof v === "boolean") v = String(v);

    if (recurso === "envios" && (c === "clienteId" || c === "repartidorId")) {
      input.value = v ? v.toString() : "";
    } else {
      input.value = v ?? "";
    }
  });

  editando[recurso] = id;
  $(`titulo-${recurso}`).textContent = `Editando ${recurso.slice(0, -1)} ✏️`;
  $(`cancelar-${recurso}`).classList.remove("d-none");
  renderizar(recurso);
  $(`form-${recurso}`).scrollIntoView({ behavior: "smooth", block: "center" });
  $(`${recurso}-${campos[recurso][0]}`).focus();
  toast("Editando registro. Modifica y guarda.", "info");
}

async function eliminar(recurso, id) {
  const doc = cache[recurso].find(x => x._id === id);
  const nombre = doc?.nombre || doc?.codigo || id;
  const ok = await confirmar(`¿Eliminar "${nombre}"? Esta acción no se puede deshacer.`);
  if (!ok) return;

  try {
    const r = await fetch(`/api/${recurso}/${id}`, { method: "DELETE" });
    if (!r.ok) throw new Error("Error " + r.status);
    toast("Registro eliminado 🗑️", "success");
    await cargar(recurso);
  } catch (e) {
    toast("No se pudo eliminar: " + e.message, "danger");
  }
}

function limpiarForm(recurso) {
  $(`form-${recurso}`).reset();
  $(`${recurso}-id`).value = "";
  editando[recurso] = null;
  $(`titulo-${recurso}`).textContent = `Registrar ${recurso.slice(0, -1)}`;
  $(`cancelar-${recurso}`).classList.add("d-none");
  renderizar(recurso);
}

/* ====================== BÚSQUEDAS ====================== */
async function buscar1() {
  const q = new URLSearchParams();
  if (val("b1-estado")) q.set("estado", val("b1-estado"));
  if (val("b1-depto")) q.set("departamento", val("b1-depto"));
  if (val("b1-min")) q.set("costoMin", val("b1-min"));
  if (val("b1-max")) q.set("costoMax", val("b1-max"));
  await pintar("/api/busquedas/envios?" + q, "out1", "envios");
}

async function buscar2() {
  const q = new URLSearchParams();
  if (val("b2-zona")) q.set("zona", val("b2-zona"));
  if (val("b2-disp")) q.set("disponible", val("b2-disp"));
  await pintar("/api/busquedas/repartidores?" + q, "out2", "repartidores");
}

async function buscar3() {
  const q = new URLSearchParams();
  if (val("b3-estado")) q.set("estado", val("b3-estado"));
  if (val("b3-metodo")) q.set("metodo", val("b3-metodo"));
  if (val("b3-min")) q.set("montoMin", val("b3-min"));
  if (val("b3-max")) q.set("montoMax", val("b3-max"));
  await pintar("/api/busquedas/pagos?" + q, "out3", "pagos");
}

async function buscar4() {
  const q = new URLSearchParams();
  if (val("b4-limite")) q.set("limite", val("b4-limite"));
  await pintar("/api/busquedas/clientes-top?" + q, "out4", "clientesTop");
}

async function buscar5() {
  const q = new URLSearchParams();
  if (val("b5-min")) q.set("minEntregas", val("b5-min"));
  await pintar("/api/busquedas/repartidores-top?" + q, "out5", "repartidoresTop");
}

/* ====================== PINTAR RESULTADOS ====================== */
async function pintar(url, target, tipo) {
  const cont = $(target);
  cont.innerHTML = `<div class="text-center py-2"><div class="spinner-border spinner-border-sm text-primary"></div> Buscando...</div>`;
  try {
    const r = await fetch(url);
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "Error " + r.status);

    const datos = data.datos || [];
    if (datos.length === 0) {
      cont.innerHTML = `<div class="alert alert-warning mb-0 py-2">Sin resultados.</div>`;
      return;
    }
    cont.innerHTML = `<div class="small text-muted mb-1">${datos.length} resultado(s)</div>` + tablaResultados(tipo, datos);
  } catch (e) {
    cont.innerHTML = `<div class="alert alert-danger mb-0 py-2">Error: ${esc(e.message)}</div>`;
  }
}

function tablaResultados(tipo, datos) {
  const tablas = {
    envios: d => `<table class="table table-sm table-bordered mb-0"><thead><tr>
        <th>Código</th><th>Depto</th><th>Estado</th><th>Costo</th></tr></thead><tbody>
        ${d.map(x => `<tr><td>${esc(x.codigo)}</td><td>${esc(x.departamento)}</td><td>${badgeEstado(x.estado)}</td><td>$${Number(x.costoEnvio).toFixed(2)}</td></tr>`).join("")}
      </tbody></table>`,
    repartidores: d => `<table class="table table-sm table-bordered mb-0"><thead><tr>
        <th>Nombre</th><th>Zona</th><th>Disponible</th></tr></thead><tbody>
        ${d.map(x => `<tr><td>${esc(x.nombre)}</td><td>${esc(x.zona)}</td><td>${x.disponible ? "✅" : "❌"}</td></tr>`).join("")}
      </tbody></table>`,
    pagos: d => `<table class="table table-sm table-bordered mb-0"><thead><tr>
        <th>Envio</th><th>Estado</th><th>Monto</th><th>Método</th></tr></thead><tbody>
        ${d.map(x => `<tr><td>${esc(x.codigoEnvio)}</td><td>${esc(x.estado)}</td><td>$${Number(x.monto).toFixed(2)}</td><td>${esc(x.metodoPago)}</td></tr>`).join("")}
      </tbody></table>`,
    clientesTop: d => `<table class="table table-sm table-bordered mb-0"><thead><tr>
        <th>Cliente</th><th>Envíos</th><th>Costo acumulado</th></tr></thead><tbody>
        ${d.map(x => `<tr><td>${esc(x.cliente?.nombre || "—")}</td><td>${x.cantidadEnvios}</td><td>$${Number(x.costoAcumulado).toFixed(2)}</td></tr>`).join("")}
      </tbody></table>`,
    repartidoresTop: d => `<table class="table table-sm table-bordered mb-0"><thead><tr>
        <th>Repartidor</th><th>Entregas</th><th>Costo total</th></tr></thead><tbody>
        ${d.map(x => `<tr><td>${esc(x.repartidor?.nombre || "—")}</td><td>${x.entregasRealizadas}</td><td>$${Number(x.costoTotal).toFixed(2)}</td></tr>`).join("")}
      </tbody></table>`
  };
  return tablas[tipo] ? tablas[tipo](datos) : `<pre class="small mb-0">${esc(JSON.stringify(datos, null, 2))}</pre>`;
}

/* Enter en inputs de búsqueda */
[["b1-estado", "buscar1"], ["b1-depto", "buscar1"], ["b1-min", "buscar1"], ["b1-max", "buscar1"],
["b2-zona", "buscar2"], ["b3-estado", "buscar3"], ["b3-metodo", "buscar3"],
["b4-limite", "buscar4"], ["b5-min", "buscar5"]].forEach(([id, fn]) => {
  const el = $(id);
  if (el) el.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); window[fn](); }
  });
});

/* ====================== INIT ====================== */
(async () => {
  await cargar("clientes");
  await cargar("repartidores");
  await cargar("envios");
  llenarSelects();
})();
