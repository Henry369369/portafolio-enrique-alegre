// =========================================================
// INTERFAZ DE LA TIENDA (UI)
// Crea las tarjetas de productos y el carrito con createElement
// y maneja los eventos. Recibe el carrito por parámetro.
// =========================================================

import { obtenerProductos } from "./productos.js";
import { formatearPesos } from "./Producto.js";

export class TiendaUI {
  /**
   * @param {import("./Carrito.js").Carrito} carrito
   */
  constructor(carrito) {
    this.carrito = carrito;
    /** @type {import("./Producto.js").Producto[]} */
    this.productos = [];
    this.categoriaActual = "Todas";
    this.textoBusqueda = "";

    // Selección de elementos del DOM
    this.estado = document.getElementById("estadoTienda");
    this.contenedorFiltros = document.getElementById("filtrosTienda");
    this.inputBuscar = document.getElementById("buscarProducto");
    this.contenedorProductos = document.getElementById("productos");
    this.listaCarrito = document.getElementById("listaCarrito");
    this.cantidadCarrito = document.getElementById("cantidadCarrito");
    this.totalCarrito = document.getElementById("totalCarrito");
    this.btnVaciar = document.getElementById("btnVaciarCarrito");
    this.btnFinalizar = document.getElementById("btnFinalizarCompra");
    this.mensaje = document.getElementById("mensajeTienda");
  }

  /**
   * @description Asigna los eventos y carga los productos
   * @returns {Promise<void>}
   */
  async iniciar() {
    // Delegación de eventos: un listener para todas las tarjetas y otro para el carrito
    this.contenedorProductos.addEventListener("click", (event) => this.manejarClicProductos(event));
    this.listaCarrito.addEventListener("click", (event) => this.manejarClicCarrito(event));
    this.contenedorFiltros.addEventListener("click", (event) => this.manejarFiltro(event));
    this.inputBuscar.addEventListener("input", (event) => {
      this.textoBusqueda = event.target.value.trim().toLowerCase();
      this.renderizarProductos();
    });
    this.btnVaciar.addEventListener("click", () => this.manejarVaciar());
    this.btnFinalizar.addEventListener("click", () => this.manejarFinalizar());

    this.renderizarCarrito();
    await this.cargarProductos();
  }

  /**
   * @description Pide los productos (asíncrono) y maneja el posible error con try/catch
   * @returns {Promise<void>}
   */
  async cargarProductos() {
    this.mostrarEstado("Cargando productos...");
    try {
      this.productos = await obtenerProductos();
      this.mostrarEstado("");
      this.crearFiltros();
      this.renderizarProductos();
    } catch (error) {
      this.mostrarEstado(`No se pudieron cargar los productos: ${error.message}`);
    }
  }

  // ---------- Mensajes ----------

  /**
   * @param {string} texto
   * @returns {void}
   */
  mostrarEstado(texto) {
    this.estado.textContent = texto;
    this.estado.hidden = texto === "";
  }

  /**
   * @param {string} texto
   * @param {"exito"|"error"} tipo
   * @returns {void}
   */
  mostrarMensaje(texto, tipo) {
    this.mensaje.textContent = texto;
    this.mensaje.className = `tienda__mensaje tienda__mensaje--${tipo}`;
  }

  // ---------- Filtros ----------

  /**
   * @description Crea un botón por cada categoría (sin repetir) a partir de los productos
   * @returns {void}
   */
  crearFiltros() {
    // new Set elimina las categorías repetidas; el spread lo vuelve a convertir en arreglo
    const categorias = ["Todas", ...new Set(this.productos.map((producto) => producto.categoria))];

    this.contenedorFiltros.textContent = "";
    categorias.forEach((categoria) => {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.classList.add("filtro");
      if (categoria === this.categoriaActual) {
        boton.classList.add("filtro--activo");
      }
      boton.dataset.categoria = categoria;
      boton.textContent = categoria;
      this.contenedorFiltros.appendChild(boton);
    });
  }

