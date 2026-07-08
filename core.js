/**
 * ============================================================
 * CORE.JS – NÚCLEO DE DATOS DEL SISTEMA INDUSTRIAL INTEGRADO
 * ============================================================
 * Responsabilidades:
 *   1. Definir la estructura unificada de datos (DEFAULT_DATA)
 *   2. Gestionar la carga y guardado en localStorage
 *   3. Proveer getters y setters para todas las entidades
 *   4. Funciones de cálculo (stock, precios, producción)
 *   5. Migración automática de datos desde versiones anteriores
 *   6. Disparar eventos de actualización para sincronización entre pestañas
 *   7. Incluir nuevos campos: sueldoBaseDiario, descuentoPorAusencia, foto
 *   8. Sincronización automática con Firebase (NUEVO)
 * ============================================================
 */

'use strict';

// ============================================================
// 1. CONSTANTES Y CLAVES DE ALMACENAMIENTO
// ============================================================

const STORAGE_KEY = 'sistema_integrado_data';
const STORAGE_VERSION = '2.0';

// ============================================================
// 2. DATOS PREDETERMINADOS (ESTRUCTURA UNIFICADA)
// ============================================================

const DEFAULT_DATA = {
    version: STORAGE_VERSION,

    // ---------- CONFIGURACIÓN GENERAL ----------
    config: {
        empresa: {
            nombre: 'MULTISERVICIOS PLÁSTICO EL TUY',
            rif: 'J-12345678-9',
            direccion: 'Santa Teresa del Tuy, Edo. Miranda',
            telefono: '(0212) 123-4567',
            logo: null
        },
        precios: {
            diaNormal: 10,
            diaFinSemana: 12,
            horaExtra: 1.5,

            compraGlobal: {
                plastico: { gabera: 0, toboColor: 0, toboBlanco: 0, sopBlanco: 0, sopMixto: 0, pp: 0, tanque: 0, carboya: 0, basura: 0 },
                pelicula: { blanca: 0.30, color: 0.25 },
                cartonNacional: { carton: 0.10, archivo: 0.05 },
                cartonImportado: { carton: 0.12, archivo: 0.06 }
            },
            ventaGlobal: {
                plastico: { ppColor: 0, ppNegro: 0, sopColor: 0, sopBlanco: 0, toboColor: 0, gavera: 0, toboBlanco: 0 },
                pelicula: { aguaPanela: 0.50, peletizado: 0.60 },
                cartonNacional: { kg: 0.15 },
                cartonImportado: { cajaGrande: 5.00, cajaPequena: 3.00 }
            },
            precioKiloPlastico: 0.10,
            precioKiloPelicula: 0.09,
            precioKiloCartonNacional: 0.08,
            precioKiloCartonImportado: 0.12
        },
        mantenimiento: {
            aceiteKm: 5000,
            frenosKm: 15000,
            neumaticosKm: 30000
        },
        cargos: [
            'Operador', 'Ayudante', 'Operadora', 'Jefe de Almacén',
            'Servicio Plástico', 'Servicio Película', 'Operador Cartón Importado',
            'Asistente Administrativo', 'Albañil', 'Cocinera', 'Seguridad',
            'Mecánico', 'Administrativo', 'Gerente de Operaciones', 'Chofer'
        ],
        departamentos: [
            'plastico', 'pelicula', 'carton-nacional', 'carton-importado',
            'transporte', 'administracion'
        ],
        actionTypes: ['Aceite', 'Frenos', 'Neumáticos', 'Correctivo'],
        routesKm: {
            'LA GUAIRA': 120, 'CARACAS': 80, 'GUARENAS': 110, 'OCUMARE': 40,
            'CHARALLAVE': 30, 'SANTA LUCIA': 50, 'BOTE BASURA': 20, 'CUA': 45,
            'VICTORIA': 190, 'MARACAY': 240, 'GUACARA': 300, 'VALENCIA': 320, 'TUCUYITO': 350
        },
        rutas: {
            procedencias: [
                { id: 'p1', name: 'LA GUAIRA', price: 150, commission: 20, km: 120 },
                { id: 'p2', name: 'CARACAS', price: 150, commission: 20, km: 80 },
                { id: 'p3', name: 'GUARENAS', price: 200, commission: 25, km: 110 },
                { id: 'p4', name: 'OCUMARE', price: 70, commission: 7, km: 40 },
                { id: 'p5', name: 'CHARALLAVE', price: 70, commission: 7, km: 30 },
                { id: 'p6', name: 'SANTA LUCIA', price: 70, commission: 7, km: 50 },
                { id: 'p7', name: 'BOTE BASURA', price: 70, commission: 7, km: 20 },
                { id: 'p8', name: 'CUA', price: 70, commission: 7, km: 45 }
            ],
            destinos: [
                { id: 'd1', name: 'VICTORIA', price: 300, commission: 30, km: 190 },
                { id: 'd2', name: 'MARACAY', price: 300, commission: 30, km: 240 },
                { id: 'd3', name: 'GUACARA', price: 300, commission: 30, km: 300 },
                { id: 'd4', name: 'VALENCIA', price: 300, commission: 30, km: 320 },
                { id: 'd5', name: 'TUCUYITO', price: 320, commission: 35, km: 350 }
            ]
        },
        sueldosBaseDiarios: {
            'plastico': 10,
            'pelicula': 10,
            'carton-nacional': 10,
            'carton-importado': 10,
            'transporte': 10,
            'administracion': 10
        },
        descuentoPorAusencia: 10
    },

    // ---------- EMPLEADOS (35+ con todos los campos) ----------
    empleados: [
        // ===== PLÁSTICO (12) =====
        { id: 'emp_1', cedula: '19.829.095', nombres: 'Oscar', apellidos: 'Sanchez', edad: 38, tieneHijos: true, cantidadHijos: 2, direccion: 'Santa Teresa, Paraiso, calle Veno, c/0', fechaIngreso: '2026-01-01', telefono: '0412-7202088', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Ayudante', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_2', cedula: '18.129.842', nombres: 'Oscar Eduardo', apellidos: 'Rojas Gonzales', edad: 49, tieneHijos: true, cantidadHijos: 1, direccion: 'Cua, San Miguel, Calle 9, Casa 13', fechaIngreso: '2026-01-01', telefono: '', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Operador', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_3', cedula: '26.227.939', nombres: 'Oriana Atamayo', apellidos: 'Larez', edad: 28, tieneHijos: true, cantidadHijos: 1, direccion: 'Santa Teresa, Paraiso, calle Milan, s/n', fechaIngreso: '2026-01-01', telefono: '0412-7609908', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Operadora', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_4', cedula: '14.838.872', nombres: 'Jose Gregorio', apellidos: 'Ramos', edad: 49, tieneHijos: true, cantidadHijos: 2, direccion: 'Santa Teresa, Paraiso, V. Fatima, c/Vzla', fechaIngreso: '2026-06-30', telefono: '', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Ayudante', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_5', cedula: '27.446.862', nombres: 'Andy Brayan', apellidos: 'Gonzales Cisnero', edad: 28, tieneHijos: true, cantidadHijos: 1, direccion: 'Santa Teresa, Paraiso, calle Veno, c/52', fechaIngreso: '2026-06-30', telefono: '0412-5811865', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Operador', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_6', cedula: '17.686.242', nombres: 'Yonis Leonardo', apellidos: 'Alvarez', edad: 45, tieneHijos: true, cantidadHijos: 4, direccion: 'Santa Teresa, Paz Castillo, B. Vista 46', fechaIngreso: '2026-01-01', telefono: '0414-2534156', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Ayudante', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_7', cedula: '21.151.793', nombres: 'Marcos Antonio', apellidos: 'Serrano Fagunde', edad: 32, tieneHijos: true, cantidadHijos: 4, direccion: 'Santa Teresa, Paraiso del Tuy, c/Piscina', fechaIngreso: '2026-01-01', telefono: '', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Operador', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_8', cedula: '25.227.734', nombres: 'Marvin Jose', apellidos: 'Fajardo', edad: 28, tieneHijos: true, cantidadHijos: 2, direccion: 'Mopia 3, calle 9, casa 01', fechaIngreso: '2026-01-01', telefono: '0414-9073452', alergias: '', enfermedades: 'Asma', limitaciones: '', cargo: 'Operador', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_9', cedula: '27.498.466', nombres: 'Abraham Antonio', apellidos: 'Torrealba Berroteran', edad: 27, tieneHijos: true, cantidadHijos: 2, direccion: 'Paraiso del Tuy, calle Miranda, casa 30', fechaIngreso: '2026-01-01', telefono: '0414-2296501', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Operador', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_10', cedula: '31.191.921', nombres: 'Susej Alexandra', apellidos: 'Tovar Espinoza', edad: 22, tieneHijos: true, cantidadHijos: 1, direccion: 'Calle Venus, s/n', fechaIngreso: '2026-01-01', telefono: '0412-3620006', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Servicio Plástico', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_11', cedula: '14.839.786', nombres: 'Maryorit Rosalba', apellidos: 'Tovar Machado', edad: 48, tieneHijos: true, cantidadHijos: 2, direccion: 'Paraiso, calle Venus, s/n', fechaIngreso: '2026-01-01', telefono: '0412-2452969', alergias: 'Penicilina', enfermedades: '', limitaciones: '', cargo: 'Servicio Plástico', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_12', cedula: '29.534.070', nombres: 'Franyelis Karolay', apellidos: 'Carrasquel', edad: 24, tieneHijos: true, cantidadHijos: 1, direccion: 'Calle Venus, casa 02', fechaIngreso: '2026-01-01', telefono: '0414-3662824', alergias: '', enfermedades: 'Problemas de audición', limitaciones: '', cargo: 'Servicio Plástico', departamento: 'plastico', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },

        // ===== CARTÓN NACIONAL (7) =====
        { id: 'emp_13', cedula: '30.256.435', nombres: 'Juan Carlos', apellidos: 'Gonzales Sosa', edad: 26, tieneHijos: true, cantidadHijos: 3, direccion: 'Santa Teresa, Mopia sector 3, casa 42', fechaIngreso: '2026-01-01', telefono: '', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Operador', departamento: 'carton-nacional', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_14', cedula: '32.410.215', nombres: 'Jhoneiker Javier', apellidos: 'Sanchez Lopez', edad: 19, tieneHijos: true, cantidadHijos: 2, direccion: 'Santa Teresa, Mopia sector 3', fechaIngreso: '2026-01-01', telefono: '0424-4660014', alergias: 'Diclofenac', enfermedades: 'Asma', limitaciones: '', cargo: 'Operador', departamento: 'carton-nacional', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_15', cedula: '14.907.137', nombres: 'Jose Gregorio', apellidos: 'Zerpa', edad: 48, tieneHijos: true, cantidadHijos: 1, direccion: 'Santa Teresa, Mopia sector 1, casa 4', fechaIngreso: '2026-01-01', telefono: '0424-1229381', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Ayudante', departamento: 'carton-nacional', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_16', cedula: '13.218.983', nombres: 'Jose Luis', apellidos: 'Torrealba Herrera', edad: 59, tieneHijos: true, cantidadHijos: 2, direccion: 'Santa Lucia, Paz Castillo, J. Vicente', fechaIngreso: '2026-01-01', telefono: '', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Ayudante', departamento: 'carton-nacional', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_17', cedula: '25.741.861', nombres: 'Jose Daniel', apellidos: 'Reyes Perez', edad: 30, tieneHijos: true, cantidadHijos: 2, direccion: 'Santa Teresa, S. Vicente de Paula, Copei', fechaIngreso: '2026-01-01', telefono: '0422-0252827', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Ayudante', departamento: 'carton-nacional', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_18', cedula: '5.994.932', nombres: 'Jhony', apellidos: 'Gil', edad: 69, tieneHijos: true, cantidadHijos: 2, direccion: 'Santa Teresa, J. Gregorio II, Lamedero 8', fechaIngreso: '2026-01-01', telefono: '0412-0184052', alergias: 'Polvo', enfermedades: '', limitaciones: '', cargo: 'Jefe de Almacén', departamento: 'carton-nacional', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 250, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_19', cedula: '28.117.071', nombres: 'Javier', apellidos: 'Ramirez Angel', edad: 27, tieneHijos: false, cantidadHijos: 0, direccion: 'Santa Teresa, Paraiso, c/Guaicaipuro 9', fechaIngreso: '2026-02-28', telefono: '0412-7547126', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Operador', departamento: 'carton-nacional', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },

        // ===== CARTÓN IMPORTADO (2) =====
        { id: 'emp_20', cedula: '27.694.517', nombres: 'Jeison Jose', apellidos: 'Acosta', edad: 28, tieneHijos: true, cantidadHijos: 1, direccion: 'Santa Teresa, calle Veno, casa 2', fechaIngreso: '2026-01-01', telefono: '0412-7202088', alergias: '', enfermedades: 'Sordera (hipoacusia)', limitaciones: '', cargo: 'Operador', departamento: 'carton-importado', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_21', cedula: '34.123.489', nombres: 'Luis Carlos', apellidos: 'Aybar Coita', edad: 18, tieneHijos: false, cantidadHijos: 0, direccion: 'V. del Fatima, calle Venezuela, casa 07', fechaIngreso: '2026-01-28', telefono: '', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Operador Cartón Importado', departamento: 'carton-importado', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },

        // ===== PELÍCULA (7) =====
        { id: 'emp_22', cedula: '19.685.630', nombres: 'Frangery', apellidos: 'Manaure', edad: 37, tieneHijos: true, cantidadHijos: 2, direccion: 'S.F. de Yare, Colinas, Torre 37, p4-6', fechaIngreso: '2026-01-01', telefono: '0424-1900249', alergias: '', enfermedades: 'Hipertensión arterial', limitaciones: '', cargo: 'Asistente Administrativo', departamento: 'pelicula', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_23', cedula: '18.131.601', nombres: 'Robert Jesus', apellidos: 'Cartaya Freites', edad: 42, tieneHijos: true, cantidadHijos: 4, direccion: 'Santa Teresa, B. La Tortuga, calle 6', fechaIngreso: '2026-01-01', telefono: '0412-5780024', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Operador', departamento: 'pelicula', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_24', cedula: '23.658.371', nombres: 'Ismael', apellidos: 'Colon', edad: 33, tieneHijos: true, cantidadHijos: 1, direccion: '', fechaIngreso: '2026-01-01', telefono: '0412-3678133', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Servicio Película', departamento: 'pelicula', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_25', cedula: '23.615.918', nombres: 'Maritza', apellidos: 'Marin Corrales', edad: 30, tieneHijos: false, cantidadHijos: 0, direccion: 'S. Vicente de Paulo, calle principal', fechaIngreso: '2026-01-01', telefono: '0416-0604594', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Servicio Película', departamento: 'pelicula', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_26', cedula: 'SIN-CED-001', nombres: 'Maria Gabriela', apellidos: 'Rodrigez Pedroza', edad: 18, tieneHijos: false, cantidadHijos: 0, direccion: 'La Piscina, Montelupo, calle principal', fechaIngreso: '2026-01-01', telefono: '0412-8517994', alergias: 'Pescado', enfermedades: '', limitaciones: '', cargo: 'Servicio Película', departamento: 'pelicula', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_27', cedula: '27.283.703', nombres: 'Yurimar', apellidos: 'Mendez Ruiz', edad: 26, tieneHijos: true, cantidadHijos: 3, direccion: 'La Piscina, calle Lisboa, s/n', fechaIngreso: '2026-01-01', telefono: '0416-8022823', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Servicio Película', departamento: 'pelicula', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_28', cedula: '21.409.368', nombres: 'Yudelkys Bethania', apellidos: 'Mendez Ruiz', edad: 32, tieneHijos: true, cantidadHijos: 2, direccion: 'San Vicente, calle Paranochoa, s/n', fechaIngreso: '2026-01-01', telefono: '0416-2012418', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Servicio Película', departamento: 'pelicula', estado: 'activo', tipoPago: 'kilo', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },

        // ===== ADMINISTRACIÓN (3 empleados que NO son transporte) =====
        { id: 'emp_29', cedula: '6.409.911', nombres: 'Miguel Angel', apellidos: 'Revete Meneses', edad: 65, tieneHijos: true, cantidadHijos: 2, direccion: 'Ocumare, Betania IV, Apto 2, piso 2D', fechaIngreso: '2026-01-01', telefono: '0412-3735913', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Albañil', departamento: 'administracion', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 150, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_30', cedula: '12.975.489', nombres: 'Julia', apellidos: 'Guzman Alavarez', edad: 53, tieneHijos: false, cantidadHijos: 0, direccion: 'Santa Teresa, Paraiso del Tuy, V. Fatima', fechaIngreso: '2026-01-01', telefono: '0412-2351131', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Cocinera', departamento: 'administracion', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 120, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_31', cedula: '10.887.371', nombres: 'Elio Jose', apellidos: 'Gomez Vilera', edad: 55, tieneHijos: true, cantidadHijos: 5, direccion: 'La Tortuga, calle 20, casa 83', fechaIngreso: '2026-01-01', telefono: '', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Seguridad', departamento: 'administracion', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 100, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },

        // ===== TRANSPORTE (Mecánicos + Choferes) =====
        // Mecánicos (2)
        { id: 'emp_32', cedula: '15.892.284', nombres: 'Carlos Eduardo', apellidos: 'Ventri Rios', edad: 45, tieneHijos: true, cantidadHijos: 3, direccion: 'Santa Teresa, El Loro, calle principal', fechaIngreso: '2026-01-01', telefono: '0424-1534303', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Mecánico', departamento: 'transporte', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 180, sueldoSemanalTransporte: 180, tipoTransporte: 'mecanico', diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_35', cedula: '26.919.915', nombres: 'Jose Alberto', apellidos: 'Manaure Gonzalez', edad: 27, tieneHijos: false, cantidadHijos: 0, direccion: 'Las Brisas del Tuy, calle 2, casa 18', fechaIngreso: '2026-01-01', telefono: '0412-8240226', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Mecánico', departamento: 'transporte', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 180, sueldoSemanalTransporte: 180, tipoTransporte: 'mecanico', diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },

        // Choferes (4)
        { id: 'emp_36', cedula: '6.996.296', nombres: 'Victor', apellidos: 'Rios', edad: 52, tieneHijos: true, cantidadHijos: 2, direccion: 'Santa Teresa, Centro', fechaIngreso: '2025-01-15', telefono: '0412-1234567', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Chofer', departamento: 'transporte', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 200, tipoTransporte: 'chofer', diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_37', cedula: '12.345.678', nombres: 'Miguel', apellidos: 'Mendoza', edad: 48, tieneHijos: true, cantidadHijos: 3, direccion: 'Santa Teresa, Paraiso', fechaIngreso: '2025-03-01', telefono: '0414-7654321', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Chofer', departamento: 'transporte', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 200, tipoTransporte: 'chofer', diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_38', cedula: '23.456.789', nombres: 'Jose Alberto', apellidos: 'Manaure', edad: 30, tieneHijos: true, cantidadHijos: 1, direccion: 'Santa Teresa, Mopia', fechaIngreso: '2025-05-01', telefono: '0424-9876543', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Chofer', departamento: 'transporte', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 200, tipoTransporte: 'chofer', diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_39', cedula: '34.567.890', nombres: 'Carlos', apellidos: 'Beltri', edad: 42, tieneHijos: true, cantidadHijos: 2, direccion: 'Santa Lucia', fechaIngreso: '2025-06-15', telefono: '0416-5556667', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Chofer', departamento: 'transporte', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 0, sueldoSemanalTransporte: 200, tipoTransporte: 'chofer', diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },

        // ADMINISTRACIÓN (2 empleados adicionales que estaban en administracion)
        { id: 'emp_33', cedula: '22.530.378', nombres: 'Zarahit Abigail', apellidos: 'Tovar Carranza', edad: 33, tieneHijos: true, cantidadHijos: 1, direccion: 'Jardin del Paraiso, calle Milan', fechaIngreso: '2026-01-01', telefono: '0412-5489216', alergias: '', enfermedades: '', limitaciones: 'Discapacidad (tipo no especificado)', cargo: 'Administrativo', departamento: 'administracion', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 160, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null },
        { id: 'emp_34', cedula: '19.685.625', nombres: 'Franklim Charbel', apellidos: 'Manaure Aponte', edad: 34, tieneHijos: true, cantidadHijos: 1, direccion: 'Jardin del Paraiso, calle Milan', fechaIngreso: '2026-01-01', telefono: '0412-2587379', alergias: '', enfermedades: '', limitaciones: '', cargo: 'Gerente de Operaciones', departamento: 'administracion', estado: 'activo', tipoPago: 'dias', sueldoSemanal: 0, precioKgIndividual: null, sueldoSemanalIndividual: 250, sueldoSemanalTransporte: 0, tipoTransporte: null, diasTrabajados: 0, horasExtras: 0, ausencias: 0, descuentosManuales: 0, bonos: 0, kilos: 0, diasLV: 0, diasSD: 0, comisiones: 0, descuento: 0, motivo: '', incluir: true, foto: null, sueldoBaseDiario: null, descuentoPorAusencia: null }
    ],

    // ---------- VEHÍCULOS ----------
    vehiculos: [
        { id: 'v1', name: 'DINA TOYOTA', placa: 'A52AJ2W', photo: null },
        { id: 'v2', name: 'GNC C60', placa: '88FABR', photo: null },
        { id: 'v3', name: 'F-750', placa: 'A63AX1S', photo: null },
        { id: 'v4', name: 'C70', placa: 'A22DGK7', photo: null },
        { id: 'v5', name: 'FBR', placa: '88PAAF', photo: null }
    ],

    // ---------- VIAJES (Fletes) ----------
    viajes: [],

    // ---------- MANTENIMIENTOS ----------
    mantenimientos: [],

    // ---------- PRODUCCIÓN (Recepción y Despacho) ----------
    produccion: {
        reception: {
            plastico: [],
            pelicula: [],
            'carton-nacional': [],
            'carton-importado': []
        },
        dispatch: {
            plastico: [],
            pelicula: [],
            'carton-nacional': [],
            'carton-importado': []
        }
    },

    // ---------- KILOS POR EMPLEADO Y SEMANA ----------
    kilosData: {},

    // ---------- CLIENTES ----------
    clientes: [],

    // ---------- NÓMINAS GUARDADAS ----------
    nominas: [],

    // ---------- CARNET (Configuración) ----------
    carnet: {
        logo: null,
        fondo: null,
        widthCm: 8.6,
        heightCm: 13.8,
        logoSize: 80,
        photoSize: 120
    }
};

// ============================================================
// 3. GESTOR DE DATOS (CARGA Y GUARDADO)
// ============================================================

let appData = {};

/**
 * Carga los datos desde localStorage o crea la estructura por defecto
 * @returns {Object} appData
 */
function cargarDatosCore() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            appData = JSON.parse(stored);

            // Asegurar que todas las propiedades existan
            if (!appData.version) appData.version = STORAGE_VERSION;
            if (!appData.config) appData.config = DEFAULT_DATA.config;
            if (!appData.empleados) appData.empleados = DEFAULT_DATA.empleados;
            if (!appData.vehiculos) appData.vehiculos = DEFAULT_DATA.vehiculos;
            if (!appData.viajes) appData.viajes = [];
            if (!appData.mantenimientos) appData.mantenimientos = [];
            if (!appData.produccion) appData.produccion = DEFAULT_DATA.produccion;
            if (!appData.produccion.reception) appData.produccion.reception = DEFAULT_DATA.produccion.reception;
            if (!appData.produccion.dispatch) appData.produccion.dispatch = DEFAULT_DATA.produccion.dispatch;
            if (!appData.kilosData) appData.kilosData = {};
            if (!appData.clientes) appData.clientes = [];
            if (!appData.nominas) appData.nominas = [];
            if (!appData.carnet) appData.carnet = DEFAULT_DATA.carnet;

            // Migrar datos antiguos (si es necesario)
            migrarDatosAntiguos();

            // Normalizar empleados (asegurar todos los campos necesarios)
            appData.empleados.forEach(e => {
                if (e.kilos === undefined) e.kilos = 0;
                if (e.diasLV === undefined) e.diasLV = 0;
                if (e.diasSD === undefined) e.diasSD = 0;
                if (e.comisiones === undefined) e.comisiones = 0;
                if (e.descuento === undefined) e.descuento = 0;
                if (e.motivo === undefined) e.motivo = '';
                if (e.incluir === undefined) e.incluir = true;
                if (e.bonos === undefined) e.bonos = 0;
                if (e.descuentosManuales === undefined) e.descuentosManuales = 0;
                if (e.diasTrabajados === undefined) e.diasTrabajados = 0;
                if (e.horasExtras === undefined) e.horasExtras = 0;
                if (e.ausencias === undefined) e.ausencias = 0;
                if (e.sueldoSemanalIndividual === undefined) e.sueldoSemanalIndividual = 0;
                if (e.sueldoSemanalTransporte === undefined) e.sueldoSemanalTransporte = 0;
                if (e.precioKgIndividual === undefined) e.precioKgIndividual = null;
                if (e.tipoTransporte === undefined) e.tipoTransporte = null;
                if (e.foto === undefined) e.foto = null;
                if (e.sueldoBaseDiario === undefined) e.sueldoBaseDiario = null;
                if (e.descuentoPorAusencia === undefined) e.descuentoPorAusencia = null;
                if (e.driverName === undefined) e.driverName = '';
            });

            // Normalizar configuración: asegurar nuevos campos
            if (!appData.config.sueldosBaseDiarios) {
                appData.config.sueldosBaseDiarios = { ...DEFAULT_DATA.config.sueldosBaseDiarios };
            }
            if (appData.config.descuentoPorAusencia === undefined) {
                appData.config.descuentoPorAusencia = DEFAULT_DATA.config.descuentoPorAusencia;
            }

            return appData;
        } else {
            appData = JSON.parse(JSON.stringify(DEFAULT_DATA));
            guardarDatosCore();
            return appData;
        }
    } catch (e) {
        console.error('[Core] Error cargando datos:', e);
        appData = JSON.parse(JSON.stringify(DEFAULT_DATA));
        guardarDatosCore();
        return appData;
    }
}

/**
 * Guarda los datos en localStorage y sincroniza con Firebase
 * @returns {boolean} true si se guardó correctamente
 */
function guardarDatosCore() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
        document.dispatchEvent(new CustomEvent('datosActualizados'));
        
        // Sincronizar con Firebase en segundo plano (sin bloquear)
        if (typeof window.firebase !== 'undefined' && window.firebase.sincronizarTodo) {
            // Usar setTimeout para no bloquear la UI
            setTimeout(() => {
                window.firebase.sincronizarTodo().catch(err => {
                    console.warn('[Core] Error sincronizando con Firebase:', err);
                });
            }, 100);
        }
        
        return true;
    } catch (e) {
        console.error('[Core] Error guardando datos:', e);
        return false;
    }
}

