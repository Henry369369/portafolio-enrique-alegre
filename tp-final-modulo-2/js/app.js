// =========================================================
// PUNTO DE ENTRADA DE LA APLICACIÓN
// Importa los módulos y los conecta entre sí
// =========================================================

import { iniciarNavegacion } from "./navegacion.js";
import { GestorTareas } from "./tareas/GestorTareas.js";
import { TareasUI } from "./tareas/TareasUI.js";
import { Carrito } from "./tienda/Carrito.js";
import { TiendaUI } from "./tienda/TiendaUI.js";

/**
 * @description Inicia la aplicación
 * @returns {void}
 */
function main() {
  iniciarNavegacion();

  // Lista de tareas: el gestor (datos) se "inyecta" en la interfaz (DOM)
  const gestorTareas = new GestorTareas();
  const tareasUI = new TareasUI(gestorTareas);
  tareasUI.iniciar();

  // Tienda: el carrito (datos) se "inyecta" en la interfaz (DOM)
  const carrito = new Carrito();
  const tiendaUI = new TiendaUI(carrito);
  tiendaUI.iniciar();
}

main();