  /**
   * @param {Event} event
   * @returns {void}
   */
  manejarFiltro(event) {
    const boton = event.target.closest(".filtro");
    if (!boton) {
      return;
    }
    this.categoriaActual = boton.dataset.categoria;
    this.contenedorFiltros
      .querySelectorAll(".filtro")
      .forEach((b) => b.classList.toggle("filtro--activo", b === boton));
    this.renderizarProductos();
  }

  /**
   * @description Devuelve los productos según la categoría y el texto buscado
   * @returns {import("./Producto.js").Producto[]}
   */
  obtenerProductosFiltrados() {
    return this.productos.filter((producto) => {
      const coincideCategoria =
        this.categoriaActual === "Todas" || producto.categoria === this.categoriaActual;
      const coincideTexto = producto.nombre.toLowerCase().includes(this.textoBusqueda);
      return coincideCategoria && coincideTexto;
    });
  }

  // ---------- Tarjetas de productos ----------

  /**
   * @description Crea la tarjeta de un producto
   * @param {import("./Producto.js").Producto} producto
   * @returns {HTMLElement}
   */
  crearTarjeta(producto) {
    const tarjeta = document.createElement("article");
    tarjeta.classList.add("producto");
    tarjeta.dataset.id = producto.id;

    const imagen = document.createElement("img");
    imagen.setAttribute("src", producto.imagen);
    imagen.setAttribute("alt", producto.nombre);
    imagen.classList.add("producto__imagen");

    const categoria = document.createElement("span");
    categoria.classList.add("producto__categoria");
    categoria.textContent = producto.categoria;

    const nombre = document.createElement("h3");
    nombre.classList.add("producto__nombre");
    nombre.textContent = producto.nombre;

    const precio = document.createElement("p");
    precio.classList.add("producto__precio");
    precio.textContent = formatearPesos(producto.precio);

    const item = this.carrito.buscarItem(producto.id);
    const enCarrito = item ? item.cantidad : 0;
    const disponibles = producto.stock - enCarrito;

    const stock = document.createElement("p");
    stock.classList.add("producto__stock");
    stock.textContent = producto.stock === 0 ? "Sin stock" : `Disponibles: ${disponibles}`;

    const boton = document.createElement("button");
    boton.type = "button";
    boton.classList.add("boton", "producto__boton");
    boton.dataset.accion = "agregar";
    boton.textContent = producto.stock === 0 ? "Sin stock" : "Agregar al carrito";
    boton.disabled = disponibles <= 0;
    if (producto.stock > 0 && disponibles <= 0) {
      boton.textContent = "Máximo en el carrito";
    }

    tarjeta.append(imagen, categoria, nombre, precio, stock, boton);
    return tarjeta;
  }

  /**
   * @description Dibuja las tarjetas a partir del arreglo de productos
   * @returns {void}
   */
  renderizarProductos() {
    this.contenedorProductos.textContent = "";
    const productos = this.obtenerProductosFiltrados();

    if (productos.length === 0 && this.productos.length > 0) {
      const vacio = document.createElement("p");
      vacio.classList.add("tienda__vacia");
      vacio.textContent = "No hay productos que coincidan con la búsqueda";
      this.contenedorProductos.appendChild(vacio);
      return;
    }

    productos.forEach((producto) => this.contenedorProductos.appendChild(this.crearTarjeta(producto)));
  }

  /**
   * @param {Event} event
   * @returns {void}
   */
  manejarClicProductos(event) {
    const boton = event.target.closest('[data-accion="agregar"]');
    if (!boton) {
      return;
    }
    const id = Number(boton.closest(".producto").dataset.id);
    const producto = this.productos.find((p) => p.id === id);

    if (this.carrito.agregar(producto)) {
      this.mostrarMensaje(`Agregaste "${producto.nombre}" al carrito 🛒`, "exito");
    } else {
      this.mostrarMensaje(`No hay más stock de "${producto.nombre}"`, "error");
    }
    this.actualizarVista();
  }

  // ---------- Carrito ----------

