// =========================================================
// LISTA DE TAREAS (CRUD: crear, leer, actualizar y eliminar)
// La entidad principal es la TAREA y se guardan en un arreglo de objetos
// =========================================================

// ---------- Datos ----------
/** @type {{id: number, texto: string, completada: boolean}[]} */
let tareas = [];
let proximoId = 1;
let filtroActual = "todas";

// ---------- Selección de elementos del DOM ----------
const formTarea = document.getElementById("formTarea");
const inputTarea = document.getElementById("inputTarea");
const mensajeTarea = document.getElementById("mensajeTarea");
const listaTareas = document.getElementById("listaTareas");
const contadorTareas = document.getElementById("contadorTareas");
const btnLimpiarCompletadas = document.getElementById("btnLimpiarCompletadas");
const botonesFiltro = document.querySelectorAll(".filtro");

// ---------- Funciones de lógica (trabajan sobre el arreglo) ----------

/**
 * @description Valida el texto de una tarea (no vacía y que no sea solo un número)
 * @param {string} texto
 * @returns {boolean}
 */
function esTareaValida(texto) {
  return texto.trim() !== "" && isNaN(texto);
}

/**
 * @description C (Create): crea una tarea nueva y la agrega al arreglo
 * @param {string} texto
 * @returns {void}
 */
function agregarTarea(texto) {
  const nuevaTarea = {
    id: proximoId,
    texto: texto.trim(),
    completada: false,
  };
  tareas.push(nuevaTarea);
  proximoId++;
}

/**
 * @description U (Update): cambia el estado completada/pendiente de una tarea
 * @param {number} id
 * @returns {void}
 */
function alternarTarea(id) {
  const tarea = tareas.find((t) => t.id === id);
  if (tarea) {
    tarea.completada = !tarea.completada;
  }
}

/**
 * @description D (Delete): elimina una tarea del arreglo según su id
 * @param {number} id
 * @returns {void}
 */
function eliminarTarea(id) {
  tareas = tareas.filter((t) => t.id !== id);
}

/**
 * @description Elimina todas las tareas que ya están completadas
 * @returns {void}
 */
function eliminarCompletadas() {
  tareas = tareas.filter((t) => !t.completada);
}

/**
 * @description R (Read): devuelve las tareas según el filtro elegido
 * @returns {{id: number, texto: string, completada: boolean}[]}
 */
function obtenerTareasFiltradas() {
  if (filtroActual === "pendientes") {
    return tareas.filter((t) => !t.completada);
  }
  if (filtroActual === "completadas") {
    return tareas.filter((t) => t.completada);
  }
  return tareas;
}

// ---------- Funciones de interfaz (manipulan el DOM) ----------

/**
 * @description Crea el elemento <li> de una tarea con su checkbox y botón eliminar
 * @param {{id: number, texto: string, completada: boolean}} tarea
 * @returns {HTMLLIElement}
 */
function crearElementoTarea(tarea) {
  const li = document.createElement("li");
  li.classList.add("tarea");
  if (tarea.completada) {
    li.classList.add("tarea--completada");
  }
  li.dataset.id = tarea.id;

  const check = document.createElement("input");
  check.type = "checkbox";
  check.classList.add("tarea__check");
  check.checked = tarea.completada;
  check.setAttribute("aria-label", "Marcar como completada");

  const texto = document.createElement("span");
  texto.classList.add("tarea__texto");
  texto.textContent = tarea.texto; // textContent: evita insertar HTML del usuario (XSS)

  const btnEliminar = document.createElement("button");
  btnEliminar.classList.add("tarea__eliminar");
  btnEliminar.textContent = "✕";
  btnEliminar.setAttribute("aria-label", "Eliminar tarea");

  li.append(check, texto, btnEliminar);
  return li;
}

/**
 * @description Actualiza el texto del contador de tareas
 * @returns {void}
 */
