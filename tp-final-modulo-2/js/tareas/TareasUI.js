// =========================================================
// INTERFAZ DE TAREAS (UI)
// Se encarga de todo lo referido al DOM: capturar datos,
// escuchar eventos y crear los elementos en pantalla.
// Recibe el gestor por parámetro (inyección de dependencias).
// =========================================================

const PRIORIDADES = ["alta", "media", "baja"];

/**
 * @description Devuelve la fecha de hoy en formato AAAA-MM-DD (hora local)
 * @returns {string}
 */
const obtenerHoy = () => {
  const fecha = new Date();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
};

export class TareasUI {
  /**
   * @param {import("./GestorTareas.js").GestorTareas} gestor
   */
  constructor(gestor) {
    this.gestor = gestor;
    this.tareaEditando = null; // null = modo agregar; una Tarea = modo edición
    this.filtroActual = "todas";

    // Selección de elementos del DOM (se guardan para no repetir búsquedas)
    this.form = document.getElementById("formTarea");
    this.inputNombre = document.getElementById("nombreTarea");
    this.selectPrioridad = document.getElementById("prioridadTarea");
    this.inputVencimiento = document.getElementById("vencimientoTarea");
    this.btnGuardar = document.getElementById("btnGuardarTarea");
    this.btnCancelar = document.getElementById("btnCancelarEdicion");
    this.mensaje = document.getElementById("mensajeTarea");
    this.lista = document.getElementById("listaTareas");
    this.contador = document.getElementById("contadorTareas");
    this.btnLimpiar = document.getElementById("btnLimpiarCompletadas");
    this.botonesFiltro = document.querySelectorAll(".tareas__filtros .filtro");
  }

  /**
   * @description Asigna los eventos y dibuja la lista por primera vez
   * @returns {void}
   */
  iniciar() {
    this.inputVencimiento.value = obtenerHoy();

    // Arrow functions: mantienen el "this" de la clase dentro de los eventos
    this.form.addEventListener("submit", (event) => this.manejarEnvio(event));
    this.btnCancelar.addEventListener("click", () => this.salirDeEdicion());
    this.lista.addEventListener("click", (event) => this.manejarClicLista(event));
    this.btnLimpiar.addEventListener("click", () => this.manejarLimpiarCompletadas());
    this.botonesFiltro.forEach((boton) =>
      boton.addEventListener("click", (event) => this.manejarFiltro(event))
    );
    this.inputNombre.addEventListener("input", () => {
      this.inputNombre.classList.remove("tareas__input--error");
    });

    this.renderizar();
  }

  // ---------- Formulario ----------

  /**
   * @description Lee los datos del formulario con FormData (usa el atributo name de cada campo)
   * @returns {{nombre: string, prioridad: string, vencimiento: string}}
   */
  leerFormulario() {
    const datos = new FormData(this.form);
    return {
      nombre: datos.get("nombre").trim(),
      prioridad: datos.get("prioridad"),
      vencimiento: datos.get("vencimiento"),
    };
  }

  /**
   * @description Valida los datos de una tarea. Devuelve el mensaje de error o null si está todo bien
   * @param {{nombre: string, prioridad: string, vencimiento: string}} datos
   * @returns {string|null}
   */
  validar({ nombre, prioridad, vencimiento }) {
    if (nombre === "" || !isNaN(nombre)) {
      return "El nombre no puede estar vacío ni ser solo un número ❌";
    }
    if (!PRIORIDADES.includes(prioridad)) {
      return "Elegí una prioridad válida ❌";
    }
    if (!vencimiento) {
      return "Elegí una fecha de vencimiento ❌";
    }
    return null;
  }

