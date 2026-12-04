# Trabajo Final - Módulo 2: Introducción a JavaScript

**Diplomatura Full Stack · Ícaro · Curso WEB0426**
**Alumno:** Enrique Alegre
**Profesor:** Fernando Agustín Moyano

**Ver funcionando:** https://henry369369.github.io/portafolio-enrique-alegre/tp-final-modulo-2/

Aplicación web con **dos funcionalidades** hechas con manipulación del DOM, eventos, funciones, arreglos de objetos y clases:

1. **Lista de tareas (CRUD completo):** crear, ver, editar y eliminar tareas con nombre, prioridad y fecha de vencimiento.
2. **Tienda de electrónica con carrito:** catálogo generado desde un arreglo de objetos, filtros por categoría, buscador, carrito con cantidades y total en pesos.

## Cómo abrirla

El proyecto usa **módulos de JavaScript** (`import` / `export`), así que **no funciona abriendo `index.html` con doble clic** (el navegador bloquea los módulos con `file://`). Se puede ver de dos formas:

- Con la extensión **Live Server** de VS Code (clic derecho en `index.html` → *Open with Live Server*).
- Desde el link de **GitHub Pages** de arriba.

## Estructura del proyecto

```
tp-final-modulo-2/
├── index.html               → estructura semántica, navegación y contenedores
├── css/
│   └── styles.css           → estilos, hover, cursor pointer y diseño responsive
├── img/                     → imágenes de los productos (SVG propios)
├── js/
│   ├── app.js               → punto de entrada: importa y conecta los módulos
│   ├── navegacion.js        → resalta la sección elegida en el menú
│   ├── tareas/
│   │   ├── Tarea.js         → modelo (clase Tarea)
│   │   ├── GestorTareas.js  → manager: trabaja con el arreglo de tareas (CRUD)
│   │   └── TareasUI.js      → interfaz: DOM, eventos y creación de elementos
│   └── tienda/
│       ├── Producto.js      → modelo (clase Producto) y formato de pesos
│       ├── productos.js     → datos: arreglo de objetos y carga asíncrona (promesa)
│       ├── Carrito.js       → manager: trabaja con el arreglo del carrito
│       └── TiendaUI.js      → interfaz: tarjetas, filtros, buscador y carrito
└── README.md
```

Las dos funcionalidades siguen la misma organización que el ejemplo de la app de tareas de las clases 21 y 23:

- **Modelo** (`Tarea`, `Producto`): la entidad principal.
- **Manager** (`GestorTareas`, `Carrito`): solo trabaja con los datos; no toca el DOM.
- **Interfaz** (`TareasUI`, `TiendaUI`): solo trabaja con el DOM. Recibe el manager por parámetro en el constructor (**inyección de dependencias**), así el código no queda acoplado.

## Cómo se cumple cada criterio

| Criterio | Dónde y cómo |
| --- | --- |
| **Estructura HTML** | Etiquetas semánticas (`header`, `nav`, `main`, `section`, `article`, `aside`, `footer`, `form`, `label`). Contenedores vacíos (`#listaTareas`, `#productos`, `#listaCarrito`) donde JavaScript inserta los elementos. |
| **CSS** | Variables, Flexbox y Grid. `:hover` y `cursor: pointer` en todos los botones, transiciones, etiquetas de colores por prioridad y diseño adaptable al celular. |
| **Funciones** | Una función o método por responsabilidad, documentados con **JSDoc**. Funciones flecha, *template strings* y desestructuración. |
| **Arreglos y objetos** | `tareas`, `productos` e `items` del carrito son arreglos de objetos ("fuente de la verdad"). Se usan `push`, `find`, `filter`, `map`, `forEach`, `some`, `sort` y `reduce`. |
| **Clases y módulos** | `Tarea`, `GestorTareas`, `TareasUI`, `Producto`, `Carrito` y `TiendaUI`, con `import` / `export`. |
| **Manipulación del DOM** | `getElementById`, `querySelectorAll`, `closest`, `createElement`, `append` / `appendChild`, `textContent` (en lugar de `innerHTML`, para evitar XSS), `setAttribute`, `classList` y `dataset`. |
| **Eventos** | `addEventListener` con `submit`, `click` e `input`. Uso de `event.target`, `preventDefault()` y **delegación de eventos** (un solo listener para toda la lista o el catálogo). |
| **Formularios** | `FormData` con el atributo `name` de cada campo, `required` en los campos y validación propia en JavaScript (el formulario usa `novalidate` para mostrar mensajes propios). |
| **Asincronía** | `obtenerProductos()` devuelve una **promesa** que simula pedir los datos a un servidor; se consume con `async` / `await` y `try` / `catch`, y mientras tanto se muestra "Cargando productos...". |

## Detalle de cada funcionalidad

### Lista de tareas

| CRUD | Método |
| --- | --- |
| Create | `GestorTareas.agregar()` |
| Read | `buscarPorId()`, `obtenerFiltradas()`, `obtenerPendientes()` |
| Update | `editar()` y `alternarCompletada()` |
| Delete | `eliminar()` y `eliminarCompletadas()` |

- Cada tarea tiene nombre, prioridad (alta, media o baja, elegida con un `select`) y fecha de vencimiento (`input type="date"`).
- **Edición:** al tocar ✎, los datos vuelven al formulario y el botón cambia a "Guardar cambios". También se puede cancelar.
- Las tareas se ordenan por vencimiento. Si una tarea pendiente tiene la fecha vencida, se marca como "Vencida".
- Filtros (todas, pendientes y completadas), contador de pendientes y botón para borrar las completadas.
- Validación: el nombre no puede estar vacío ni ser solo un número.

### Tienda con carrito

- Las tarjetas se crean recorriendo el arreglo de productos con `forEach` y `createElement`.
- Los botones de categoría se generan solos a partir de los productos (`new Set` para no repetir).
- Buscador que filtra mientras se escribe (evento `input`).
- Carrito con cantidades (`+`, `−` y quitar), contador de unidades y total en pesos con `Intl.NumberFormat`.
- Controla el stock: no deja agregar más unidades de las disponibles y muestra "Sin stock".
- "Finalizar compra" simula la compra, descuenta el stock y vacía el carrito.

## Historial de commits

Un commit por funcionalidad:

1. Estructura HTML semántica y estilos base
2. Resaltado de la barra de navegación
3. Calculadora básica *(primera versión, reemplazada después)*
4. Lista de tareas *(primera versión)*
5. Galería de imágenes *(primera versión, reemplazada después)*
6. Documentación del proyecto
7. Modelo Tarea y GestorTareas (CRUD con módulos)
8. Interfaz de tareas con prioridad, vencimiento y edición
9. Modelos Producto y Carrito, datos con promesa
10. Tienda con tarjetas, filtros, búsqueda y carrito
11. Quitar calculadora y galería, un solo punto de entrada con módulos
12. Documentación actualizada
