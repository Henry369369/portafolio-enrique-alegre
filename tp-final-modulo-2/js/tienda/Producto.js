// =========================================================
// MODELO: Producto
// =========================================================

export class Producto {
  /**
   * @param {number} id
   * @param {string} nombre
   * @param {string} categoria
   * @param {number} precio Precio en pesos argentinos
   * @param {number} stock Unidades disponibles
   * @param {string} imagen Ruta de la imagen
   */
  constructor(id, nombre, categoria, precio, stock, imagen) {
    this.id = id;
    this.nombre = nombre;
    this.categoria = categoria;
    this.precio = precio;
    this.stock = stock;
    this.imagen = imagen;
  }
}

/**
 * @description Da formato de pesos argentinos a un número (ej: 12500 → "$ 12.500,00")
 * @param {number} valor
 * @returns {string}
 */
export const formatearPesos = (valor) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" }).format(valor);