function actualizarContador() {
  const total = tareas.length;
  const pendientes = tareas.filter((t) => !t.completada).length;

  if (total === 0) {
    contadorTareas.textContent = "No hay tareas cargadas";
  } else {
    contadorTareas.textContent = `${pendientes} pendiente(s) de ${total} tarea(s)`;
  }

  btnLimpiarCompletadas.disabled = !tareas.some((t) => t.completada);
}

/**
 * @description Dibuja la lista de tareas en pantalla a partir del arreglo
 * @returns {void}
 */
function renderizarTareas() {
  listaTareas.textContent = ""; // vacía la lista

  const tareasAMostrar = obtenerTareasFiltradas();

  if (tareasAMostrar.length === 0) {
    const vacia = document.createElement("li");
    vacia.classList.add("tareas__vacia");
    vacia.textContent = tareas.length === 0 ? "Todavía no agregaste tareas 📝" : "No hay tareas en este filtro";
    listaTareas.appendChild(vacia);
  } else {
    for (const tarea of tareasAMostrar) {
      listaTareas.appendChild(crearElementoTarea(tarea));
    }
  }

  actualizarContador();
}

/**
 * @description Muestra un mensaje debajo del formulario
 * @param {string} texto
 * @param {"exito"|"error"} tipo
 * @returns {void}
 */
function mostrarMensaje(texto, tipo) {
  mensajeTarea.textContent = texto;
  mensajeTarea.className = `tareas__mensaje tareas__mensaje--${tipo}`;
  inputTarea.classList.toggle("tareas__input--error", tipo === "error");
}

// ---------- Manejadores de eventos ----------

/**
 * @description Maneja el envío del formulario para agregar una tarea
 * @param {SubmitEvent} event
 * @returns {void}
 */
function manejarEnvioFormulario(event) {
  event.preventDefault(); // evita que el formulario recargue la página

  const texto = inputTarea.value;

  if (!esTareaValida(texto)) {
    mostrarMensaje("El formato ingresado no es el correcto ❌ (no puede estar vacía ni ser solo un número)", "error");
    return;
  }

  agregarTarea(texto);
  mostrarMensaje("Tarea agregada ✅", "exito");
  inputTarea.value = "";
  inputTarea.focus();
  renderizarTareas();
}

/**
 * @description Maneja los clics dentro de la lista (marcar o eliminar). Usa delegación de eventos
 * @param {Event} event
 * @returns {void}
 */
function manejarClicLista(event) {
  const elemento = event.target;
  const li = elemento.closest(".tarea");

  if (!li) {
    return;
  }

  const id = Number(li.dataset.id);

  if (elemento.classList.contains("tarea__check")) {
    alternarTarea(id);
    renderizarTareas();
  } else if (elemento.classList.contains("tarea__eliminar")) {
    eliminarTarea(id);
    mostrarMensaje("Tarea eliminada 🗑️", "exito");
    renderizarTareas();
  }
}

/**
 * @description Cambia el filtro de tareas (todas, pendientes o completadas)
 * @param {Event} event
 * @returns {void}
 */
function manejarFiltro(event) {
  filtroActual = event.target.dataset.filtro;

  botonesFiltro.forEach((boton) => boton.classList.remove("filtro--activo"));
  event.target.classList.add("filtro--activo");

  renderizarTareas();
}

/**
 * @description Borra las tareas completadas
 * @returns {void}
 */
function manejarLimpiarCompletadas() {
  eliminarCompletadas();
  mostrarMensaje("Se borraron las tareas completadas", "exito");
  renderizarTareas();
}

// ---------- Asignación de eventos ----------
formTarea.addEventListener("submit", manejarEnvioFormulario);
listaTareas.addEventListener("click", manejarClicLista);
btnLimpiarCompletadas.addEventListener("click", manejarLimpiarCompletadas);
botonesFiltro.forEach((boton) => boton.addEventListener("click", manejarFiltro));

// Limpia el mensaje de error mientras el usuario escribe
inputTarea.addEventListener("input", () => {
  if (inputTarea.classList.contains("tareas__input--error")) {
    mostrarMensaje("", "exito");
  }
});

// Primera carga de la lista
renderizarTareas();
