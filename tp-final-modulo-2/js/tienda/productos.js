// =========================================================
// DATOS DE LA TIENDA
// Arreglo de objetos = "fuente de la verdad".
// obtenerProductos() simula una consulta a un servidor
// con una promesa (asincronía, clase 22).
// =========================================================

import { Producto } from "./Producto.js";

const datosProductos = [
  { id: 1, nombre: "Kit Arduino UNO R3", categoria: "Placas", precio: 38500, stock: 5, imagen: "./img/kit-arduino.svg" },
  { id: 2, nombre: "Protoboard 830 puntos", categoria: "Componentes", precio: 6200, stock: 12, imagen: "./img/protoboard.svg" },
  { id: 3, nombre: "Multímetro digital", categoria: "Herramientas", precio: 24900, stock: 4, imagen: "./img/multimetro.svg" },
  { id: 4, nombre: "Soldador tipo lápiz 60 W", categoria: "Herramientas", precio: 15800, stock: 6, imagen: "./img/soldador.svg" },
  { id: 5, nombre: "Servomotor SG90", categoria: "Componentes", precio: 4300, stock: 20, imagen: "./img/servo-sg90.svg" },
  { id: 6, nombre: "Sensor ultrasónico HC-SR04", categoria: "Sensores", precio: 3900, stock: 15, imagen: "./img/sensor-ultrasonico.svg" },
  { id: 7, nombre: "Kit de 100 LEDs surtidos", categoria: "Componentes", precio: 5600, stock: 10, imagen: "./img/kit-leds.svg" },
  { id: 8, nombre: "Fuente 5 V 2 A", categoria: "Placas", precio: 9700, stock: 0, imagen: "./img/fuente-5v.svg" },
];

/**
 * @description Simula pedir los productos a un servidor: espera un momento y devuelve una promesa
 * @param {number} demora Milisegundos de espera
 * @returns {Promise<Producto[]>}
 */
export function obtenerProductos(demora = 600) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (datosProductos.length === 0) {
        reject(new Error("No se encontraron productos"));
        return;
      }
      // map: convierte cada objeto literal en una instancia de Producto
      const productos = datosProductos.map(
        ({ id, nombre, categoria, precio, stock, imagen }) =>
          new Producto(id, nombre, categoria, precio, stock, imagen)
      );
      resolve(productos);
    }, demora);
  });
}
