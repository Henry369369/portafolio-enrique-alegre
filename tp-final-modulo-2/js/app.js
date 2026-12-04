// =========================================================
// PUNTO DE ENTRADA DE LA APLICACIÓN
// Importa los módulos y los conecta entre sí
// =========================================================

import { GestorTareas } from "./tareas/GestorTareas.js";
import { TareasUI } from "./tareas/TareasUI.js";

/**
 * @description Inicia la aplicación
 * @returns {void}
 */
function main() {
  // Lista de tareas: el gestor (datos) se "inyecta" en la interfaz (DOM)
  const gestorTareas = new GestorTareas();
  const tareasUI = new TareasUI(gestorTareas);
  tareasUI.iniciar();
}

main();
