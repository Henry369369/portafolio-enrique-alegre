// =========================================================
// BARRA DE NAVEGACIÓN
// Resalta el enlace de la sección elegida
// =========================================================

/**
 * @description Marca como activo el enlace en el que se hace clic
 * @returns {void}
 */
export function iniciarNavegacion() {
  const enlaces = document.querySelectorAll(".navegacion__enlace");

  enlaces.forEach((enlace) =>
    enlace.addEventListener("click", (event) => {
      enlaces.forEach((e) => e.classList.remove("navegacion__enlace--activo"));
      event.target.classList.add("navegacion__enlace--activo");
    })
  );
}
