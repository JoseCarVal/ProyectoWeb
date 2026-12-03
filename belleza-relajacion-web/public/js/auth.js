document.addEventListener('DOMContentLoaded', () => {
  const status = document.getElementById('auth-status');
  const showStatus = (message, isError) => {
    status.textContent = message;
    status.className = `alert ${isError ? 'alert-danger' : 'alert-success'}`;
  };

  fetch('/api/auth/me')
    .then((response) => {
      if (response.ok) window.location.assign('panel.html');
    })
    .catch(() => showStatus('No se pudo conectar con el servidor.', true));

  const submitForm = (form, endpoint) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const payload = Object.fromEntries(new FormData(form).entries());
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const result = await response.json();
        if (!response.ok) {
          showStatus(result.error || 'No se pudo completar la solicitud.', true);
          return;
        }
        window.location.assign('panel.html');
      } catch {
        showStatus('No se pudo conectar con el servidor.', true);
      }
    });
  };

  submitForm(document.getElementById('form-login'), '/api/auth/login');
  submitForm(document.getElementById('form-registro'), '/api/auth/register');
});
