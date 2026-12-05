# Trabajo Final — Módulo 2: Introducción a JavaScript

**Diplomatura en Desarrollo Web Full Stack · Ícaro · Comisión WEB0426**
**Alumno:** Enrique Alegre, Analista en Sistemas
**Docente:** Prof. Fernando Agustín Moyano

**Despliegue (GitHub Pages):** https://henry369369.github.io/portafolio-enrique-alegre/tp-final-modulo-2/

---

## 1. Descripción general

Aplicación web *client-side* desarrollada en HTML5, CSS3 y JavaScript (ES6+), sin frameworks ni dependencias externas. Implementa dos módulos funcionales independientes:

1. **Gestor de tareas:** CRUD completo sobre la entidad `Tarea`, con los atributos prioridad y fecha de vencimiento, filtrado, ordenamiento y edición en línea.
2. **Tienda con carrito de compras:** catálogo renderizado dinámicamente desde una colección de objetos, con filtrado por categoría, búsqueda incremental, control de stock y cálculo del importe total en pesos argentinos (ARS).

El objetivo del trabajo es aplicar la manipulación del DOM y el manejo de eventos sobre una arquitectura modular, con separación de responsabilidades entre datos, lógica de negocio y presentación.

## 2. Requisitos de ejecución

El proyecto usa **módulos ECMAScript** (`<script type="module">`, `import` / `export`). Por la política de seguridad de los navegadores (CORS), los módulos no se cargan con el protocolo `file://`, así que la aplicación **debe servirse por HTTP**:

- **Entorno de desarrollo:** extensión *Live Server* de Visual Studio Code (clic derecho sobre `index.html` → *Open with Live Server*).
- **Producción:** el despliegue de GitHub Pages indicado arriba.

No requiere instalación, compilación ni gestor de paquetes.

## 3. Arquitectura

Cada módulo funcional se organiza en **tres capas**, siguiendo el esquema que se trabajó en clase con la aplicación de tareas de referencia (clases 21 y 23):

| Capa | Responsabilidad | Tareas | Tienda |
| --- | --- | --- | --- |
| **Modelo** | Representa la entidad y su comportamiento propio | `Tarea` | `Producto` |
| **Gestor** (*manager*) | Lógica de negocio sobre la colección. No accede al DOM | `GestorTareas` | `Carrito` |
| **Interfaz** (*UI*) | Captura de entradas, manejo de eventos y renderizado. No contiene reglas de negocio | `TareasUI` | `TiendaUI` |

**Decisiones de diseño:**

- **Inyección de dependencias:** cada clase de interfaz recibe su gestor como parámetro del constructor (`new TareasUI(gestorTareas)`). Así se reduce el acoplamiento entre capas y cada componente puede probarse o reemplazarse por separado.
- **Fuente única de verdad:** el estado vive en arreglos de objetos (`gestor.tareas`, `tienda.productos`, `carrito.items`). La vista nunca se modifica de forma parcial: después de cada operación se vacía el contenedor y se vuelve a renderizar a partir del estado. Esto garantiza que lo que se ve coincida siempre con los datos.
- **Punto de entrada único:** `app.js` instancia y conecta los componentes. El HTML referencia un solo script.
- **Delegación de eventos:** en lugar de asignar un *listener* a cada elemento generado, se registra uno solo en el contenedor padre y se identifica la acción mediante `event.target.closest()` y atributos `data-*`. Así se evita volver a registrar *listeners* en cada renderizado.

## 4. Estructura del proyecto

```
tp-final-modulo-2/
├── index.html                 Estructura semántica, navegación y contenedores de renderizado
├── css/
│   └── styles.css             Variables CSS, Flexbox/Grid, estados interactivos y media queries
├── img/                       Recursos gráficos del catálogo (SVG)
├── js/
│   ├── app.js                 Punto de entrada: composición e inicialización de componentes
│   ├── navegacion.js          Estado activo del menú de navegación
│   ├── tareas/
│   │   ├── Tarea.js           Modelo: atributos, cambio de estado, vencimiento, formato de fecha
│   │   ├── GestorTareas.js    Gestor: operaciones CRUD, filtrado y ordenamiento
│   │   └── TareasUI.js        Interfaz: formulario, edición, renderizado y eventos
│   └── tienda/
│       ├── Producto.js        Modelo y utilidad de formato de moneda (Intl.NumberFormat)
│       ├── productos.js       Datos del catálogo y simulación de carga asíncrona (Promise)
│       ├── Carrito.js         Gestor: ítems, cantidades, validación de stock y totales
│       └── TiendaUI.js        Interfaz: catálogo, filtros, búsqueda y carrito
└── README.md
```

## 5. Funcionalidades

### 5.1 Gestor de tareas

| Operación CRUD | Método | Detalle |
| --- | --- | --- |
| **Create** | `GestorTareas.agregar()` | Instancia un objeto `Tarea` con un identificador autoincremental y lo agrega a la colección |
| **Read** | `buscarPorId()`, `obtenerFiltradas()`, `obtenerPendientes()` | Búsqueda con `find`, filtrado con `filter` y ordenamiento por vencimiento con `sort` sobre una copia del arreglo (*spread*), sin modificar el original |
| **Update** | `editar()`, `alternarCompletada()` | Modificación de los atributos y cambio de estado pendiente/completada |
| **Delete** | `eliminar()`, `eliminarCompletadas()` | Eliminación con `filter`, que devuelve un arreglo nuevo |

