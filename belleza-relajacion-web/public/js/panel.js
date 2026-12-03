document.addEventListener('DOMContentLoaded', async () => {
  const status = document.getElementById('panel-status');
  const showStatus = (message, isError = false) => {
    status.textContent = message;
    status.className = `alert ${isError ? 'alert-danger' : 'alert-success'}`;
  };
  const api = async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers }
    });
    if (response.status === 401) {
      window.location.assign('acceso.html');
      throw new Error('La sesión ha terminado');
    }
    if (!response.ok) {
      const result = await response.json();
      throw new Error(result.error || 'No se pudo completar la operación');
    }
    return response.status === 204 ? null : response.json();
  };

  try {
    const { user } = await api('/api/auth/me');
    document.getElementById('nombre-usuario').textContent = user.name;
  } catch (error) {
    if (error.message !== 'La sesión ha terminado') showStatus(error.message, true);
    return;
  }

  const resourceConfigs = [
    {
      key: 'servicios',
      endpoint: '/api/servicios',
      form: document.getElementById('form-servicio'),
      table: document.getElementById('tabla-servicios'),
      fields: ['category', 'title', 'detail', 'price'],
      columns: (item) => [item.title, item.category, `$${Number(item.price).toFixed(2)}`],
      label: 'servicio'
    },
    {
      key: 'clientes',
      endpoint: '/api/clientes',
      form: document.getElementById('form-cliente'),
      table: document.getElementById('tabla-clientes'),
      fields: ['name', 'email', 'phone'],
      columns: (item) => [item.name, item.email, item.phone || '—'],
      label: 'cliente'
    },
    {
      key: 'reservas',
      endpoint: '/api/reservas',
      form: document.getElementById('form-reserva-admin'),
      table: document.getElementById('tabla-reservas'),
      fields: ['name', 'email', 'category', 'date', 'comments'],
      columns: (item) => [item.name, `${item.category} · ${item.email}`, item.date, item.comments || '—'],
      label: 'reserva'
    }
  ];

  const refresh = async (config) => {
    const items = await api(config.endpoint);
    config.table.replaceChildren();
    items.forEach((item) => {
      const row = document.createElement('tr');
      config.columns(item).forEach((value) => {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
      });

      const actions = document.createElement('td');
      const edit = document.createElement('button');
      edit.className = 'btn btn-sm btn-outline-primary me-2 mb-1';
      edit.type = 'button';
      edit.textContent = 'Editar';
      edit.addEventListener('click', () => {
        config.fields.forEach((field) => {
          config.form.elements.namedItem(field).value = item[field] ?? '';
        });
        config.form.elements.namedItem('id').value = item.id;
        config.form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });

      const remove = document.createElement('button');
      remove.className = 'btn btn-sm btn-outline-danger mb-1';
      remove.type = 'button';
      remove.textContent = 'Eliminar';
      remove.addEventListener('click', async () => {
        if (!window.confirm(`¿Eliminar este ${config.label}?`)) return;
        try {
          await api(`${config.endpoint}/${item.id}`, { method: 'DELETE' });
          await refresh(config);
          showStatus(`${config.label[0].toUpperCase()}${config.label.slice(1)} eliminado.`);
        } catch (error) {
          showStatus(error.message, true);
        }
      });

      actions.append(edit, remove);
      row.appendChild(actions);
      config.table.appendChild(row);
    });
  };

  resourceConfigs.forEach((config) => {
    config.form.addEventListener('reset', () => {
      config.form.elements.namedItem('id').value = '';
    });
    config.form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(config.form).entries());
      const id = data.id;
      delete data.id;
      if (config.key === 'servicios') data.price = Number(data.price);
      try {
        await api(id ? `${config.endpoint}/${id}` : config.endpoint, {
          method: id ? 'PUT' : 'POST',
          body: JSON.stringify(data)
        });
        config.form.reset();
        await refresh(config);
        showStatus(`${config.label[0].toUpperCase()}${config.label.slice(1)} guardado.`);
      } catch (error) {
        showStatus(error.message, true);
      }
    });
  });

  document.getElementById('btn-logout').addEventListener('click', async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
      window.location.assign('acceso.html');
    } catch (error) {
      showStatus(error.message, true);
    }
  });

  try {
    await Promise.all(resourceConfigs.map(refresh));
  } catch (error) {
    showStatus(error.message, true);
  }
});