// ============================================================
// 4. MIGRACIÓN DE DATOS ANTIGUOS
// ============================================================

function migrarDatosAntiguos() {
    try {
        // Migrar desde claves antiguas de flete
        const fleteData = localStorage.getItem('flete_final_data');
        if (fleteData) {
            const parsed = JSON.parse(fleteData);
            if (parsed.trips && Array.isArray(parsed.trips)) {
                const viajesMigrados = parsed.trips.map(trip => {
                    let driverId = null;
                    let driverName = trip.driverName || '';
                    if (driverName) {
                        const chofer = appData.empleados.find(e =>
                            e.departamento === 'transporte' &&
                            e.tipoTransporte === 'chofer' &&
                            (e.nombres + ' ' + e.apellidos).toUpperCase().includes(driverName.toUpperCase())
                        );
                        if (chofer) driverId = chofer.id;
                    }
                    return {
                        id: trip.id || generateId(),
                        date: trip.date || getCurrentDate(),
                        driverId: driverId,
                        driverName: driverName,
                        vehicleId: trip.vehicleId || null,
                        type: trip.type || 'procedencia',
                        locationId: trip.locationId || null,
                        locationName: trip.locationName || trip.location || '',
                        price: parseNumber(trip.price),
                        commission: parseNumber(trip.commission)
                    };
                });
                appData.viajes = viajesMigrados;
            }
            if (parsed.vehiculos && Array.isArray(parsed.vehiculos)) {
                const existingIds = new Set(appData.vehiculos.map(v => v.id));
                parsed.vehiculos.forEach(v => {
                    if (!existingIds.has(v.id)) {
                        appData.vehiculos.push({
                            id: v.id || generateId(),
                            name: v.name || 'Vehículo',
                            placa: v.placa || '',
                            photo: v.photo || null
                        });
                    }
                });
            }
            if (parsed.routes_km) {
                Object.assign(appData.config.routesKm, parsed.routes_km);
            }
            if (parsed.action_types) {
                appData.config.actionTypes = parsed.action_types;
            }
            if (parsed.maint_history && Array.isArray(parsed.maint_history)) {
                appData.mantenimientos = parsed.maint_history;
            }
            console.log('[Core] Migrados datos de flete_final_data');
        }

        // Migrar desde nómina app
        const nominaData = localStorage.getItem('nomina_app_data');
        if (nominaData) {
            const parsed = JSON.parse(nominaData);
            if (parsed.empleados && Array.isArray(parsed.empleados)) {
                const existingIds = new Set(appData.empleados.map(e => e.id));
                parsed.empleados.forEach(e => {
                    if (existingIds.has(e.id)) {
                        const target = appData.empleados.find(emp => emp.id === e.id);
                        Object.assign(target, e);
                    } else {
                        appData.empleados.push(e);
                    }
                });
            }
            if (parsed.nominas && Array.isArray(parsed.nominas)) {
                appData.nominas = parsed.nominas;
            }
            if (parsed.config && parsed.config.preciosKilo) {
                Object.assign(appData.config.precios, parsed.config.preciosKilo);
            }
            console.log('[Core] Migrados datos de nomina_app_data');
        }

        // Migrar desde versión anterior del sistema integrado (si existe)
        const oldSystemData = localStorage.getItem('sistema_integrado_data_old');
        if (oldSystemData) {
            const parsed = JSON.parse(oldSystemData);
            if (parsed.empleados) appData.empleados = parsed.empleados;
            if (parsed.clientes) appData.clientes = parsed.clientes;
            if (parsed.produccion) appData.produccion = parsed.produccion;
            if (parsed.kilosData) appData.kilosData = parsed.kilosData;
            console.log('[Core] Migrados datos de sistema_integrado_data_old');
        }

        guardarDatosCore();
    } catch (e) {
        console.warn('[Core] Error en migración de datos:', e);
    }
}

