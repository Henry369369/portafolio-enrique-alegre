// =========================================================
// GALERÍA DE IMÁGENES
// Las imágenes se guardan en un arreglo de objetos y las miniaturas
// se generan dinámicamente con JavaScript
// =========================================================

// ---------- Datos ----------
const imagenes = [
  { src: "./img/amanecer-sierras.svg", titulo: "Amanecer en las sierras" },
  { src: "./img/lago-montana.svg", titulo: "Lago entre montañas" },
  { src: "./img/atardecer.svg", titulo: "Atardecer" },
  { src: "./img/noche-estrellada.svg", titulo: "Noche estrellada" },
  { src: "./img/valle-verde.svg", titulo: "Valle verde" },
  { src: "./img/dunas.svg", titulo: "Dunas en el desierto" },
];

let indiceActual = 0;

// ---------- Selección de elementos del DOM ----------
const imagenPrincipal = document.getElementById("imagenPrincipal");
const tituloImagen = document.getElementById("tituloImagen");
const contenedorMiniaturas = document.getElementById("miniaturas");
const btnAnterior = document.getElementById("btnAnterior");
const btnSiguiente = document.getElementById("btnSiguiente");

// ---------- Funciones ----------

/**
 * @description Crea los botones con las miniaturas a partir del arreglo de imágenes
 * @returns {void}
 */
function crearMiniaturas() {
  imagenes.forEach((imagen, indice) => {
    const boton = document.createElement("button");
    boton.classList.add("miniatura");
    boton.dataset.indice = indice;
    boton.setAttribute("aria-label", `Ver ${imagen.titulo}`);

    const img = document.createElement("img");
    img.setAttribute("src", imagen.src);
    img.setAttribute("alt", imagen.titulo);

    boton.appendChild(img);
    contenedorMiniaturas.appendChild(boton);
  });
}

/**
 * @description Marca como activa la miniatura de la imagen que se está mostrando
 * @returns {void}
 */
function marcarMiniaturaActiva() {
  const miniaturas = document.querySelectorAll(".miniatura");
  miniaturas.forEach((miniatura) => {
    miniatura.classList.toggle("miniatura--activa", Number(miniatura.dataset.indice) === indiceActual);
  });
}

/**
 * @description Muestra en grande la imagen indicada, con una transición de opacidad
 * @param {number} indice
 * @returns {void}
 */
function mostrarImagen(indice) {
  indiceActual = indice;
  const { src, titulo } = imagenes[indiceActual]; // desestructuración

  imagenPrincipal.classList.add("cambiando");

  setTimeout(() => {
    imagenPrincipal.setAttribute("src", src);
    imagenPrincipal.setAttribute("alt", titulo);
    tituloImagen.textContent = `${titulo} (${indiceActual + 1}/${imagenes.length})`;
    imagenPrincipal.classList.remove("cambiando");
  }, 200);

  marcarMiniaturaActiva();
}

/**
 * @description Muestra la imagen siguiente (vuelve a la primera al llegar al final)
 * @returns {void}
 */
function imagenSiguiente() {
  const nuevoIndice = (indiceActual + 1) % imagenes.length;
  mostrarImagen(nuevoIndice);
}

/**
 * @description Muestra la imagen anterior (va a la última si está en la primera)
 * @returns {void}
 */
function imagenAnterior() {
  const nuevoIndice = (indiceActual - 1 + imagenes.length) % imagenes.length;
  mostrarImagen(nuevoIndice);
}

/**
 * @description Maneja el clic sobre una miniatura (delegación de eventos)
 * @param {Event} event
 * @returns {void}
 */
function manejarClicMiniatura(event) {
  const miniatura = event.target.closest(".miniatura");
  if (!miniatura) {
    return;
  }
  mostrarImagen(Number(miniatura.dataset.indice));
}

// ---------- Asignación de eventos ----------
contenedorMiniaturas.addEventListener("click", manejarClicMiniatura);
btnSiguiente.addEventListener("click", imagenSiguiente);
btnAnterior.addEventListener("click", imagenAnterior);

// ---------- Inicio ----------
crearMiniaturas();
mostrarImagen(0);
