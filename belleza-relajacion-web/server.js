const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// Middlewares para parsear datos de formularios y JSON, y servir archivos estáticos
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Ruta API: Lectura asíncrona no bloqueante con patrón Error-First (fs.readFile)
app.get('/api/catalogo', (req, res) => {
  const rutaArchivo = path.join(__dirname, 'data', 'servicios.json');
  
  fs.readFile(rutaArchivo, 'utf-8', (err, data) => {
    if (err) {
      res.status(500).json({ error: 'Error interno al leer los datos' });
      return;
    }
    res.status(200).json(JSON.parse(data));
  });
});

// Ruta POST: Recepción de datos desde el formulario de reservas
app.post('/api/reservas', (req, res) => {
  const nuevaReserva = req.body;
  const rutaRegistro = path.join(__dirname, 'data', 'reservas.log');
  const linea = `${new Date().toISOString()} - ${JSON.stringify(nuevaReserva)}\n`;

  fs.appendFile(rutaRegistro, linea, 'utf-8', (err) => {
    if (err) {
      res.status(500).json({ mensaje: 'Error al guardar la reserva' });
      return;
    }
    res.status(201).json({ mensaje: 'Reserva recibida correctamente' });
  });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor Express corriendo en http://localhost:${PORT}`);
});