// ============================================================
// 5. GETTERS Y SETTERS PARA ENTIDADES
// ============================================================

// Empleados
function getEmpleados() { return appData.empleados || []; }
function getEmpleadosByDepartamento(depto) { return (appData.empleados || []).filter(e => e.departamento === depto); }
function getEmpleadoById(id) { return (appData.empleados || []).find(e => e.id === id); }
function guardarEmpleados(empleados) { appData.empleados = empleados; guardarDatosCore(); }

// Configuración
function getConfig() { return appData.config || DEFAULT_DATA.config; }
function guardarConfig(config) { appData.config = config; guardarDatosCore(); }

// Vehículos
function getVehiculos() { return appData.vehiculos || []; }
function guardarVehiculos(vehiculos) { appData.vehiculos = vehiculos; guardarDatosCore(); }

// Viajes
function getViajes() { return appData.viajes || []; }
function getViajesByWeek(weekStr) {
    const range = getWeekRange(weekStr);
    return (appData.viajes || []).filter(v => v.date >= range.start && v.date <= range.end);
}
function guardarViajes(viajes) { appData.viajes = viajes; guardarDatosCore(); }

// Mantenimientos
function getMantenimientos() { return appData.mantenimientos || []; }
function guardarMantenimientos(mantenimientos) { appData.mantenimientos = mantenimientos; guardarDatosCore(); }

