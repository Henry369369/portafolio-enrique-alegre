// =========================================================
// CALCULADORA BÁSICA
// Entrada: botones o teclado → Proceso: operar() → Salida: pantalla
// =========================================================

// ---------- Operaciones (una función por responsabilidad) ----------

/**
 * @description Suma dos números
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
const sumar = (a, b) => a + b;

/**
 * @description Resta dos números
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
const restar = (a, b) => a - b;

/**
 * @description Multiplica dos números
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
const multiplicar = (a, b) => a * b;

/**
 * @description Divide dos números. Si el divisor es 0 retorna un mensaje de error
 * @param {number} a
 * @param {number} b
 * @returns {number|string}
 */
const dividir = (a, b) => {
  if (b === 0) {
    return "Error: no se puede dividir por 0";
  }
  return a / b;
};

/**
 * @description Aplica una operación a dos números (función que recibe otra función)
 * @param {number} a
 * @param {number} b
 * @param {Function} operacion
 * @returns {number|string}
 */
function operar(a, b, operacion) {
  return operacion(a, b);
}

// Objeto que relaciona cada símbolo con su función
const operaciones = {
  "+": sumar,
  "-": restar,
  "*": multiplicar,
  "/": dividir,
};

// Símbolos que se muestran en la pantalla
const simbolos = { "+": "+", "-": "−", "*": "×", "/": "÷" };

// ---------- Estado de la calculadora ----------
const estado = {
  valorActual: "0",
  valorAnterior: null,
  operador: null,
  reiniciarPantalla: false,
};

// ---------- Selección de elementos del DOM ----------
const pantalla = document.getElementById("pantalla");
const operacionAnterior = document.getElementById("operacionAnterior");
const teclado = document.querySelector(".calculadora__teclado");
const botonesOperador = document.querySelectorAll(".tecla--operador");

// ---------- Funciones de la calculadora ----------

/**
 * @description Muestra el estado actual en la pantalla de la calculadora
 * @returns {void}
 */
function actualizarPantalla() {
  pantalla.textContent = estado.valorActual;

  if (estado.operador !== null) {
    operacionAnterior.textContent = `${estado.valorAnterior} ${simbolos[estado.operador]}`;
  }

  // Marca visualmente el operador elegido
  botonesOperador.forEach((boton) => {
    boton.classList.toggle(
      "tecla--operador-activo",
      boton.dataset.operador === estado.operador && estado.reiniciarPantalla
    );
  });
}

/**
 * @description Agrega un número (o el punto decimal) a la pantalla
 * @param {string} numero
 * @returns {void}
 */
function agregarNumero(numero) {
  if (estado.reiniciarPantalla) {
    estado.valorActual = "0";
    estado.reiniciarPantalla = false;
    pantalla.classList.remove("calculadora__actual--error");
  }

  // Evita cargar dos puntos decimales
  if (numero === "." && estado.valorActual.includes(".")) {
    return;
  }

  // Limita la cantidad de dígitos
  if (estado.valorActual.length >= 15) {
    return;
  }

  if (estado.valorActual === "0" && numero !== ".") {
    estado.valorActual = numero;
  } else {
    estado.valorActual += numero;
  }

  actualizarPantalla();
}

/**
 * @description Guarda el operador elegido. Si ya había una operación pendiente, la resuelve primero
 * @param {string} operador
 * @returns {void}
 */
function elegirOperador(operador) {
  if (pantalla.classList.contains("calculadora__actual--error")) {
    return;
  }

  // Permite encadenar operaciones: 5 + 3 × ... calcula 5 + 3 primero
  if (estado.operador !== null && !estado.reiniciarPantalla) {
    calcular();
    if (pantalla.classList.contains("calculadora__actual--error")) {
      return;
    }
  }

  estado.valorAnterior = estado.valorActual;
  estado.operador = operador;
  estado.reiniciarPantalla = true;
  actualizarPantalla();
}

