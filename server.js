const express = require("express");
const { MongoClient, ObjectId } = require("mongodb");
require("dotenv").config();

const app = express();
app.use(express.json());
app.use(express.static("public"));

const client = new MongoClient(process.env.MONGODB_URI);

let envios, repartidores, clientes, pagos;

async function iniciarServidor() {
  try {
    await client.connect();
    const db = client.db(process.env.DB_NAME);

    envios = db.collection("envios");
    repartidores = db.collection("repartidores");
    clientes = db.collection("clientes");
    pagos = db.collection("pagos");

    console.log("✅ Conectado a MongoDB Atlas - DB:", process.env.DB_NAME);

    app.listen(process.env.PORT || 3000, "0.0.0.0", () => {
      console.log("🚀 Servidor en puerto", process.env.PORT || 3000);
    });
  } catch (error) {
    console.error("❌ Error de conexión:", error);
    process.exit(1);
  }
}

/* ============================================================
   HELPERS - ya nomas ponganos 10
   ============================================================ */
const validarId = (id, res) => {
  if (!ObjectId.isValid(id)) {
    res.status(400).json({ error: "ID inválido" });
    return false;
  }
  return true;
};

/* ============================================================
   CRUD #1 — ENVIOS (con lookup de cliente y repartidor)
   ============================================================ */
const helperToObjectId = v => {
  if (!v) return null;
  return ObjectId.isValid(v) ? new ObjectId(v) : null;
};

app.get("/api/envios", async (req, res) => {
  try {
    const lista = await envios.aggregate([
      {
        $lookup: {
          from: "clientes",
          localField: "clienteId",
          foreignField: "_id",
          as: "cliente"
        }
      },
      { $unwind: { path: "$cliente", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "repartidores",
          localField: "repartidorId",
          foreignField: "_id",
          as: "repartidor"
        }
      },
      { $unwind: { path: "$repartidor", preserveNullAndEmptyArrays: true } },
      { $sort: { fechaCreacion: -1 } }
    ]).toArray();
    res.json(lista);
  } catch (e) { res.status(500).json({ error: "Error al consultar envíos", detalle: e.message }); }
});

app.post("/api/envios", async (req, res) => {
  try {
    const { codigo, departamento, estado, costoEnvio, clienteId, repartidorId } = req.body;
    if (!codigo || !departamento || !estado || !Number.isFinite(costoEnvio)) {
      return res.status(400).json({ error: "Datos inválidos" });
    }
    const r = await envios.insertOne({
      codigo, departamento, estado, costoEnvio,
      clienteId: helperToObjectId(clienteId),
      repartidorId: helperToObjectId(repartidorId),
      fechaCreacion: new Date()
    });
    res.status(201).json(r);
  } catch { res.status(500).json({ error: "Error al registrar" }); }
});

app.put("/api/envios/:id", async (req, res) => {
  if (!validarId(req.params.id, res)) return;
  try {
    const { codigo, departamento, estado, costoEnvio, clienteId, repartidorId } = req.body;
    const r = await envios.updateOne(
      { _id: new ObjectId(req.params.id) },
      {
        $set: {
          codigo, departamento, estado, costoEnvio,
          clienteId: helperToObjectId(clienteId),
          repartidorId: helperToObjectId(repartidorId)
        }
      }
    );
    res.json(r);
  } catch { res.status(500).json({ error: "Error al actualizar" }); }
});

app.delete("/api/envios/:id", async (req, res) => {
  if (!validarId(req.params.id, res)) return;
  try {
    res.json(await envios.deleteOne({ _id: new ObjectId(req.params.id) }));
  } catch { res.status(500).json({ error: "Error al eliminar" }); }
});

/* ============================================================
   CRUD #2 — REPARTIDORES
   ============================================================ */
app.get("/api/repartidores", async (req, res) => {
  try {
    res.json(await repartidores.find({}).toArray());
  } catch { res.status(500).json({ error: "Error al consultar" }); }
});

app.get("/api/repartidores/:id", async (req, res) => {
  if (!validarId(req.params.id, res)) return;
  try {
    const doc = await repartidores.findOne({ _id: new ObjectId(req.params.id) });
    if (!doc) return res.status(404).json({ error: "No encontrado" });
    res.json(doc);
  } catch { res.status(500).json({ error: "Error al consultar" }); }
});

