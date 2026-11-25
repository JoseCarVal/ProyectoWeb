document.addEventListener('DOMContentLoaded', () => {
  // 1. Evento para menú responsivo en móviles
  const btnMenu = document.getElementById('btn-menu');
  const navPrincipal = document.getElementById('navegacion-principal');

  if (btnMenu && navPrincipal) {
    btnMenu.addEventListener('click', () => {
      navPrincipal.classList.toggle('activo');
    });
  }

  // 2. Consumo de datos desde Node.js/Express para catalogo.html
  const contenedorDinamico = document.getElementById('contenedor-dinamico');
  if (contenedorDinamico) {
    fetch('/api/catalogo')
      .then((respuesta) => respuesta.json())
      .then((items) => {
        contenedorDinamico.innerHTML = '';
        items.forEach((item) => {
          const articulo = document.createElement('article');
          articulo.className = 'tarjeta-categoria animacion-entrada';
          articulo.innerHTML = `
            <h3>${item.categoria}</h3>
            <h4>${item.titulo}</h4>
            <p>${item.detalle}</p>
          `;
          contenedorDinamico.appendChild(articulo);
        });
      })
      .catch(() => {
        contenedorDinamico.innerHTML = '<p>[Error al cargar el catálogo desde el servidor]</p>';
      });
  }
});