// =========================================================
// CARRITO DE COMPRAS (manager)
// Trabaja solo con datos: un arreglo de objetos { producto, cantidad }
// =========================================================

export class Carrito {
  constructor() {
    /** @type {{producto: import("./Producto.js").Producto, cantidad: number}[]} */
    this.items = [];
  }

  /**
   * @description Busca el ítem del carrito que corresponde a un producto
   * @param {number} idProducto
   * @returns {{producto: object, cantidad: number}|undefined}
   */
  buscarItem(idProducto) {
    return this.items.find((item) => item.producto.id === idProducto);
  }

  /**
   * @description Agrega una unidad de un producto, sin superar el stock
   * @param {import("./Producto.js").Producto} producto
   * @returns {boolean} false si no hay más stock
   */
  agregar(producto) {
    const item = this.buscarItem(producto.id);
    const cantidadActual = item ? item.cantidad : 0;

    if (cantidadActual >= producto.stock) {
      return false;
    }

    if (item) {
      item.cantidad++;
    } else {
      this.items.push({ producto, cantidad: 1 });
    }
    return true;
  }

  /**
   * @description Resta una unidad. Si llega a 0, saca el producto del carrito
   * @param {number} idProducto
   * @returns {void}
   */
  quitarUno(idProducto) {
    const item = this.buscarItem(idProducto);
    if (!item) {
      return;
    }
    item.cantidad--;
    if (item.cantidad === 0) {
      this.eliminar(idProducto);
    }
  }

  /**
   * @description Saca un producto del carrito, con todas sus unidades
   * @param {number} idProducto
   * @returns {void}
   */
  eliminar(idProducto) {
    this.items = this.items.filter((item) => item.producto.id !== idProducto);
  }

  /**
   * @description Vacía el carrito
   * @returns {void}
   */
  vaciar() {
    this.items = [];
  }

  /**
   * @description Cantidad total de unidades en el carrito
   * @returns {number}
   */
  cantidadTotal() {
    return this.items.reduce((acumulado, item) => acumulado + item.cantidad, 0);
  }

  /**
   * @description Importe total en pesos
   * @returns {number}
   */
  total() {
    return this.items.reduce((acumulado, item) => acumulado + item.producto.precio * item.cantidad, 0);
  }
}
