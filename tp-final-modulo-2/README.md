# Trabajo Final - Módulo 2: Introducción a JavaScript

**Diplomatura Full Stack · Ícaro · Curso WEB0426**
**Alumno:** Enrique Alegre
**Profesor:** Fernando Agustín Moyano

Aplicación web interactiva con **tres funcionalidades** (la consigna pide al menos dos):

1. **Calculadora básica:** suma, resta, multiplicación y división. Se usa con los botones o con el teclado.
2. **Lista de tareas:** agregar, marcar como completada, eliminar, filtrar y borrar las completadas.
3. **Galería de imágenes:** al hacer clic en una miniatura se ve la imagen en tamaño completo; también tiene flechas de anterior y siguiente.

## Cómo abrirla

Abrir `index.html` con el navegador (o con la extensión Live Server de VS Code). No necesita instalar nada ni conexión a internet: las imágenes están en la carpeta `img`.

## Estructura del proyecto

```
TP-Final-Modulo2-Enrique-Alegre/
├── index.html          → estructura semántica y barra de navegación
├── css/
│   └── styles.css      → estilos, transiciones, hover y diseño responsive
├── js/
│   ├── navegacion.js   → resalta la sección elegida en el menú
│   ├── calculadora.js  → lógica de la calculadora
│   ├── tareas.js       → lógica de la lista de tareas (CRUD)
│   └── galeria.js      → lógica de la galería
├── img/                → imágenes de la galería
└── README.md
```

Cada archivo JS tiene **una sola responsabilidad**, como se vio en clase.

## Cómo se cumple cada requisito

| Requisito | Dónde y cómo |
| --- | --- |
| **HTML semántico** | `header`, `nav`, `main`, `section`, `article`, `figure`, `figcaption`, `footer`, `form` y `label`. |
| **Barra de navegación** | `nav` con enlaces ancla a `#calculadora`, `#tareas` y `#galeria`; queda fija arriba (`position: sticky`). |
| **Estilos CSS** | Variables CSS, Flexbox (encabezado, formulario, tareas) y Grid (teclado de la calculadora y miniaturas). |
| **Transiciones y hover** | Botones que se elevan, teclas que se achican al presionarlas, tareas que se desplazan, miniaturas que se iluminan, flechas que aparecen en la galería, cambio de imagen con fundido y animación al agregar una tarea. |
| **Selectores del DOM** | `getElementById`, `querySelector`, `querySelectorAll` y `closest`. |
| **Modificar contenido y estilo** | `textContent`, `setAttribute`, `classList.add/remove/toggle`, `createElement` y `append`. |
| **Eventos** | `addEventListener` con `click`, `submit`, `input` y `keydown`. Se usa el objeto `event` (`event.target`, `event.key`) y `preventDefault()`. |
| **Funciones** | Funciones declaradas y flecha, documentadas con **JSDoc**. La calculadora usa `operar(a, b, operacion)`, que recibe otra función como parámetro. |
| **Arreglos** | `tareas` (arreglo de objetos) e `imagenes` (arreglo de objetos), con `push`, `find`, `filter`, `some` y `forEach`. |
| **Objetos** | El estado de la calculadora y el objeto `operaciones`, que relaciona cada símbolo con su función. |
| **ES6+** | `let` y `const`, funciones flecha, *template strings* y desestructuración. |

## Detalles de cada funcionalidad

### Calculadora
- Una función por operación (`sumar`, `restar`, `multiplicar`, `dividir`) y `operar()`, que recibe la operación como parámetro.
- Si se divide por 0 se muestra un mensaje de error.
- Permite encadenar operaciones (`5 + 3 × 2` primero calcula `5 + 3`).
- Botones extra: `C` (limpiar), `⌫` (borrar el último dígito) y `±` (cambiar el signo).
- Redondea para evitar resultados como `0.1 + 0.2 = 0.30000000000000004`.
- Teclado: números, `+ - * /`, `Enter` o `=`, `Backspace` y `Escape`. No se activa mientras se escribe en el campo de tareas.

### Lista de tareas
Sigue el esquema **CRUD** visto en clase, con la *tarea* como entidad principal:

| CRUD | Función |
| --- | --- |
| Create | `agregarTarea()` |
| Read | `obtenerTareasFiltradas()` y `renderizarTareas()` |
| Update | `alternarTarea()` (completada o pendiente) |
| Delete | `eliminarTarea()` y `eliminarCompletadas()` |

- Validación igual que en la clase de funciones: no puede estar vacía ni ser solo un número (`trim()` e `isNaN()`).
- El texto se inserta con `textContent` (no con `innerHTML`) para evitar inyectar HTML (riesgo de XSS).
- Contador de tareas pendientes y filtros: Todas, Pendientes y Completadas.
- **Delegación de eventos:** un solo `addEventListener` en la lista maneja los clics de todas las tareas.

### Galería
- Las miniaturas se crean con JavaScript recorriendo el arreglo `imagenes`.
- Al hacer clic se cambia el `src` de la imagen principal con `setAttribute` y se marca la miniatura activa.
- Flechas de anterior y siguiente que dan la vuelta al llegar al final.

## Commits sugeridos (un commit por funcionalidad)

```bash
git init
git add index.html css/styles.css
git commit -m "Agregar estructura HTML semántica y estilos base"
git add js/navegacion.js
git commit -m "Agregar resaltado de la barra de navegación"
git add js/calculadora.js
git commit -m "Agregar calculadora básica"
git add js/tareas.js
git commit -m "Agregar lista de tareas"
git add js/galeria.js img/
git commit -m "Agregar galería de imágenes"
git add README.md
git commit -m "Agregar documentación del proyecto"
```