app.post("/api/repartidores", async (req, res) => {
  try {
    const { nombre, zona, disponible, telefono } = req.body;
    if (!nombre || !zona || typeof disponible !== "boolean") {
      return res.status(400).json({ error: "Datos inválidos" });
    }
    const r = await repartidores.insertOne({ nombre, zona, disponible, telefono });
    res.status(201).json(r);
  } catch { res.status(500).json({ error: "Error al registrar" }); }
});

app.put("/api/repartidores/:id", async (req, res) => {
  if (!validarId(req.params.id, res)) return;
  try {
    const { nombre, zona, disponible, telefono } = req.body;
    const r = await repartidores.updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: { nombre, zona, disponible, telefono } }
    );
    res.json(r);
  } catch { res.status(500).json({ error: "Error al actualizar" }); }
});

app.delete("/api/repartidores/:id", async (req, res) => {
  if (!validarId(req.params.id, res)) return;
  try {
    res.json(await repartidores.deleteOne({ _id: new ObjectId(req.params.id) }));
  } catch { res.status(500).json({ error: "Error al eliminar" }); }
});

/* ============================================================
   CRUD #3 — CLIENTES
   ============================================================ */
app.get("/api/clientes", async (req, res) => {
  try {
    res.json(await clientes.find({}).toArray());
  } catch { res.status(500).json({ error: "Error al consultar" }); }
});

app.get("/api/clientes/:id", async (req, res) => {
  if (!validarId(req.params.id, res)) return;
  try {
    const doc = await clientes.findOne({ _id: new ObjectId(req.params.id) });
    if (!doc) return res.status(404).json({ error: "No encontrado" });
    res.json(doc);
  } catch { res.status(500).json({ error: "Error al consultar" }); }
});

app.post("/api/clientes", async (req, res) => {
  try {
    const { nombre, email, telefono, direccion } = req.body;
    if (!nombre || !email) {
      return res.status(400).json({ error: "Datos inválidos" });
    }
    const r = await clientes.insertOne({ nombre, email, telefono, direccion });
    res.status(201).json(r);
  } catch { res.status(500).json({ error: "Error al registrar" }); }
});

app.put("/api/clientes/:id", async (req, res) => {
  if (!validarId(req.params.id, res)) return;
  try {
    const { nombre, email, telefono, direccion } = req.body;
    const r = await clientes.updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: { nombre, email, telefono, direccion } }
    );
    res.json(r);
  } catch { res.status(500).json({ error: "Error al actualizar" }); }
});

app.delete("/api/clientes/:id", async (req, res) => {
  if (!validarId(req.params.id, res)) return;
  try {
    res.json(await clientes.deleteOne({ _id: new ObjectId(req.params.id) }));
  } catch { res.status(500).json({ error: "Error al eliminar" }); }
});

/* ============================================================
   BUSQUEDA #1 — Envios pendientes/en ruta, por depto y costo
   GET /api/busquedas/envios?estado=pendiente&departamento=Petén&costoMin=50&costoMax=200
   ============================================================ */
app.get("/api/busquedas/envios", async (req, res) => {
  try {
    const { estado, departamento, costoMin, costoMax } = req.query;
    const filtro = {};

    if (estado) {
      // acepta "pendiente" o "en ruta"
      filtro.estado = { $in: [estado, estado.replace("_", " ")] };
    } else {
      filtro.estado = { $in: ["pendiente", "en ruta"] };
    }
    if (departamento) filtro.departamento = departamento;
    if (costoMin || costoMax) {
      filtro.costoEnvio = {};
      if (costoMin) filtro.costoEnvio.$gte = Number(costoMin);
      if (costoMax) filtro.costoEnvio.$lte = Number(costoMax);
    }

    const datos = await envios.find(filtro).toArray();
    res.json({ filtroAplicado: filtro, total: datos.length, datos });
  } catch (e) {
    res.status(500).json({ error: "Error en búsqueda", detalle: e.message });
  }
});