// Producción
function getRecepciones(departamento) {
    if (!appData.produccion) appData.produccion = { reception: {}, dispatch: {} };
    if (!appData.produccion.reception) appData.produccion.reception = {};
    return appData.produccion.reception[departamento] || [];
}
function guardarRecepcion(departamento, data) {
    if (!appData.produccion) appData.produccion = { reception: {}, dispatch: {} };
    if (!appData.produccion.reception) appData.produccion.reception = {};
    appData.produccion.reception[departamento] = data;
    guardarDatosCore();
}
function getDespachos(departamento) {
    if (!appData.produccion) appData.produccion = { reception: {}, dispatch: {} };
    if (!appData.produccion.dispatch) appData.produccion.dispatch = {};
    return appData.produccion.dispatch[departamento] || [];
}
function guardarDespacho(departamento, data) {
    if (!appData.produccion) appData.produccion = { reception: {}, dispatch: {} };
    if (!appData.produccion.dispatch) appData.produccion.dispatch = {};
    appData.produccion.dispatch[departamento] = data;
    guardarDatosCore();
}

// Kilos
function getKilosByWeek(weekStr) {
    const result = {};
    const kilos = appData.kilosData || {};
    Object.keys(kilos).forEach(key => {
        if (key.endsWith(`_${weekStr}`)) {
            const empId = key.replace(`_${weekStr}`, '');
            result[empId] = kilos[key];
        }
    });
    return result;
}
function actualizarKilos(empleadoId, weekStr, valor) {
    const key = `${empleadoId}_${weekStr}`;
    if (!appData.kilosData) appData.kilosData = {};
    appData.kilosData[key] = parseFloat(valor) || 0;
    guardarDatosCore();
    return appData.kilosData[key];
}

