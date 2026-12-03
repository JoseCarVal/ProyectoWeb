CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
  id SERIAL PRIMARY KEY,
  category VARCHAR(80) NOT NULL,
  title VARCHAR(120) NOT NULL,
  detail VARCHAR(1000) NOT NULL,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category, title)
);

CREATE TABLE IF NOT EXISTS clients (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  phone VARCHAR(30) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reservations (
  id SERIAL PRIMARY KEY,
  client_id INTEGER REFERENCES clients (id) ON DELETE SET NULL,
  service_id INTEGER REFERENCES services (id) ON DELETE SET NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  category VARCHAR(80) NOT NULL,
  appointment_date DATE NOT NULL,
  comments VARCHAR(2000) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_sessions (
  sid VARCHAR NOT NULL PRIMARY KEY,
  sess JSON NOT NULL,
  expire TIMESTAMP(6) NOT NULL
);
CREATE INDEX IF NOT EXISTS user_sessions_expire_idx ON user_sessions (expire);

INSERT INTO services (category, title, detail, price) VALUES
  ('Afeitado y Depilación', 'Depilación y cuidado de la piel', 'Sesión personalizada con recomendaciones de cuidado posterior.', 35),
  ('Aromaterapia', 'Masaje relajante', 'Masaje con aceites esenciales para una experiencia de relajación.', 55),
  ('Cosméticos', 'Asesoría de cosmética', 'Orientación para elegir productos de cuidado personal.', 25),
  ('Cuidado de la piel', 'Limpieza facial', 'Limpieza e hidratación facial adaptada a cada tipo de piel.', 45),
  ('Equipo de Spa y Salón', 'Equipamiento para spa', 'Consulta sobre equipos y accesorios para spa y salón.', 0)
ON CONFLICT (category, title) DO NOTHING;
