// =========================================================
// BARRA DE NAVEGACIÓN
// Resalta el enlace de la sección elegida
// =========================================================

const enlacesNavegacion = document.querySelectorAll(".navegacion__enlace");

/**
 * @description Marca como activo el enlace en el que se hizo clic
 * @param {Event} event
 * @returns {void}
 */
function marcarEnlaceActivo(event) {
  enlacesNavegacion.forEach((enlace) => enlace.classList.remove("navegacion__enlace--activo"));
  event.target.classList.add("navegacion__enlace--activo");
}

enlacesNavegacion.forEach((enlace) => enlace.addEventListener("click", marcarEnlaceActivo));