// Clientes
function getClientes() { return appData.clientes || []; }
function getClienteByName(name) {
    if (!name) return null;
    const normalized = name.trim().toUpperCase();
    return (appData.clientes || []).find(c => c.name.trim().toUpperCase() === normalized);
}
function getClienteById(id) { return (appData.clientes || []).find(c => c.id === id); }
function guardarClientes(clientes) { appData.clientes = clientes; guardarDatosCore(); }
function agregarCliente(name, precios) {
    const normalizedName = name.trim().toUpperCase();
    if (!normalizedName) throw new Error('El nombre no puede estar vacío');
    if (appData.clientes.some(c => c.name.trim().toUpperCase() === normalizedName)) {
        throw new Error('El cliente ya existe');
    }
    const newClient = {
        id: generateId(),
        name: normalizedName,
        precios: precios || {}
    };
    appData.clientes.push(newClient);
    guardarDatosCore();
    return newClient;
}
function eliminarCliente(id) {
    const initialLength = appData.clientes.length;
    appData.clientes = appData.clientes.filter(c => c.id !== id);
    if (appData.clientes.length < initialLength) {
        guardarDatosCore();
        return true;
    }
    return false;
}
function getClientesByDepartamento(departamento) {
    const todos = getClientes();
    return todos.filter(cliente => {
        if (!cliente.precios) return false;
        switch (departamento) {
            case 'plastico':
                return cliente.precios.plastico !== undefined &&
                    (cliente.precios.plastico.compra || cliente.precios.plastico.venta);
            case 'pelicula':
                return cliente.precios.pelicula !== undefined &&
                    (cliente.precios.pelicula.compra || cliente.precios.pelicula.venta);
            case 'carton-nacional':
                return cliente.precios.carton?.nacional !== undefined &&
                    (cliente.precios.carton.nacional.compra !== undefined ||
                        cliente.precios.carton.nacional.venta !== undefined);
            case 'carton-importado':
                return cliente.precios.carton?.importado !== undefined &&
                    (cliente.precios.carton.importado.compra !== undefined ||
                        cliente.precios.carton.importado.venta !== undefined);
            default:
                return true;
        }
    });
}

