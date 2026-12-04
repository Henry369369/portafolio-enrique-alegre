// =========================================================
// GESTOR DE TAREAS (manager)
// Es el intermediario entre la interfaz y los datos.
// Trabaja SOLO con el arreglo de tareas (no toca el DOM).
// =========================================================

import { Tarea } from "./Tarea.js";

export class GestorTareas {
  constructor() {
    /** @type {Tarea[]} Arreglo de objetos: la "fuente de la verdad" */
    this.tareas = [];
    this.proximoId = 1;
  }

  /**
   * @description C (Create): crea una tarea y la agrega al arreglo
   * @param {string} nombre
   * @param {"alta"|"media"|"baja"} prioridad
   * @param {string} vencimiento
   * @returns {Tarea} La tarea creada
   */
  agregar(nombre, prioridad, vencimiento) {
    const tarea = new Tarea(this.proximoId, nombre, prioridad, vencimiento);
    this.tareas.push(tarea);
    this.proximoId++;
    return tarea;
  }

  /**
   * @description R (Read): busca una tarea por su id
   * @param {number} id
   * @returns {Tarea|undefined}
   */
  buscarPorId(id) {
    return this.tareas.find((tarea) => tarea.id === id);
  }

  /**
   * @description U (Update): modifica los datos de una tarea existente
   * @param {number} id
   * @param {{nombre: string, prioridad: string, vencimiento: string}} datos
   * @returns {boolean} true si se pudo editar
   */
  editar(id, datos) {
    const tarea = this.buscarPorId(id);
    if (!tarea) {
      return false;
    }
    const { nombre, prioridad, vencimiento } = datos;
    tarea.nombre = nombre;
    tarea.prioridad = prioridad;
    tarea.vencimiento = vencimiento;
    return true;
  }

  /**
   * @description U (Update): marca o desmarca una tarea como completada
   * @param {number} id
   * @returns {void}
   */
  alternarCompletada(id) {
    const tarea = this.buscarPorId(id);
    if (tarea) {
      tarea.alternarCompletada();
    }
  }

  /**
   * @description D (Delete): elimina una tarea por su id
   * @param {number} id
   * @returns {void}
   */
  eliminar(id) {
    this.tareas = this.tareas.filter((tarea) => tarea.id !== id);
  }

  /**
   * @description Elimina todas las tareas completadas
   * @returns {void}
   */
  eliminarCompletadas() {
    this.tareas = this.tareas.filter((tarea) => !tarea.completada);
  }

  /**
   * @description Devuelve las tareas pendientes
   * @returns {Tarea[]}
   */
  obtenerPendientes() {
    return this.tareas.filter((tarea) => !tarea.completada);
  }

  /**
   * @description Devuelve las tareas según el filtro, ordenadas por fecha de vencimiento
   * @param {"todas"|"pendientes"|"completadas"} filtro
   * @returns {Tarea[]}
   */
  obtenerFiltradas(filtro) {
    let resultado = this.tareas;

    if (filtro === "pendientes") {
      resultado = this.obtenerPendientes();
    } else if (filtro === "completadas") {
      resultado = this.tareas.filter((tarea) => tarea.completada);
    }

    // [...resultado] copia el arreglo (spread) para no modificar el original al ordenar
    return [...resultado].sort((a, b) => a.vencimiento.localeCompare(b.vencimiento));
  }
}