  /**
   * @description Crea la fila de un producto dentro del carrito
   * @param {{producto: import("./Producto.js").Producto, cantidad: number}} item
   * @returns {HTMLLIElement}
   */
  crearItemCarrito({ producto, cantidad }) {
    const li = document.createElement("li");
    li.classList.add("carrito__item");
    li.dataset.id = producto.id;

    const info = document.createElement("div");
    info.classList.add("carrito__info");

    const nombre = document.createElement("span");
    nombre.classList.add("carrito__nombre");
    nombre.textContent = producto.nombre;

    const detalle = document.createElement("span");
    detalle.classList.add("carrito__detalle");
    detalle.textContent = `${cantidad} × ${formatearPesos(producto.precio)} = ${formatearPesos(producto.precio * cantidad)}`;

    info.append(nombre, detalle);

    const controles = document.createElement("div");
    controles.classList.add("carrito__controles");

    const crearControl = (texto, accion, etiqueta) => {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.classList.add("carrito__boton", `carrito__boton--${accion}`);
      boton.dataset.accion = accion;
      boton.textContent = texto;
      boton.setAttribute("aria-label", etiqueta);
      return boton;
    };

    const btnSumar = crearControl("+", "sumar", "Sumar una unidad");
    btnSumar.disabled = cantidad >= producto.stock;

    controles.append(
      crearControl("−", "restar", "Restar una unidad"),
      btnSumar,
      crearControl("✕", "eliminar", "Quitar del carrito")
    );

    li.append(info, controles);
    return li;
  }

  /**
   * @description Dibuja el carrito, la cantidad de unidades y el total
   * @returns {void}
   */
  renderizarCarrito() {
    this.listaCarrito.textContent = "";

    if (this.carrito.items.length === 0) {
      const vacio = document.createElement("li");
      vacio.classList.add("carrito__vacio");
      vacio.textContent = "Tu carrito está vacío";
      this.listaCarrito.appendChild(vacio);
    } else {
      this.carrito.items.forEach((item) => this.listaCarrito.appendChild(this.crearItemCarrito(item)));
    }

    this.cantidadCarrito.textContent = this.carrito.cantidadTotal();
    this.totalCarrito.textContent = formatearPesos(this.carrito.total());
    const vacio = this.carrito.items.length === 0;
    this.btnVaciar.disabled = vacio;
    this.btnFinalizar.disabled = vacio;
  }

  /**
   * @description Vuelve a dibujar tarjetas y carrito (el stock disponible depende del carrito)
   * @returns {void}
   */
  actualizarVista() {
    this.renderizarProductos();
    this.renderizarCarrito();
  }

  /**
   * @param {Event} event
   * @returns {void}
   */
  manejarClicCarrito(event) {
    const boton = event.target.closest("[data-accion]");
    if (!boton) {
      return;
    }
    const id = Number(boton.closest(".carrito__item").dataset.id);

    switch (boton.dataset.accion) {
      case "sumar": {
        const producto = this.productos.find((p) => p.id === id);
        this.carrito.agregar(producto);
        break;
      }
      case "restar":
        this.carrito.quitarUno(id);
        break;
      case "eliminar":
        this.carrito.eliminar(id);
        this.mostrarMensaje("Producto quitado del carrito", "exito");
        break;
    }
    this.actualizarVista();
  }

  /**
   * @returns {void}
   */
  manejarVaciar() {
    this.carrito.vaciar();
    this.mostrarMensaje("Vaciaste el carrito", "exito");
    this.actualizarVista();
  }

  /**
   * @description Simula la compra: descuenta el stock de cada producto y vacía el carrito
   * @returns {void}
   */
  manejarFinalizar() {
    if (this.carrito.items.length === 0) {
      return;
    }
    const total = formatearPesos(this.carrito.total());

    this.carrito.items.forEach(({ producto, cantidad }) => {
      producto.stock -= cantidad;
    });

    this.carrito.vaciar();
    this.mostrarMensaje(`¡Gracias por tu compra! Total pagado: ${total} (compra simulada)`, "exito");
    this.actualizarVista();
  }
}
