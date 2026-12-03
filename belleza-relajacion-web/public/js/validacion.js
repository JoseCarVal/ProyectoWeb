document.addEventListener('DOMContentLoaded', () => {
  const formulario = document.getElementById('form-reserva');
  if (!formulario) return;

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    let esValido = true;

    // Referencias al DOM
    const nombre = document.getElementById('nombre');
    const correo = document.getElementById('correo');
    const categoria = document.getElementById('categoria');
    const fecha = document.getElementById('fecha');
    const estadoEnvio = document.getElementById('estado-envio');

    // Limpiar errores previos
    document.querySelectorAll('.mensaje-error').forEach((el) => (el.textContent = ''));

    // Validación de Nombre
    if (nombre.value.trim().length < 3) {
      document.getElementById('error-nombre').textContent = '[Error: Ingrese un nombre válido de al menos 3 caracteres]';
      esValido = false;
    }

    // Validación de Correo
    const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regexCorreo.test(correo.value.trim())) {
      document.getElementById('error-correo').textContent = '[Error: Ingrese un correo electrónico válido]';
      esValido = false;
    }

    // Validación de Categoría
    if (categoria.value === '') {
      document.getElementById('error-categoria').textContent = '[Error: Seleccione una categoría]';
      esValido = false;
    }

    // Validación de Fecha
    if (fecha.value === '') {
      document.getElementById('error-fecha').textContent = '[Error: Seleccione una fecha]';
      esValido = false;
    }

    // Envío asíncrono al Backend Express si es válido
    if (esValido) {
      const datos = {
        nombre: nombre.value.trim(),
        correo: correo.value.trim(),
        categoria: categoria.value,
        fecha: fecha.value,
        comentarios: document.getElementById('comentarios').value.trim()
      };

      fetch('/api/reservas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'No se pudo guardar la reserva');
          estadoEnvio.textContent = data.mensaje;
          formulario.reset();
        })
        .catch((error) => {
          estadoEnvio.textContent = error.message || 'Error de conexión con el servidor.';
        });
    }
  });
});