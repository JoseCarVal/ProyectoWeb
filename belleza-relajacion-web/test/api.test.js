const { test } = require('node:test');
const assert = require('node:assert/strict');
const session = require('express-session');
const request = require('supertest');
const { Pool } = require('pg');
const { createApp, initializeDatabase } = require('../server');

const databaseUrl = process.env.TEST_DATABASE_URL;

test('rechaza entradas vacías y bloquea rutas privadas sin sesión', async () => {
  const app = createApp({
    sessionSecret: 'test-secret-with-more-than-32-characters',
    sessionStore: new session.MemoryStore()
  });
  const agent = request.agent(app);

  await agent.get('/acceso.html').expect(200);
  await agent.get('/panel.html').expect(200);
  await agent.get('/api/servicios').expect(401);
  await agent.get('/ruta-inexistente').expect(404);
  await agent.post('/api/auth/register').send({ name: '', email: '', password: '' }).expect(400);
  await agent.post('/api/auth/login').send({ email: '', password: '' }).expect(400);
  await agent.post('/api/reservas').send({}).expect(400);
  await agent.post('/api/auth/logout').expect(204).expect((response) => {
    assert.match(response.headers['set-cookie'][0], /spa\.sid=;/);
  });
});

test('flujo completo de registro, sesión, reservas y CRUD protegido', {
  skip: databaseUrl ? false : 'Configura TEST_DATABASE_URL para ejecutar las pruebas de integración'
}, async () => {
  const pool = new Pool({ connectionString: databaseUrl });
  const app = createApp({ pool, sessionSecret: 'test-secret-with-more-than-32-characters' });
  const agent = request.agent(app);
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const accountEmail = `cuenta-${suffix}@example.test`;
  const clientEmail = `cliente-${suffix}@example.test`;
  const serviceTitle = `Servicio de prueba ${suffix}`;
  const reservationEmail = `reserva-${suffix}@example.test`;

  try {
    await initializeDatabase(pool);

    await agent.get('/api/servicios').expect(401);
    await agent.get('/ruta-inexistente').expect(404);
    await agent.post('/api/auth/register').send({ name: '', email: '', password: '' }).expect(400);

    const registration = await agent.post('/api/auth/register').send({
      name: 'Usuario de prueba',
      email: accountEmail,
      password: 'clave-segura-123'
    }).expect(201);
    assert.equal(registration.body.user.email, accountEmail);
    await agent.get('/api/auth/me').expect(200);
    await agent.post('/api/auth/register').send({
      name: 'Cuenta duplicada',
      email: accountEmail.toUpperCase(),
      password: 'clave-segura-123'
    }).expect(409);

    await agent.post('/api/servicios').send({
      category: '',
      title: '',
      detail: '',
      price: ''
    }).expect(400);
    await agent.post('/api/servicios').send({
      category: 'Aromaterapia',
      title: serviceTitle,
      detail: 'Descripción',
      price: ''
    }).expect(400);
    const service = await agent.post('/api/servicios').send({
      category: 'Aromaterapia',
      title: serviceTitle,
      detail: 'Descripción de prueba',
      price: 42.5
    }).expect(201);
    await agent.put(`/api/servicios/${service.body.id}`).send({
      category: 'Aromaterapia',
      title: serviceTitle,
      detail: 'Descripción actualizada',
      price: 47
    }).expect(200);

    const client = await agent.post('/api/clientes').send({
      name: "'; DROP TABLE users; --",
      email: clientEmail,
      phone: '5550100'
    }).expect(201);
    assert.equal(client.body.name, "'; DROP TABLE users; --");
    await agent.post('/api/clientes').send({
      name: 'Cliente duplicado',
      email: clientEmail,
      phone: ''
    }).expect(409);
    await agent.put(`/api/clientes/${client.body.id}`).send({
      name: 'Cliente actualizado',
      email: clientEmail,
      phone: '5550101'
    }).expect(200);

    const date = new Date().toISOString().slice(0, 10);
    await agent.post('/api/reservas').send({
      nombre: 'Reserva de prueba',
      correo: reservationEmail,
      categoria: 'Aromaterapia',
      fecha: date,
      comentarios: 'Prueba automatizada'
    }).expect(201);
    const reservations = await agent.get('/api/reservas').expect(200);
    const reservation = reservations.body.find((item) => item.email === reservationEmail);
    assert.ok(reservation);
    await agent.put(`/api/reservas/${reservation.id}`).send({
      name: 'Reserva actualizada',
      email: reservationEmail,
      category: 'Cuidado de la piel',
      date,
      comments: ''
    }).expect(200);
    await agent.delete(`/api/reservas/${reservation.id}`).expect(204);

    await agent.delete(`/api/clientes/${client.body.id}`).expect(204);
    await agent.delete(`/api/servicios/${service.body.id}`).expect(204);
    await agent.post('/api/auth/logout').expect(204).expect((response) => {
      assert.match(response.headers['set-cookie'][0], /spa\.sid=;/);
    });
    await agent.get('/api/servicios').expect(401);

    await agent.post('/api/auth/login').send({
      email: accountEmail,
      password: 'clave-segura-123'
    }).expect(200);
    await agent.post('/api/auth/logout').expect(204);
  } finally {
    await pool.query('DELETE FROM reservations WHERE email = $1', [reservationEmail]);
    await pool.query('DELETE FROM clients WHERE email = $1', [clientEmail]);
    await pool.query('DELETE FROM services WHERE title = $1', [serviceTitle]);
    await pool.query('DELETE FROM users WHERE email = $1', [accountEmail]);
    await pool.end();
  }
});