- **Captura de datos:** con la API `FormData`, a partir del atributo `name` de cada control (`input text`, `select` y `input date`).
- **Validación:** se hace del lado del cliente en JavaScript. El nombre no puede estar vacío ni ser solo numérico, la prioridad debe pertenecer al dominio permitido (`alta`, `media` o `baja`) y la fecha es obligatoria. El formulario usa `novalidate` para mostrar mensajes propios en lugar de la validación nativa del navegador.
- **Edición:** el formulario funciona en dos modos, alta y edición. En modo edición se precargan los valores de la tarea, cambia el texto del botón a "Guardar cambios" y se habilita la opción de cancelar. El modo activo se guarda en la propiedad `tareaEditando`.
- **Vencimiento:** las fechas se comparan como cadenas ISO 8601 (`AAAA-MM-DD`), que se ordenan correctamente en forma lexicográfica. La fecha actual se calcula en hora local para evitar el desfase de zona horaria de `toISOString()`.
- **Indicadores:** contador de tareas pendientes, etiqueta de prioridad con código de color, marca de tarea vencida y filtros (todas, pendientes y completadas).

### 5.2 Tienda con carrito de compras

- **Carga asíncrona:** `obtenerProductos()` devuelve una `Promise` que simula la latencia de una petición a un servidor con `setTimeout`. Se consume con `async` / `await` dentro de un bloque `try` / `catch`, y mientras dura la carga se muestra un estado de "Cargando productos...". Los datos se transforman en instancias de `Producto` con `map`.
- **Renderizado del catálogo:** las tarjetas se generan iterando la colección con `forEach` y `document.createElement`.
- **Filtros dinámicos:** las categorías se obtienen de los propios datos, eliminando duplicados con `new Set()`, y se combinan con una búsqueda incremental que reacciona al evento `input`.
- **Carrito:** cada ítem se guarda con la estructura `{ producto, cantidad }`. Permite incrementar, decrementar y eliminar ítems, y vaciar el carrito. La cantidad total y el importe se calculan con `reduce`.
- **Reglas de negocio:** no se puede agregar al carrito más unidades que el stock disponible, y los productos sin stock quedan deshabilitados. Al finalizar la compra (simulada) se descuenta el stock y se vacía el carrito.
- **Formato monetario:** `Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" })`.

## 6. Cumplimiento de los criterios de evaluación

| Criterio | Implementación |
| --- | --- |
| **Estructura HTML** | Marcado semántico (`header`, `nav`, `main`, `section`, `article`, `aside`, `footer`, `form`, `label`) y contenedores vacíos que se completan en tiempo de ejecución. Atributos de accesibilidad (`aria-label`, `aria-live`). |
| **Estilos CSS** | Propiedades personalizadas (variables CSS), maquetación con Flexbox y CSS Grid, estados `:hover` y `:disabled`, `cursor: pointer` en los elementos interactivos, transiciones y diseño *responsive* con *media queries*. |
| **Funciones** | Funciones y métodos con una sola responsabilidad, documentados con JSDoc (`@description`, `@param`, `@returns`). Funciones flecha, *template literals*, desestructuración y parámetros por defecto. |
| **Arreglos y objetos** | Colecciones de objetos como fuente de verdad. Métodos de orden superior: `map`, `filter`, `find`, `forEach`, `some`, `sort` y `reduce`. |
| **Programación orientada a objetos** | Seis clases con encapsulamiento de datos y comportamiento, organizadas en módulos ES (`import` / `export`). |
| **Manipulación del DOM** | Selección (`getElementById`, `querySelectorAll`, `closest`), creación (`createElement`), inserción (`append`, `appendChild`), atributos (`setAttribute`, `dataset`) y clases (`classList`). Se usa `textContent` en lugar de `innerHTML` para evitar la inyección de HTML (XSS) con datos que ingresa el usuario. |
| **Eventos** | `addEventListener` con los eventos `submit`, `click` e `input`; uso del objeto `event` (`target`), `preventDefault()` y delegación de eventos. |
| **Asincronía** | `Promise`, `async` / `await` y manejo de errores con `try` / `catch`. |

## 7. Limitaciones y posibles mejoras

- **Persistencia:** el estado se guarda en memoria y se pierde al recargar la página. Una mejora natural es persistirlo con `localStorage` (serializando con `JSON.stringify` / `JSON.parse`) o con una API REST cuando se trabaje el backend.
- **Origen de los datos:** el catálogo se simula de forma local. La función `obtenerProductos()` ya es asíncrona, así que podría reemplazarse por una llamada `fetch` a un servicio real sin modificar la capa de interfaz.
- **Pruebas:** al estar separadas en capas, la lógica de negocio (`GestorTareas`, `Carrito`) puede cubrirse con pruebas unitarias sin necesidad de un navegador.

## 8. Control de versiones

El historial sigue el criterio de **commits atómicos**: un commit por funcionalidad, con mensajes descriptivos.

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
13. Documentación técnica del proyecto
