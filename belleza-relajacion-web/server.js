const express = require('express');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const bcrypt = require('bcryptjs');
const path = require('path');
const { Pool } = require('pg');
const { initializeDatabase } = require('./src/database');

const poolOptions = { connectionString: process.env.DATABASE_URL };
if (process.env.DATABASE_SSL === 'true') {
  poolOptions.ssl = {
    rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false'
  };
}
const pool = new Pool(poolOptions);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function invalid(message) {
  return { error: message };
}

function validId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validEmail(value) {
  return typeof value === 'string' && value.length <= 254 && emailPattern.test(value);
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validPrice(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') ||
      (typeof value === 'string' && value.trim() === '')) return null;
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 && price <= 1000000 ? price : null;
}

function requiredText(value, maxLength) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLength
    ? value.trim()
    : null;
}

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json(invalid('Debes iniciar sesión'));
  return next();
}

function createApp(options = {}) {
  const database = options.pool || pool;
  const sessionSecret = options.sessionSecret || process.env.SESSION_SECRET;
  if (!sessionSecret) throw new Error('Configura SESSION_SECRET antes de iniciar el servidor');

  const app = express();
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.use(express.json({ limit: '20kb' }));
  app.use(express.urlencoded({ extended: false, limit: '20kb' }));
  app.use(session({
    name: 'spa.sid',
    secret: sessionSecret,
    store: options.sessionStore || new PgSession({
      pool: database,
      tableName: 'user_sessions',
      createTableIfMissing: false
    }),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 8 * 60 * 60 * 1000,
      path: '/'
    }
  }));
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/catalogo', asyncRoute(async (req, res) => {
    const result = await database.query(
      'SELECT id, category AS categoria, title AS titulo, detail AS detalle, price FROM services ORDER BY id'
    );
    res.json(result.rows);
  }));

  app.post('/api/reservas', asyncRoute(async (req, res) => {
    const nombre = requiredText(req.body?.nombre, 120);
    const correo = typeof req.body?.correo === 'string' ? req.body.correo.trim().toLowerCase() : '';
    const categoria = requiredText(req.body?.categoria, 80);
    const fecha = req.body?.fecha;
    const comentarios = typeof req.body?.comentarios === 'string' ? req.body.comentarios.trim() : '';
    if (!nombre || !validEmail(correo) || !categoria || !validDate(fecha) || comentarios.length > 2000) {
      return res.status(400).json(invalid('Completa los campos obligatorios con datos válidos'));
    }

    const result = await database.query(
      `WITH client AS (
         INSERT INTO clients (name, email) VALUES ($1, $2)
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
         RETURNING id
       ), service AS (
         SELECT id FROM services WHERE category = $3 ORDER BY id LIMIT 1
       )
       INSERT INTO reservations (client_id, service_id, name, email, category, appointment_date, comments)
       SELECT client.id, service.id, $1, $2, $3, $4, $5
       FROM client LEFT JOIN service ON TRUE
       RETURNING id, name, email, category, appointment_date AS date, comments`,
      [nombre, correo, categoria, fecha, comentarios]
    );
    return res.status(201).json({ mensaje: 'Reserva recibida correctamente', reserva: result.rows[0] });
  }));

  app.post('/api/auth/register', asyncRoute(async (req, res) => {
    const name = requiredText(req.body?.name, 120);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    if (!name || name.length < 2 || !validEmail(email) ||
        typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json(invalid('Ingresa un nombre, correo válido y contraseña de 8 a 72 caracteres'));
    }

    const passwordHash = await bcrypt.hash(password, 12);
    try {
      const result = await database.query(
        'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
        [name, email, passwordHash]
      );
      await new Promise((resolve, reject) => {
        req.session.regenerate((error) => error ? reject(error) : resolve());
      });
      req.session.user = result.rows[0];
      return res.status(201).json({ user: result.rows[0] });
    } catch (error) {
      if (error.code === '23505') return res.status(409).json(invalid('Ese correo ya tiene una cuenta'));
      throw error;
    }
  }));

  app.post('/api/auth/login', asyncRoute(async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    if (!validEmail(email) || typeof password !== 'string' || password.length === 0) {
      return res.status(400).json(invalid('Ingresa un correo y una contraseña válidos'));
    }

    const result = await database.query(
      'SELECT id, name, email, password_hash FROM users WHERE email = $1',
      [email]
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json(invalid('Correo o contraseña incorrectos'));
    }

    await new Promise((resolve, reject) => {
      req.session.regenerate((error) => error ? reject(error) : resolve());
    });
    req.session.user = { id: user.id, name: user.name, email: user.email };
    return res.json({ user: req.session.user });
  }));

  app.get('/api/auth/me', (req, res) => {
    if (!req.session.user) return res.status(401).json(invalid('Debes iniciar sesión'));
    return res.json({ user: req.session.user });
  });

  app.post('/api/auth/logout', (req, res, next) => {
    if (!req.session) {
      res.clearCookie('spa.sid', { path: '/' });
      return res.status(204).end();
    }
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie('spa.sid', { path: '/' });
      return res.status(204).end();
    });
  });

  app.get('/api/servicios', requireAuth, asyncRoute(async (req, res) => {
    const result = await database.query(
      'SELECT id, category, title, detail, price FROM services ORDER BY id'
    );
    res.json(result.rows);
  }));

  app.post('/api/servicios', requireAuth, asyncRoute(async (req, res) => {
    const category = requiredText(req.body?.category, 80);
    const title = requiredText(req.body?.title, 120);
    const detail = requiredText(req.body?.detail, 1000);
    const price = validPrice(req.body?.price);
    if (!category || !title || !detail || price === null) {
      return res.status(400).json(invalid('Completa todos los campos del servicio con valores válidos'));
    }
    const result = await database.query(
      'INSERT INTO services (category, title, detail, price) VALUES ($1, $2, $3, $4) RETURNING id, category, title, detail, price',
      [category, title, detail, price]
    );
    return res.status(201).json(result.rows[0]);
  }));

  app.put('/api/servicios/:id', requireAuth, asyncRoute(async (req, res) => {
    const id = validId(req.params.id);
    const category = requiredText(req.body?.category, 80);
    const title = requiredText(req.body?.title, 120);
    const detail = requiredText(req.body?.detail, 1000);
    const price = validPrice(req.body?.price);
    if (!id || !category || !title || !detail || price === null) {
      return res.status(400).json(invalid('Completa todos los campos del servicio con valores válidos'));
    }
    const result = await database.query(
      'UPDATE services SET category = $1, title = $2, detail = $3, price = $4 WHERE id = $5 RETURNING id, category, title, detail, price',
      [category, title, detail, price, id]
    );
    if (!result.rowCount) return res.status(404).json(invalid('Servicio no encontrado'));
    return res.json(result.rows[0]);
  }));

  app.delete('/api/servicios/:id', requireAuth, asyncRoute(async (req, res) => {
    const id = validId(req.params.id);
    if (!id) return res.status(400).json(invalid('Identificador no válido'));
    const result = await database.query('DELETE FROM services WHERE id = $1', [id]);
    if (!result.rowCount) return res.status(404).json(invalid('Servicio no encontrado'));
    return res.status(204).end();
  }));

  app.get('/api/clientes', requireAuth, asyncRoute(async (req, res) => {
    const result = await database.query(
      'SELECT id, name, email, phone FROM clients ORDER BY id DESC'
    );
    res.json(result.rows);
  }));

  app.post('/api/clientes', requireAuth, asyncRoute(async (req, res) => {
    const name = requiredText(req.body?.name, 120);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    if (!name || !validEmail(email) || phone.length > 30) {
      return res.status(400).json(invalid('Ingresa un nombre, correo válido y teléfono de hasta 30 caracteres'));
    }
    try {
      const result = await database.query(
        'INSERT INTO clients (name, email, phone) VALUES ($1, $2, $3) RETURNING id, name, email, phone',
        [name, email, phone]
      );
      return res.status(201).json(result.rows[0]);
    } catch (error) {
      if (error.code === '23505') return res.status(409).json(invalid('Ya existe un cliente con ese correo'));
      throw error;
    }
  }));

  app.put('/api/clientes/:id', requireAuth, asyncRoute(async (req, res) => {
    const id = validId(req.params.id);
    const name = requiredText(req.body?.name, 120);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    if (!id || !name || !validEmail(email) || phone.length > 30) {
      return res.status(400).json(invalid('Ingresa un nombre, correo válido y teléfono de hasta 30 caracteres'));
    }
    try {
      const result = await database.query(
        'UPDATE clients SET name = $1, email = $2, phone = $3 WHERE id = $4 RETURNING id, name, email, phone',
        [name, email, phone, id]
      );
      if (!result.rowCount) return res.status(404).json(invalid('Cliente no encontrado'));
      return res.json(result.rows[0]);
    } catch (error) {
      if (error.code === '23505') return res.status(409).json(invalid('Ya existe un cliente con ese correo'));
      throw error;
    }
  }));

  app.delete('/api/clientes/:id', requireAuth, asyncRoute(async (req, res) => {
    const id = validId(req.params.id);
    if (!id) return res.status(400).json(invalid('Identificador no válido'));
    const result = await database.query('DELETE FROM clients WHERE id = $1', [id]);
    if (!result.rowCount) return res.status(404).json(invalid('Cliente no encontrado'));
    return res.status(204).end();
  }));

  app.get('/api/reservas', requireAuth, asyncRoute(async (req, res) => {
    const result = await database.query(
      `SELECT id, client_id, service_id, name, email, category, appointment_date AS date, comments
       FROM reservations ORDER BY appointment_date DESC, id DESC`
    );
    res.json(result.rows);
  }));

  app.put('/api/reservas/:id', requireAuth, asyncRoute(async (req, res) => {
    const id = validId(req.params.id);
    const name = requiredText(req.body?.name, 120);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const category = requiredText(req.body?.category, 80);
    const date = req.body?.date;
    const comments = typeof req.body?.comments === 'string' ? req.body.comments.trim() : '';
    if (!id || !name || !validEmail(email) || !category || !validDate(date) || comments.length > 2000) {
      return res.status(400).json(invalid('Completa los campos obligatorios de la reserva con datos válidos'));
    }
    const result = await database.query(
      `WITH target AS (
         SELECT id FROM reservations WHERE id = $6
       ), client AS (
         INSERT INTO clients (name, email)
         SELECT $1, $2 WHERE EXISTS (SELECT 1 FROM target)
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
         RETURNING id
       ), service AS (
         SELECT id FROM services WHERE category = $3 ORDER BY id LIMIT 1
       )
       UPDATE reservations AS reservation
       SET client_id = client.id, service_id = service.id, name = $1, email = $2,
           category = $3, appointment_date = $4, comments = $5
       FROM target JOIN client ON TRUE LEFT JOIN service ON TRUE
       WHERE reservation.id = target.id
       RETURNING reservation.id, reservation.name, reservation.email, reservation.category,
                 reservation.appointment_date AS date, reservation.comments`,
      [name, email, category, date, comments, id]
    );
    if (!result.rowCount) return res.status(404).json(invalid('Reserva no encontrada'));
    return res.json(result.rows[0]);
  }));

  app.delete('/api/reservas/:id', requireAuth, asyncRoute(async (req, res) => {
    const id = validId(req.params.id);
    if (!id) return res.status(400).json(invalid('Identificador no válido'));
    const result = await database.query('DELETE FROM reservations WHERE id = $1', [id]);
    if (!result.rowCount) return res.status(404).json(invalid('Reserva no encontrada'));
    return res.status(204).end();
  }));

  app.use((req, res) => res.status(404).json(invalid('Ruta no encontrada')));
  app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);
    return res.status(500).json(invalid('Error interno del servidor'));
  });

  return app;
}

async function start() {
  if (!process.env.DATABASE_URL) throw new Error('Configura DATABASE_URL antes de iniciar el servidor');
  if (!process.env.SESSION_SECRET) throw new Error('Configura SESSION_SECRET antes de iniciar el servidor');
  await initializeDatabase(pool);
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => console.log(`Servidor Express en el puerto ${port}`));
}

if (require.main === module) {
  start().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { createApp, initializeDatabase, pool };