  /**
   * @description Maneja el envío del formulario: agrega o guarda los cambios según el modo
   * @param {SubmitEvent} event
   * @returns {void}
   */
  manejarEnvio(event) {
    event.preventDefault(); // evita que se recargue la página

    const datos = this.leerFormulario();
    const error = this.validar(datos);

    if (error) {
      this.mostrarMensaje(error, "error");
      this.inputNombre.classList.add("tareas__input--error");
      this.inputNombre.focus();
      return;
    }

    if (this.tareaEditando) {
      this.gestor.editar(this.tareaEditando.id, datos);
      this.mostrarMensaje("Cambios guardados ✅", "exito");
      this.salirDeEdicion();
    } else {
      this.gestor.agregar(datos.nombre, datos.prioridad, datos.vencimiento);
      this.mostrarMensaje("Tarea agregada ✅", "exito");
      this.limpiarFormulario();
    }

    this.renderizar();
  }

  /**
   * @description Vacía el formulario y deja la fecha de hoy
   * @returns {void}
   */
  limpiarFormulario() {
    this.form.reset();
    this.inputVencimiento.value = obtenerHoy();
    this.inputNombre.focus();
  }

  /**
   * @description Pasa a modo edición: carga los datos de la tarea en el formulario
   * @param {import("./Tarea.js").Tarea} tarea
   * @returns {void}
   */
  cargarParaEdicion(tarea) {
    this.tareaEditando = tarea;
    this.inputNombre.value = tarea.nombre;
    this.selectPrioridad.value = tarea.prioridad;
    this.inputVencimiento.value = tarea.vencimiento;

    this.btnGuardar.textContent = "Guardar cambios";
    this.btnCancelar.classList.remove("oculto-visual");
    this.form.classList.add("tareas__form--editando");
    this.mostrarMensaje(`Editando: "${tarea.nombre}"`, "info");
    this.inputNombre.focus();
    this.renderizar();
  }

  /**
   * @description Vuelve al modo agregar
   * @returns {void}
   */
  salirDeEdicion() {
    this.tareaEditando = null;
    this.btnGuardar.textContent = "Agregar tarea";
    this.btnCancelar.classList.add("oculto-visual");
    this.form.classList.remove("tareas__form--editando");
    this.limpiarFormulario();
    this.renderizar();
  }

  /**
   * @description Muestra un mensaje debajo del formulario
   * @param {string} texto
   * @param {"exito"|"error"|"info"} tipo
   * @returns {void}
   */
  mostrarMensaje(texto, tipo) {
    this.mensaje.textContent = texto;
    this.mensaje.className = `tareas__mensaje tareas__mensaje--${tipo}`;
  }

  // ---------- Eventos de la lista ----------

  /**
   * @description Maneja los clics de la lista con delegación de eventos (un solo listener)
   * @param {Event} event
   * @returns {void}
   */
  manejarClicLista(event) {
    const elemento = event.target;
    const item = elemento.closest(".tarea");
    if (!item) {
      return;
    }

    const id = Number(item.dataset.id);
    const accion = elemento.dataset.accion;

    if (accion === "completar") {
      this.gestor.alternarCompletada(id);
      this.renderizar();
    } else if (accion === "editar") {
      this.cargarParaEdicion(this.gestor.buscarPorId(id));
    } else if (accion === "eliminar") {
      if (this.tareaEditando && this.tareaEditando.id === id) {
        this.salirDeEdicion();
      }
      this.gestor.eliminar(id);
      this.mostrarMensaje("Tarea eliminada 🗑️", "exito");
      this.renderizar();
    }
  }

  /**
   * @description Cambia el filtro de tareas
   * @param {Event} event
   * @returns {void}
   */
  manejarFiltro(event) {
    this.filtroActual = event.target.dataset.filtro;
    this.botonesFiltro.forEach((boton) => boton.classList.remove("filtro--activo"));
    event.target.classList.add("filtro--activo");
    this.renderizar();
  }

  /**
   * @description Borra las tareas completadas
   * @returns {void}
   */
  manejarLimpiarCompletadas() {
    this.gestor.eliminarCompletadas();
    this.mostrarMensaje("Se borraron las tareas completadas", "exito");
    this.renderizar();
  }

  // ---------- Creación de elementos (createElement) ----------