// Nóminas
function getNominas() { return appData.nominas || []; }
function guardarNomina(departamento, resultado, tipo = 'semanal') {
    const payroll = {
        id: generateId(),
        periodo: resultado.semana || resultado.periodo || getCurrentWeek(),
        tipo: tipo,
        fechaPago: getCurrentDate(),
        departamento: departamento,
        empleados: resultado.empleados || resultado.resultados ? resultado.resultados.map(r => ({
            id: r.empleadoId || r.id,
            nombre: r.nombre,
            tipoPago: r.tipoPago || 'semanal',
            diasNormales: r.diasNormales || 0,
            diasFinSemana: r.diasFinSemana || 0,
            horasExtras: r.horasExtras || 0,
            kilos: r.kilos || 0,
            precioKg: r.precioKg || 0,
            sueldoSemanal: r.sueldoSemanal || 0,
            comisiones: r.comisiones || 0,
            bonos: r.bonos || 0,
            descuento: r.descuento || 0,
            motivo: r.motivo || '',
            totalBruto: r.totalBruto || 0,
            totalNeto: r.totalNeto || r.total || 0
        })) : [],
        totalBruto: resultado.totalBruto || resultado.resultados?.reduce((sum, r) => sum + (r.totalBruto || r.total || 0), 0) || 0,
        totalDeducciones: resultado.totalDeducciones || resultado.resultados?.reduce((sum, r) => sum + (r.descuento || 0), 0) || 0,
        totalNeto: resultado.totalNeto || resultado.totalGeneral || 0,
        estado: 'borrador',
        createdAt: new Date().toISOString()
    };

    if (!appData.nominas) appData.nominas = [];
    appData.nominas.unshift(payroll);
    guardarDatosCore();
    return payroll;
}

// Carnet
function getCarnetConfig() { return appData.carnet || DEFAULT_DATA.carnet; }
function guardarCarnetConfig(carnet) { appData.carnet = carnet; guardarDatosCore(); }

// ============================================================
// 6. FUNCIONES DE PRECIOS
// ============================================================

function getPrecioCompra(departamento, material, clienteName) {
    const config = getConfig();
    const preciosGlobales = config.precios?.compraGlobal || {};

    const deptoKeyMap = {
        'plastico': 'plastico',
        'pelicula': 'pelicula',
        'carton-nacional': 'cartonNacional',
        'carton-importado': 'cartonImportado'
    };
    const deptoKey = deptoKeyMap[departamento] || departamento;

    const normalizedClientName = clienteName ? clienteName.trim().toUpperCase() : null;

    if (normalizedClientName) {
        const cliente = getClienteByName(normalizedClientName);
        if (cliente && cliente.precios) {
            if (departamento === 'plastico' && cliente.precios.plastico?.compra) {
                const precio = cliente.precios.plastico.compra[material];
                if (precio !== undefined && precio !== null && precio > 0) return precio;
            }
            if (departamento === 'pelicula' && cliente.precios.pelicula?.compra) {
                const precio = cliente.precios.pelicula.compra[material];
                if (precio !== undefined && precio !== null && precio > 0) return precio;
            }
            if (departamento === 'carton-nacional' && cliente.precios.carton?.nacional) {
                if (material === 'carton' && cliente.precios.carton.nacional.compra !== undefined && cliente.precios.carton.nacional.compra > 0)
                    return cliente.precios.carton.nacional.compra;
                if (material === 'archivo' && cliente.precios.carton.nacional.archivo !== undefined && cliente.precios.carton.nacional.archivo > 0)
                    return cliente.precios.carton.nacional.archivo;
            }
            if (departamento === 'carton-importado' && cliente.precios.carton?.importado) {
                if (material === 'carton' && cliente.precios.carton.importado.compra !== undefined && cliente.precios.carton.importado.compra > 0)
                    return cliente.precios.carton.importado.compra;
                if (material === 'archivo' && cliente.precios.carton.importado.archivo !== undefined && cliente.precios.carton.importado.archivo > 0)
                    return cliente.precios.carton.importado.archivo;
            }
        }
    }

    const preciosDepto = preciosGlobales[deptoKey] || {};
    return preciosDepto[material] || 0;
}

