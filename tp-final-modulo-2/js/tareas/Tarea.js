// =========================================================
// MODELO: Tarea
// Representa a la entidad principal de la aplicación de tareas
// =========================================================

export class Tarea {
  /**
   * @description Crea una tarea nueva (siempre empieza como pendiente)
   * @param {number} id
   * @param {string} nombre
   * @param {"alta"|"media"|"baja"} prioridad
   * @param {string} vencimiento Fecha en formato AAAA-MM-DD
   */
  constructor(id, nombre, prioridad, vencimiento) {
    this.id = id;
    this.nombre = nombre;
    this.prioridad = prioridad;
    this.vencimiento = vencimiento;
    this.completada = false;
  }

  /**
   * @description Cambia la tarea de pendiente a completada y viceversa
   * @returns {void}
   */
  alternarCompletada() {
    this.completada = !this.completada;
  }

  /**
   * @description Indica si la tarea está vencida (fecha anterior a hoy y sin completar)
   * @param {string} hoy Fecha de hoy en formato AAAA-MM-DD
   * @returns {boolean}
   */
  estaVencida(hoy) {
    return !this.completada && this.vencimiento < hoy;
  }

  /**
   * @description Devuelve la fecha de vencimiento en formato DD/MM/AAAA
   * @returns {string}
   */
  vencimientoFormateado() {
    const [anio, mes, dia] = this.vencimiento.split("-"); // desestructuración
    return `${dia}/${mes}/${anio}`;
  }
}