/**
 * @description Resuelve la operación pendiente y muestra el resultado
 * @returns {void}
 */
function calcular() {
  // Si falta el operador o el segundo número, no hace nada
  if (estado.operador === null || estado.reiniciarPantalla) {
    return;
  }

  const a = Number(estado.valorAnterior);
  const b = Number(estado.valorActual);
  const resultado = operar(a, b, operaciones[estado.operador]);

  operacionAnterior.textContent = `${estado.valorAnterior} ${simbolos[estado.operador]} ${estado.valorActual} =`;

  if (typeof resultado === "string") {
    // Caso de error (división por 0)
    pantalla.textContent = resultado;
    pantalla.classList.add("calculadora__actual--error");
    estado.valorActual = "0";
  } else {
    // Redondeo para evitar resultados como 0.1 + 0.2 = 0.30000000000000004
    estado.valorActual = String(parseFloat(resultado.toFixed(10)));
    pantalla.textContent = estado.valorActual;
  }

  estado.valorAnterior = null;
  estado.operador = null;
  estado.reiniciarPantalla = true;
  botonesOperador.forEach((boton) => boton.classList.remove("tecla--operador-activo"));
}

/**
 * @description Vuelve la calculadora a su estado inicial
 * @returns {void}
 */
function limpiar() {
  estado.valorActual = "0";
  estado.valorAnterior = null;
  estado.operador = null;
  estado.reiniciarPantalla = false;
  operacionAnterior.textContent = "";
  pantalla.classList.remove("calculadora__actual--error");
  actualizarPantalla();
}

/**
 * @description Borra el último dígito ingresado
 * @returns {void}
 */
function borrarUltimo() {
  if (estado.reiniciarPantalla) {
    return;
  }
  estado.valorActual = estado.valorActual.length > 1 ? estado.valorActual.slice(0, -1) : "0";
  actualizarPantalla();
}

/**
 * @description Cambia el signo del número que está en pantalla
 * @returns {void}
 */
function cambiarSigno() {
  if (estado.valorActual === "0" || pantalla.classList.contains("calculadora__actual--error")) {
    return;
  }
  estado.valorActual = String(Number(estado.valorActual) * -1);
  actualizarPantalla();
}

// ---------- Eventos ----------

/**
 * @description Maneja los clics en el teclado de la calculadora (un solo listener para todos los botones)
 * @param {Event} event
 * @returns {void}
 */
function manejarClicTeclado(event) {
  const boton = event.target;

  if (!boton.classList.contains("tecla")) {
    return;
  }

  const { numero, operador, accion } = boton.dataset; // desestructuración

  if (numero !== undefined) {
    agregarNumero(numero);
  } else if (operador !== undefined) {
    elegirOperador(operador);
  } else {
    switch (accion) {
      case "calcular":
        calcular();
        break;
      case "limpiar":
        limpiar();
        break;
      case "borrar":
        borrarUltimo();
        break;
      case "signo":
        cambiarSigno();
        break;
    }
  }
}

/**
 * @description Permite usar la calculadora desde el teclado de la computadora
 * @param {KeyboardEvent} event
 * @returns {void}
 */
function manejarTeclaFisica(event) {
  // Si el usuario está escribiendo en un input (ej: lista de tareas), no se usa la calculadora
  if (event.target.tagName === "INPUT") {
    return;
  }

  const tecla = event.key;

  if (/^[0-9]$/.test(tecla)) {
    agregarNumero(tecla);
  } else if (tecla === "." || tecla === ",") {
    agregarNumero(".");
  } else if (operaciones[tecla]) {
    event.preventDefault();
    elegirOperador(tecla);
  } else if (tecla === "Enter" || tecla === "=") {
    event.preventDefault();
    calcular();
  } else if (tecla === "Backspace") {
    borrarUltimo();
  } else if (tecla === "Escape") {
    limpiar();
  }
}

teclado.addEventListener("click", manejarClicTeclado);
document.addEventListener("keydown", manejarTeclaFisica);