function getPrecioVenta(departamento, producto, clienteName) {
    const config = getConfig();
    const preciosGlobales = config.precios?.ventaGlobal || {};

    const deptoKeyMap = {
        'plastico': 'plastico',
        'pelicula': 'pelicula',
        'carton-nacional': 'cartonNacional',
        'carton-importado': 'cartonImportado'
    };
    const deptoKey = deptoKeyMap[departamento] || departamento;

    const normalizedClientName = clienteName ? clienteName.trim().toUpperCase() : null;

    if (normalizedClientName) {
        const cliente = getClienteByName(normalizedClientName);
        if (cliente && cliente.precios) {
            if (departamento === 'plastico' && cliente.precios.plastico?.venta) {
                const precio = cliente.precios.plastico.venta[producto];
                if (precio !== undefined && precio !== null && precio > 0) return precio;
            }
            if (departamento === 'pelicula' && cliente.precios.pelicula?.venta) {
                const precio = cliente.precios.pelicula.venta[producto];
                if (precio !== undefined && precio !== null && precio > 0) return precio;
            }
            if (departamento === 'carton-nacional' && cliente.precios.carton?.nacional) {
                if (producto === 'kg' && cliente.precios.carton.nacional.venta !== undefined && cliente.precios.carton.nacional.venta > 0)
                    return cliente.precios.carton.nacional.venta;
            }
            if (departamento === 'carton-importado' && cliente.precios.carton?.importado) {
                if (producto === 'cajaGrande' && cliente.precios.carton.importado.venta?.cajaGrande !== undefined && cliente.precios.carton.importado.venta.cajaGrande > 0)
                    return cliente.precios.carton.importado.venta.cajaGrande;
                if (producto === 'cajaPequena' && cliente.precios.carton.importado.venta?.cajaPequena !== undefined && cliente.precios.carton.importado.venta.cajaPequena > 0)
                    return cliente.precios.carton.importado.venta.cajaPequena;
            }
        }
    }

    const preciosDepto = preciosGlobales[deptoKey] || {};
    return preciosDepto[producto] || 0;
}

// ============================================================
// 7. FUNCIONES DE PRODUCCIÓN (CÁLCULOS)
// ============================================================

function calcularTotalKgReception(row, departamento) {
    const map = {
        'plastico': ['gabera', 'toboColor', 'toboBlanco', 'sopBlanco', 'sopMixto', 'pp', 'tanque', 'carboya', 'basura'],
        'pelicula': ['blanca', 'color'],
        'carton-nacional': ['carton', 'archivo'],
        'carton-importado': ['carton', 'archivo']
    };
    const campos = map[departamento] || [];
    let total = 0;
    campos.forEach(campo => {
        total += parseFloat(row[campo] || 0);
    });
    return total;
}

function calcularTotalMoneyReception(row, departamento) {
    if (departamento === 'carton-nacional' || departamento === 'carton-importado') {
        const carton = parseFloat(row.carton || 0);
        const archivo = parseFloat(row.archivo || 0);
        const descuento = parseFloat(row.descuento || 0);
        const pesoBruto = carton + archivo;
        const factor = 1 - (descuento / 100);
        const pesoNeto = pesoBruto * factor;
        const precio = getPrecioCompra(departamento, 'carton', row.cliente);
        return pesoNeto * precio;
    }

    if (departamento === 'plastico') {
        const materiales = {
            gabera: parseFloat(row.gabera || 0),
            toboColor: parseFloat(row.toboColor || 0),
            toboBlanco: parseFloat(row.toboBlanco || 0),
            sopBlanco: parseFloat(row.sopBlanco || 0),
            sopMixto: parseFloat(row.sopMixto || 0),
            pp: parseFloat(row.pp || 0),
            tanque: parseFloat(row.tanque || 0),
            carboya: parseFloat(row.carboya || 0),
            basura: parseFloat(row.basura || 0)
        };
        let total = 0;
        for (const [material, cantidad] of Object.entries(materiales)) {
            const precio = getPrecioCompra('plastico', material, row.cliente);
            total += cantidad * precio;
        }
        return total;
    }

    if (departamento === 'pelicula') {
        const blanca = parseFloat(row.blanca || 0);
        const color = parseFloat(row.color || 0);
        const precioBlanca = getPrecioCompra('pelicula', 'blanca', row.cliente);
        const precioColor = getPrecioCompra('pelicula', 'color', row.cliente);
        return (blanca * precioBlanca) + (color * precioColor);
    }

    const totalKg = calcularTotalKgReception(row, departamento);
    const precio = getPrecioCompra(departamento, 'kg', row.cliente);
    return totalKg * precio;
}

function calcularTotalKgDispatch(row, departamento) {
    const map = {
        'plastico': ['ppColor', 'ppNegro', 'sopColor', 'sopBlanco', 'toboColor', 'gavera', 'toboBlanco'],
        'pelicula': ['aguaPanela', 'peletizado'],
        'carton-nacional': ['cantidad'],
        'carton-importado': ['cajaGrande', 'cajaPequena']
    };
    const campos = map[departamento] || [];
    let total = 0;
    campos.forEach(campo => {
        total += parseFloat(row[campo] || 0);
    });
    return total;
}

