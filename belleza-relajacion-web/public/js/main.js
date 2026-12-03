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
        contenedorDinamico.replaceChildren();
        items.forEach((item) => {
          const articulo = document.createElement('article');
          articulo.className = 'tarjeta-categoria animacion-entrada';
          const categoria = document.createElement('h3');
          categoria.textContent = item.categoria;
          const titulo = document.createElement('h4');
          titulo.textContent = item.titulo;
          const detalle = document.createElement('p');
          detalle.textContent = item.detalle;
          articulo.append(categoria, titulo, detalle);
          contenedorDinamico.appendChild(articulo);
        });
      })
      .catch(() => {
        contenedorDinamico.textContent = 'Error al cargar el catálogo desde el servidor.';
      });
  }
});