  /**
   * @description Crea un botón de acción para una tarea
   * @param {string} texto
   * @param {string} accion
   * @param {string} etiqueta Texto para lectores de pantalla
   * @returns {HTMLButtonElement}
   */
  crearBoton(texto, accion, etiqueta) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.classList.add("tarea__boton", `tarea__boton--${accion}`);
    boton.dataset.accion = accion;
    boton.textContent = texto;
    boton.setAttribute("aria-label", etiqueta);
    return boton;
  }

  /**
   * @description Crea el bloque con el nombre, la prioridad y el vencimiento
   * @param {import("./Tarea.js").Tarea} tarea
   * @returns {HTMLDivElement}
   */
  crearInfo(tarea) {
    const info = document.createElement("div");
    info.classList.add("tarea__info");

    const nombre = document.createElement("span");
    nombre.classList.add("tarea__texto");
    nombre.textContent = tarea.nombre; // textContent: evita insertar HTML (XSS)

    const detalles = document.createElement("div");
    detalles.classList.add("tarea__detalles");

    const prioridad = document.createElement("span");
    prioridad.classList.add("etiqueta", `etiqueta--${tarea.prioridad}`);
    prioridad.textContent = `Prioridad ${tarea.prioridad}`;

    const vence = document.createElement("span");
    vence.classList.add("tarea__vence");
    vence.textContent = `Vence: ${tarea.vencimientoFormateado()}`;

    detalles.append(prioridad, vence);

    if (tarea.estaVencida(obtenerHoy())) {
      const vencida = document.createElement("span");
      vencida.classList.add("etiqueta", "etiqueta--vencida");
      vencida.textContent = "Vencida";
      detalles.appendChild(vencida);
    }

    info.append(nombre, detalles);
    return info;
  }

  /**
   * @description Crea el elemento <li> completo de una tarea
   * @param {import("./Tarea.js").Tarea} tarea
   * @returns {HTMLLIElement}
   */
  crearItem(tarea) {
    const item = document.createElement("li");
    item.classList.add("tarea", `tarea--${tarea.prioridad}`);
    item.dataset.id = tarea.id;

    if (tarea.completada) {
      item.classList.add("tarea--completada");
    }
    if (this.tareaEditando && this.tareaEditando.id === tarea.id) {
      item.classList.add("tarea--editando");
    }

    const check = document.createElement("input");
    check.type = "checkbox";
    check.classList.add("tarea__check");
    check.dataset.accion = "completar";
    check.checked = tarea.completada;
    check.setAttribute("aria-label", "Marcar como completada");

    const botones = document.createElement("div");
    botones.classList.add("tarea__botones");
    botones.append(
      this.crearBoton("✎", "editar", "Editar tarea"),
      this.crearBoton("✕", "eliminar", "Eliminar tarea")
    );

    item.append(check, this.crearInfo(tarea), botones);
    return item;
  }

  // ---------- Dibujar en pantalla ----------

  /**
   * @description Actualiza el contador de pendientes y el botón de borrar completadas
   * @returns {void}
   */
  actualizarContador() {
    const total = this.gestor.tareas.length;
    const pendientes = this.gestor.obtenerPendientes().length;

    this.contador.textContent =
      total === 0 ? "No hay tareas cargadas" : `${pendientes} pendiente(s) de ${total} tarea(s)`;

    this.btnLimpiar.disabled = !this.gestor.tareas.some((tarea) => tarea.completada);
  }

  /**
   * @description Dibuja la lista a partir del arreglo de tareas (siempre desde la fuente de la verdad)
   * @returns {void}
   */
  renderizar() {
    this.lista.textContent = ""; // vacía la lista antes de volver a dibujarla

    const tareas = this.gestor.obtenerFiltradas(this.filtroActual);

    if (tareas.length === 0) {
      const vacia = document.createElement("li");
      vacia.classList.add("tareas__vacia");
      vacia.textContent =
        this.gestor.tareas.length === 0 ? "Todavía no agregaste tareas 📝" : "No hay tareas en este filtro";
      this.lista.appendChild(vacia);
    } else {
      tareas.forEach((tarea) => this.lista.appendChild(this.crearItem(tarea)));
    }

    this.actualizarContador();
  }
}