function calcularTotalMoneyDispatch(row, departamento) {
    if (departamento === 'carton-nacional') {
        const cantidad = parseFloat(row.cantidad || 0);
        const precio = getPrecioVenta(departamento, 'kg', row.cliente);
        return cantidad * precio;
    }

    if (departamento === 'carton-importado') {
        const grande = parseFloat(row.cajaGrande || 0);
        const pequena = parseFloat(row.cajaPequena || 0);
        const precioGrande = getPrecioVenta(departamento, 'cajaGrande', row.cliente);
        const precioPequena = getPrecioVenta(departamento, 'cajaPequena', row.cliente);
        return (grande * precioGrande) + (pequena * precioPequena);
    }

    if (departamento === 'plastico') {
        const productos = {
            ppColor: parseFloat(row.ppColor || 0),
            ppNegro: parseFloat(row.ppNegro || 0),
            sopColor: parseFloat(row.sopColor || 0),
            sopBlanco: parseFloat(row.sopBlanco || 0),
            toboColor: parseFloat(row.toboColor || 0),
            gavera: parseFloat(row.gavera || 0),
            toboBlanco: parseFloat(row.toboBlanco || 0)
        };
        let total = 0;
        for (const [producto, cantidad] of Object.entries(productos)) {
            const precio = getPrecioVenta('plastico', producto, row.cliente);
            total += cantidad * precio;
        }
        return total;
    }

    if (departamento === 'pelicula') {
        const aguaPanela = parseFloat(row.aguaPanela || 0);
        const peletizado = parseFloat(row.peletizado || 0);
        const precioAP = getPrecioVenta('pelicula', 'aguaPanela', row.cliente);
        const precioPellet = getPrecioVenta('pelicula', 'peletizado', row.cliente);
        return (aguaPanela * precioAP) + (peletizado * precioPellet);
    }

    const totalKg = calcularTotalKgDispatch(row, departamento);
    const precio = getPrecioVenta(departamento, 'kg', row.cliente);
    return totalKg * precio;
}

// ============================================================
// 8. CÁLCULO DE STOCK Y BALANCE
// ============================================================

function calcularStock(departamento) {
    const recepciones = getRecepciones(departamento) || [];
    const despachos = getDespachos(departamento) || [];
    let totalRecibido = 0;
    let totalDespachado = 0;
    let inversionTotal = 0;
    let ventaTotal = 0;

    recepciones.forEach(r => {
        const kg = calcularTotalKgReception(r, departamento);
        totalRecibido += kg;
        inversionTotal += calcularTotalMoneyReception(r, departamento);
    });

    despachos.forEach(d => {
        const kg = calcularTotalKgDispatch(d, departamento);
        totalDespachado += kg;
        ventaTotal += calcularTotalMoneyDispatch(d, departamento);
    });

    return {
        totalRecibido: totalRecibido,
        totalDespachado: totalDespachado,
        stockDisponible: totalRecibido - totalDespachado,
        inversionTotal: inversionTotal,
        ventaTotal: ventaTotal,
        balance: ventaTotal - inversionTotal
    };
}

// ============================================================
// 9. UTILIDADES (FECHAS, IDs, FORMATO)
// ============================================================

function generateId() {
    return 'id_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

function getCurrentDate() {
    return new Date().toISOString().split('T')[0];
}

function getCurrentWeek() {
    const now = new Date();
    const year = now.getFullYear();
    const week = Math.ceil((((now - new Date(year, 0, 1)) / 86400000) + 1) / 7);
    return `${year}-W${String(week).padStart(2, '0')}`;
}

function getWeekRange(weekStr) {
    const [year, week] = weekStr.split('-W').map(Number);
    const firstDay = new Date(year, 0, 1);
    const days = (week - 1) * 7;
    const start = new Date(firstDay);
    start.setDate(firstDay.getDate() + days);
    const dayOfWeek = start.getDay();
    const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    start.setDate(start.getDate() - diff);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0]
    };
}

function formatMoney(amount) {
    const num = parseFloat(amount) || 0;
    return '$' + num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function parseNumber(val) {
    const num = parseFloat(val);
    return isNaN(num) ? 0 : num;
}

// ============================================================
// 10. EXPORTAR FUNCIONES AL ÁMBITO GLOBAL
// ============================================================

window.cargarDatosCore = cargarDatosCore;
window.guardarDatosCore = guardarDatosCore;
window.appData = appData;

window.getEmpleados = getEmpleados;
window.getEmpleadosByDepartamento = getEmpleadosByDepartamento;
window.getEmpleadoById = getEmpleadoById;
window.guardarEmpleados = guardarEmpleados;

window.getConfig = getConfig;
window.guardarConfig = guardarConfig;

window.getVehiculos = getVehiculos;
window.guardarVehiculos = guardarVehiculos;

window.getViajes = getViajes;
window.getViajesByWeek = getViajesByWeek;
window.guardarViajes = guardarViajes;

window.getMantenimientos = getMantenimientos;
window.guardarMantenimientos = guardarMantenimientos;

window.getRecepciones = getRecepciones;
window.guardarRecepcion = guardarRecepcion;
window.getDespachos = getDespachos;
window.guardarDespacho = guardarDespacho;
window.calcularTotalKgReception = calcularTotalKgReception;
window.calcularTotalMoneyReception = calcularTotalMoneyReception;
window.calcularTotalKgDispatch = calcularTotalKgDispatch;
window.calcularTotalMoneyDispatch = calcularTotalMoneyDispatch;
window.calcularStock = calcularStock;

window.getKilosByWeek = getKilosByWeek;
window.actualizarKilos = actualizarKilos;

window.getClientes = getClientes;
window.getClienteByName = getClienteByName;
window.getClienteById = getClienteById;
window.guardarClientes = guardarClientes;
window.agregarCliente = agregarCliente;
window.eliminarCliente = eliminarCliente;
window.getClientesByDepartamento = getClientesByDepartamento;

window.getPrecioCompra = getPrecioCompra;
window.getPrecioVenta = getPrecioVenta;

window.getNominas = getNominas;
window.guardarNomina = guardarNomina;

window.getCarnetConfig = getCarnetConfig;
window.guardarCarnetConfig = guardarCarnetConfig;

window.generateId = generateId;
window.getCurrentDate = getCurrentDate;
window.getCurrentWeek = getCurrentWeek;
window.getWeekRange = getWeekRange;
window.formatMoney = formatMoney;
window.parseNumber = parseNumber;

// ============================================================
// 11. INICIALIZACIÓN AUTOMÁTICA
// ============================================================

window.addEventListener('storage', function(e) {
    if (e.key === STORAGE_KEY) {
        console.log('[Core] Datos actualizados desde otra pestaña.');
        cargarDatosCore();
        document.dispatchEvent(new CustomEvent('datosActualizados'));
    }
});

cargarDatosCore();

console.log('[Core.js] Cargado y listo. Versión:', STORAGE_VERSION, 'Empleados:', appData.empleados?.length || 0);
console.log('[Core.js] Firebase integration ready - Los datos se sincronizarán automáticamente al guardar.');