/* ============================================================
   BUSQUEDA #2 — Repartidores por zona y disponibilidad
   GET /api/busquedas/repartidores?zona=Norte&disponible=true
   ============================================================ */
app.get("/api/busquedas/repartidores", async (req, res) => {
  try {
    const { zona, disponible } = req.query;
    const filtro = {};

    if (zona) filtro.zona = zona;
    if (disponible !== undefined) filtro.disponible = disponible === "true";

    const datos = await repartidores.find(filtro).toArray();
    res.json({ filtroAplicado: filtro, total: datos.length, datos });
  } catch (e) {
    res.status(500).json({ error: "Error en búsqueda", detalle: e.message });
  }
});

/* ============================================================
   BUSQUEDA #3 — Pagos que requieren revision
   GET /api/busquedas/pagos?estado=revision&montoMin=100&metodo=tarjeta
   ============================================================ */
app.get("/api/busquedas/pagos", async (req, res) => {
  try {
    const { estado, montoMin, montoMax, metodo } = req.query;
    const filtro = {};

    filtro.estado = estado || "revision";
    if (metodo) filtro.metodoPago = metodo;
    if (montoMin || montoMax) {
      filtro.monto = {};
      if (montoMin) filtro.monto.$gte = Number(montoMin);
      if (montoMax) filtro.monto.$lte = Number(montoMax);
    }

    const datos = await pagos.find(filtro).toArray();
    res.json({ filtroAplicado: filtro, total: datos.length, datos });
  } catch (e) {
    res.status(500).json({ error: "Error en búsqueda", detalle: e.message });
  }
});

/* ============================================================
   BUSQUEDA #4 — Clientes con mas envíos y costos acumulados
   GET /api/busquedas/clientes-top?limite=5
   ============================================================ */
app.get("/api/busquedas/clientes-top", async (req, res) => {
  try {
    const limite = Number(req.query.limite) || 5;

    const datos = await envios.aggregate([
      { $match: { clienteId: { $ne: null } } },
      {
        $group: {
          _id: "$clienteId",
          cantidadEnvios: { $sum: 1 },
          costoAcumulado: { $sum: "$costoEnvio" }
        }
      },
      { $sort: { cantidadEnvios: -1, costoAcumulado: -1 } },
      { $limit: limite },
      {
        $lookup: {
          from: "clientes",
          localField: "_id",
          foreignField: "_id",
          as: "cliente"
        }
      },
      { $unwind: { path: "$cliente", preserveNullAndEmptyArrays: true } }
    ]).toArray();

    res.json({ total: datos.length, datos });
  } catch (e) {
    res.status(500).json({ error: "Error en agregación", detalle: e.message });
  }
});

/* ============================================================
   BUSQUEDA #5 — Repartidores con alto volumen de entregas
   GET /api/busquedas/repartidores-top?minEntregas=3
   ============================================================ */
app.get("/api/busquedas/repartidores-top", async (req, res) => {
  try {
    const minEntregas = Number(req.query.minEntregas) || 1;

    const datos = await envios.aggregate([
      { $match: { repartidorId: { $ne: null }, estado: "entregado" } },
      {
        $group: {
          _id: "$repartidorId",
          entregasRealizadas: { $sum: 1 },
          costoTotal: { $sum: "$costoEnvio" }
        }
      },
      { $match: { entregasRealizadas: { $gte: minEntregas } } },
      { $sort: { entregasRealizadas: -1 } },
      {
        $lookup: {
          from: "repartidores",
          localField: "_id",
          foreignField: "_id",
          as: "repartidor"
        }
      },
      { $unwind: { path: "$repartidor", preserveNullAndEmptyArrays: true } }
    ]).toArray();

    res.json({ minimoEntregas: minEntregas, total: datos.length, datos });
  } catch (e) {
    res.status(500).json({ error: "Error en agregación", detalle: e.message });
  }
});

/* ============================================================
   HEALTH - la vida del personaje (no mentiras)
   ============================================================ */
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    db: process.env.DB_NAME,
    collections: { envios: !!envios, repartidores: !!repartidores, clientes: !!clientes, pagos: !!pagos }
  });
});

iniciarServidor();
