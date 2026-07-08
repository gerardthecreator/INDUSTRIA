/**
 * ============================================================
 * CARNET.JS – GENERADOR DE CARNETS PROFESIONAL
 * ============================================================
 * Responsabilidades:
 *   - Selección de empleado desde la base de datos (core.js)
 *   - Carga de logo, fondo y foto del empleado
 *   - Vista previa en tiempo real con ajuste dinámico
 *   - Control de tamaño de logo y foto (sliders)
 *   - Ajuste automático del nombre según longitud
 *   - Exportación a PNG (html2canvas) y PDF (jsPDF con marcas de corte)
 *   - Persistencia del logo en configuración de empresa
 *   - Persistencia de dimensiones y tamaños en localStorage
 * ============================================================
 */

'use strict';

// ============================================================
// 1. ESTADO DEL MÓDULO
// ============================================================

const CarnetState = {
    empleadoId: null,
    logoData: null,      // base64 del logo
    fondoData: null,     // base64 del fondo
    fotoData: null,      // base64 de la foto
    widthCm: 8.6,
    heightCm: 13.8,
    logoSize: 80,        // px
    photoSize: 120,      // px
    nombre: 'NOMBRE COMPLETO',
    cargo: 'CARGO',
    idTexto: 'C.I.V: 00.000.000',
    servicio: 'SERVICIO / UNIDAD'
};

// ============================================================
// 2. CONSTANTES Y CONFIGURACIÓN
// ============================================================

const CM_TO_PX = 37.7952755906;

const DEFAULTS = {
    logo: "data:image/svg+xml;utf8,<svg xmlns='http://w3.org' width='160' height='70'><rect width='100%25' height='100%25' fill='%23f1f5f9' rx='8'/><text x='50%25' y='55%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='13' font-weight='bold' font-family='sans-serif'>SIN LOGO</text></svg>",
    bg: "linear-gradient(135deg, #e2e8f0 0%, #cbd5e1 100%)",
    photo: "data:image/svg+xml;utf8,<svg xmlns='http://w3.org' width='165' height='205'><rect width='100%25' height='100%25' fill='%23f1f5f9'/><text x='50%25' y='52%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='14' font-weight='600' font-family='sans-serif'>FOTO FORMAL</text></svg>",
    width: 8.6,
    height: 13.8,
    logoSize: 80,
    photoSize: 120
};

// ============================================================
// 3. REFERENCIAS A ELEMENTOS DOM (Cargadas una sola vez)
// ============================================================

let DOM = {};

function cacheDomElements() {
    DOM = {
        previewArea: document.getElementById('carnet-preview-area'),
        canvas: document.getElementById('carnet-canvas'),
        logoPreview: document.getElementById('carnet-logo-preview'),
        photoPreview: document.getElementById('carnet-photo-preview'),
        photoFrame: document.querySelector('.carnet-photo-frame'),
        nombreEl: document.getElementById('carnet-nombre'),
        cargoEl: document.getElementById('carnet-cargo'),
        idEl: document.getElementById('carnet-id'),
        servicioEl: document.getElementById('carnet-servicio'),
        selectEmpleado: document.getElementById('carnet-empleado-select'),
        logoUpload: document.getElementById('carnet-logo-upload'),
        bgUpload: document.getElementById('carnet-bg-upload'),
        photoUpload: document.getElementById('carnet-photo-upload'),
        inputWidth: document.getElementById('carnet-width'),
        inputHeight: document.getElementById('carnet-height'),
        sliderLogo: document.getElementById('carnet-logo-size'),
        sliderPhoto: document.getElementById('carnet-photo-size'),
        labelLogo: document.getElementById('carnet-logo-size-label'),
        labelPhoto: document.getElementById('carnet-photo-size-label')
    };
}

// ============================================================
// 4. INICIALIZACIÓN
// ============================================================

function inicializarCarnet() {
    console.log('[Carnet] Inicializando módulo...');

    cacheDomElements();

    // 1. Cargar logo desde configuración de empresa
    const config = getConfig();
    if (config.empresa && config.empresa.logo) {
        CarnetState.logoData = config.empresa.logo;
        DOM.logoPreview.src = config.empresa.logo;
    } else {
        DOM.logoPreview.src = DEFAULTS.logo;
    }

    // 2. Cargar dimensiones guardadas en localStorage
    const savedWidth = localStorage.getItem('carnet_width');
    const savedHeight = localStorage.getItem('carnet_height');
    const savedLogoSize = localStorage.getItem('carnet_logo_size');
    const savedPhotoSize = localStorage.getItem('carnet_photo_size');

    if (savedWidth) CarnetState.widthCm = parseFloat(savedWidth);
    if (savedHeight) CarnetState.heightCm = parseFloat(savedHeight);
    if (savedLogoSize) CarnetState.logoSize = parseInt(savedLogoSize);
    if (savedPhotoSize) CarnetState.photoSize = parseInt(savedPhotoSize);

    // 3. Aplicar dimensiones a los inputs
    if (DOM.inputWidth) DOM.inputWidth.value = CarnetState.widthCm;
    if (DOM.inputHeight) DOM.inputHeight.value = CarnetState.heightCm;
    if (DOM.sliderLogo) DOM.sliderLogo.value = CarnetState.logoSize;
    if (DOM.sliderPhoto) DOM.sliderPhoto.value = CarnetState.photoSize;
    if (DOM.labelLogo) DOM.labelLogo.textContent = CarnetState.logoSize;
    if (DOM.labelPhoto) DOM.labelPhoto.textContent = CarnetState.photoSize;

    // 4. Llenar select de empleados
    llenarSelectEmpleadosCarnet();

    // 5. Configurar eventos
    configurarEventosCarnet();

    // 6. Actualizar vista previa
    actualizarVistaPrevia();

    console.log('[Carnet] Módulo inicializado correctamente');
}

// ============================================================
// 5. SELECT DE EMPLEADOS
// ============================================================

function llenarSelectEmpleadosCarnet() {
    if (!DOM.selectEmpleado) return;

    const empleados = getEmpleados().filter(e => e.estado === 'activo');
    DOM.selectEmpleado.innerHTML = '<option value="">-- Seleccionar Empleado --</option>';

    empleados.forEach(emp => {
        const opt = document.createElement('option');
        opt.value = emp.id;
        opt.textContent = (emp.nombres || '') + ' ' + (emp.apellidos || '');
        DOM.selectEmpleado.appendChild(opt);
    });

    if (CarnetState.empleadoId) {
        DOM.selectEmpleado.value = CarnetState.empleadoId;
        cargarDatosEmpleado(CarnetState.empleadoId);
    }
}

// ============================================================
// 6. CONFIGURACIÓN DE EVENTOS
// ============================================================

function configurarEventosCarnet() {
    // Selección de empleado
    DOM.selectEmpleado.addEventListener('change', function() {
        const id = this.value;
        if (id) {
            CarnetState.empleadoId = id;
            cargarDatosEmpleado(id);
        } else {
            CarnetState.empleadoId = null;
            CarnetState.nombre = 'NOMBRE COMPLETO';
            CarnetState.cargo = 'CARGO';
            CarnetState.idTexto = 'C.I.V: 00.000.000';
            CarnetState.servicio = 'SERVICIO / UNIDAD';
            actualizarVistaPrevia();
        }
    });

    // Carga de logo
    DOM.logoUpload.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            // Validar tamaño máximo (2MB)
            if (file.size > 2 * 1024 * 1024) {
                mostrarNotificacion('⚠️ El logo es demasiado grande (máx 2MB)', 'warning');
                this.value = '';
                return;
            }
            const reader = new FileReader();
            reader.onload = function(ev) {
                const img = new Image();
                img.onload = function() {
                    // Redimensionar logo para no sobrecargar localStorage
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    const maxWidth = 400;
                    const scale = Math.min(1, maxWidth / img.width);
                    canvas.width = Math.round(img.width * scale);
                    canvas.height = Math.round(img.height * scale);
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    const dataUrl = canvas.toDataURL('image/png', 0.8);
                    CarnetState.logoData = dataUrl;
                    DOM.logoPreview.src = dataUrl;
                    // Guardar en configuración de empresa
                    const config = getConfig();
                    if (!config.empresa) config.empresa = {};
                    config.empresa.logo = dataUrl;
                    guardarConfig(config);
                    mostrarNotificacion('✅ Logo actualizado', 'success');
                    actualizarVistaPrevia();
                };
                img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
        }
    });

    // Carga de fondo
    DOM.bgUpload.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(ev) {
                CarnetState.fondoData = ev.target.result;
                DOM.canvas.style.backgroundImage = `url('${ev.target.result}')`;
                DOM.canvas.style.backgroundSize = 'cover';
                DOM.canvas.style.backgroundPosition = 'center';
                mostrarNotificacion('✅ Fondo actualizado', 'success');
                actualizarVistaPrevia();
            };
            reader.readAsDataURL(file);
        }
    });

    // Carga de foto del empleado
    DOM.photoUpload.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(ev) {
                // Redimensionar foto para optimizar
                const img = new Image();
                img.onload = function() {
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    const maxSize = 300;
                    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
                    canvas.width = Math.round(img.width * scale);
                    canvas.height = Math.round(img.height * scale);
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                    CarnetState.fotoData = dataUrl;
                    DOM.photoPreview.src = dataUrl;
                    mostrarNotificacion('✅ Foto actualizada', 'success');
                    actualizarVistaPrevia();
                };
                img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
        }
    });

    // Cambio de dimensiones (ancho/alto)
    DOM.inputWidth.addEventListener('input', function() {
        CarnetState.widthCm = parseFloat(this.value) || 8.6;
        localStorage.setItem('carnet_width', CarnetState.widthCm);
        actualizarDimensionesCarnet();
    });

    DOM.inputHeight.addEventListener('input', function() {
        CarnetState.heightCm = parseFloat(this.value) || 13.8;
        localStorage.setItem('carnet_height', CarnetState.heightCm);
        actualizarDimensionesCarnet();
    });

    // Slider de tamaño del logo
    if (DOM.sliderLogo) {
        DOM.sliderLogo.addEventListener('input', function() {
            CarnetState.logoSize = parseInt(this.value) || 80;
            localStorage.setItem('carnet_logo_size', CarnetState.logoSize);
            if (DOM.labelLogo) DOM.labelLogo.textContent = CarnetState.logoSize;
            actualizarTamanioLogo();
        });
    }

    // Slider de tamaño de la foto
    if (DOM.sliderPhoto) {
        DOM.sliderPhoto.addEventListener('input', function() {
            CarnetState.photoSize = parseInt(this.value) || 120;
            localStorage.setItem('carnet_photo_size', CarnetState.photoSize);
            if (DOM.labelPhoto) DOM.labelPhoto.textContent = CarnetState.photoSize;
            actualizarTamanioFoto();
        });
    }

    // Actualizar vista previa al redimensionar la ventana (debounce)
    let resizeTimeout;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => actualizarVistaPrevia(), 200);
    });
}

// ============================================================
// 7. CARGA DE DATOS DEL EMPLEADO
// ============================================================

function cargarDatosEmpleado(id) {
    const emp = getEmpleadoById(id);
    if (!emp) {
        mostrarNotificacion('⚠️ Empleado no encontrado', 'danger');
        return;
    }

    const nombre = (emp.nombres || '') + ' ' + (emp.apellidos || '');
    const cargo = emp.cargo || 'CARGO';
    const cedula = emp.cedula || '00.000.000';
    const idTexto = `C.I.V: ${cedula}`;
    const servicio = emp.departamento ? emp.departamento.toUpperCase() : 'SERVICIO / UNIDAD';

    CarnetState.nombre = nombre;
    CarnetState.cargo = cargo;
    CarnetState.idTexto = idTexto;
    CarnetState.servicio = servicio;

    // Si el empleado tiene foto guardada, cargarla
    if (emp.foto) {
        CarnetState.fotoData = emp.foto;
        DOM.photoPreview.src = emp.foto;
    } else {
        // Si no tiene foto, usar la por defecto
        CarnetState.fotoData = DEFAULTS.photo;
        DOM.photoPreview.src = DEFAULTS.photo;
    }

    actualizarVistaPrevia();
    mostrarNotificacion(`👤 Datos de ${sanitizar(nombre)} cargados`, 'info');
}

// ============================================================
// 8. ACTUALIZACIÓN COMPLETA DE LA VISTA PREVIA
// ============================================================

function actualizarVistaPrevia() {
    // Textos
    if (DOM.nombreEl) {
        DOM.nombreEl.textContent = CarnetState.nombre || 'NOMBRE COMPLETO';
        ajustarTamanioNombre(CarnetState.nombre || 'NOMBRE COMPLETO', DOM.nombreEl);
    }
    if (DOM.cargoEl) DOM.cargoEl.textContent = CarnetState.cargo || 'CARGO';
    if (DOM.idEl) DOM.idEl.textContent = CarnetState.idTexto || 'C.I.V: 00.000.000';
    if (DOM.servicioEl) DOM.servicioEl.textContent = CarnetState.servicio || 'SERVICIO / UNIDAD';

    // Imágenes
    if (DOM.logoPreview) {
        DOM.logoPreview.src = CarnetState.logoData || DEFAULTS.logo;
    }
    if (DOM.photoPreview) {
        DOM.photoPreview.src = CarnetState.fotoData || DEFAULTS.photo;
    }

    // Fondo
    if (DOM.canvas) {
        DOM.canvas.style.backgroundImage = CarnetState.fondoData
            ? `url('${CarnetState.fondoData}')`
            : DEFAULTS.bg;
        DOM.canvas.style.backgroundSize = 'cover';
        DOM.canvas.style.backgroundPosition = 'center';
    }

    // Dimensiones del contenedor
    actualizarDimensionesCarnet();

    // Tamaños de logo y foto
    actualizarTamanioLogo();
    actualizarTamanioFoto();
}

// ============================================================
// 9. FUNCIONES DE TAMAÑO Y DIMENSIONES
// ============================================================

function actualizarDimensionesCarnet() {
    if (!DOM.previewArea) return;
    const wPx = CarnetState.widthCm * CM_TO_PX;
    const hPx = CarnetState.heightCm * CM_TO_PX;
    DOM.previewArea.style.width = wPx + 'px';
    DOM.previewArea.style.height = hPx + 'px';
    DOM.previewArea.style.minWidth = wPx + 'px';
    DOM.previewArea.style.minHeight = hPx + 'px';
}

function actualizarTamanioLogo() {
    if (!DOM.logoPreview) return;
    const size = CarnetState.logoSize || 80;
    DOM.logoPreview.style.width = size + 'px';
    DOM.logoPreview.style.height = 'auto';
    DOM.logoPreview.style.maxWidth = 'none';
    DOM.logoPreview.style.maxHeight = 'none';
    if (DOM.labelLogo) DOM.labelLogo.textContent = size;
}

function actualizarTamanioFoto() {
    if (!DOM.photoFrame || !DOM.photoPreview) return;
    const size = CarnetState.photoSize || 120;
    DOM.photoFrame.style.width = size + 'px';
    DOM.photoFrame.style.height = size + 'px';
    DOM.photoFrame.style.borderRadius = '0px';
    DOM.photoFrame.style.overflow = 'hidden';
    DOM.photoFrame.style.border = '3px solid #ffffff';
    DOM.photoFrame.style.boxShadow = '0 8px 16px rgba(0,0,0,0.15)';
    DOM.photoPreview.style.width = '100%';
    DOM.photoPreview.style.height = '100%';
    DOM.photoPreview.style.objectFit = 'cover';
    DOM.photoPreview.style.borderRadius = '0px';
    if (DOM.labelPhoto) DOM.labelPhoto.textContent = size;
}

// ============================================================
// 10. AJUSTE DE TAMAÑO DE NOMBRE (por longitud)
// ============================================================

function ajustarTamanioNombre(texto, elemento) {
    if (!elemento) return;

    // Resetear estilos inline y clases
    elemento.className = 'worker-name';
    elemento.style.overflow = '';
    elemento.style.textOverflow = '';
    elemento.style.maxWidth = '';
    elemento.style.whiteSpace = '';

    const longitud = texto.length;
    if (longitud <= 12) {
        elemento.classList.add('size-xl');
    } else if (longitud <= 16) {
        elemento.classList.add('size-lg');
    } else if (longitud <= 20) {
        elemento.classList.add('size-md');
    } else if (longitud <= 25) {
        elemento.classList.add('size-sm');
    } else {
        elemento.classList.add('size-xs');
        // Para nombres extremadamente largos, permitir múltiples líneas
        elemento.style.overflow = 'hidden';
        elemento.style.textOverflow = 'ellipsis';
        elemento.style.maxWidth = '100%';
        elemento.style.whiteSpace = 'normal';
        elemento.style.wordBreak = 'break-word';
    }
}

// ============================================================
// 11. EXPORTACIÓN A PNG
// ============================================================

async function descargarCarnetPNG() {
    if (!DOM.previewArea) {
        mostrarNotificacion('⚠️ No se encontró el área del carnet', 'danger');
        return;
    }

    if (typeof html2canvas === 'undefined') {
        mostrarNotificacion('⚠️ La librería html2canvas no está cargada', 'danger');
        return;
    }

    const nombre = CarnetState.nombre.replace(/\s+/g, '_') || 'carnet';

    try {
        mostrarNotificacion('⏳ Generando imagen...', 'info');

        const canvas = await html2canvas(DOM.previewArea, {
            scale: 3,
            useCORS: true,
            allowTaint: true,
            backgroundColor: null,
            logging: false,
            width: DOM.previewArea.scrollWidth,
            height: DOM.previewArea.scrollHeight,
            onclone: function(clonedDoc) {
                // Asegurar que las imágenes se carguen correctamente
                const images = clonedDoc.querySelectorAll('img');
                images.forEach(img => {
                    if (img.complete && img.naturalWidth === 0) {
                        // Si la imagen no se cargó, intentar recargar
                        img.src = img.src;
                    }
                });
            }
        });

        const link = document.createElement('a');
        link.download = `Carnet_${nombre}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();

        mostrarNotificacion('✅ Carnet descargado como PNG', 'success');

    } catch (error) {
        console.error('Error al generar PNG:', error);
        mostrarNotificacion('❌ Error al generar la imagen: ' + error.message, 'danger');
    }
}

// ============================================================
// 12. EXPORTACIÓN A PDF (CON MARCAS DE CORTE)
// ============================================================

async function descargarCarnetPDF() {
    if (!DOM.previewArea) {
        mostrarNotificacion('⚠️ No se encontró el área del carnet', 'danger');
        return;
    }

    if (typeof html2canvas === 'undefined') {
        mostrarNotificacion('⚠️ La librería html2canvas no está cargada', 'danger');
        return;
    }

    if (typeof jspdf === 'undefined' || typeof jspdf.jsPDF === 'undefined') {
        mostrarNotificacion('⚠️ La librería jspdf no está cargada', 'danger');
        return;
    }

    const { jsPDF } = jspdf;
    const nombre = CarnetState.nombre.replace(/\s+/g, '_') || 'carnet';

    try {
        mostrarNotificacion('⏳ Generando PDF...', 'info');

        const canvas = await html2canvas(DOM.previewArea, {
            scale: 4,
            useCORS: true,
            allowTaint: true,
            backgroundColor: null,
            logging: false,
            width: DOM.previewArea.scrollWidth,
            height: DOM.previewArea.scrollHeight
        });

        const imgData = canvas.toDataURL('image/png');

        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'cm',
            format: 'letter'
        });

        const hojaAncho = 21.59;
        const hojaAlto = 27.94;
        const carnetAnchoCm = CarnetState.widthCm;
        const carnetAltoCm = CarnetState.heightCm;

        const xCentro = (hojaAncho - carnetAnchoCm) / 2;
        const yCentro = (hojaAlto - carnetAltoCm) / 2;

        const x1 = xCentro;
        const x2 = xCentro + carnetAnchoCm;
        const y1 = yCentro;
        const y2 = yCentro + carnetAltoCm;

        // ============================================================
        // MARCAS DE CORTE PROFESIONALES
        // ============================================================
        pdf.setDrawColor(140, 140, 140);
        pdf.setLineWidth(0.015);
        const largoCruces = 0.5;
        const desfase = 0.1;

        // Esquina Superior Izquierda
        pdf.line(x1 - desfase - largoCruces, y1, x1 - desfase, y1);
        pdf.line(x1, y1 - desfase - largoCruces, x1, y1 - desfase);

        // Esquina Superior Derecha
        pdf.line(x2 + desfase, y1, x2 + desfase + largoCruces, y1);
        pdf.line(x2, y1 - desfase - largoCruces, x2, y1 - desfase);

        // Esquina Inferior Izquierda
        pdf.line(x1 - desfase - largoCruces, y2, x1 - desfase, y2);
        pdf.line(x1, y2 + desfase, x1, y2 + desfase + largoCruces);

        // Esquina Inferior Derecha
        pdf.line(x2 + desfase, y2, x2 + desfase + largoCruces, y2);
        pdf.line(x2, y2 + desfase, x2, y2 + desfase + largoCruces);

        // Borde guía tenue
        pdf.setDrawColor(200, 200, 200);
        pdf.rect(xCentro, yCentro, carnetAnchoCm, carnetAltoCm);

        // ============================================================
        // TEXTO INFORMATIVO (para guía de corte)
        // ============================================================
        pdf.setFontSize(6);
        pdf.setTextColor(150);
        pdf.text('CORTE', xCentro - 0.3, y1 - 0.3);
        pdf.text('CORTE', x2 + 0.1, y1 - 0.3);

        // ============================================================
        // IMAGEN DEL CARNET
        // ============================================================
        pdf.addImage(imgData, 'PNG', xCentro, yCentro, carnetAnchoCm, carnetAltoCm);

        // ============================================================
        // INFORMACIÓN DE LA EMPRESA EN EL PIE DE PÁGINA
        // ============================================================
        const config = getConfig();
        const empresa = config.empresa || {};

        pdf.setFontSize(7);
        pdf.setTextColor(180);
        pdf.text(
            `${empresa.nombre || 'Empresa'} · ${empresa.rif || ''} · ${empresa.telefono || ''}`,
            hojaAncho / 2,
            hojaAlto - 0.8,
            { align: 'center' }
        );

        // ============================================================
        // GUARDAR
        // ============================================================
        pdf.save(`Imprimir_Carta_Carnet_${nombre}.pdf`);
        mostrarNotificacion('✅ PDF generado con marcas de corte', 'success');

    } catch (error) {
        console.error('Error al generar PDF:', error);
        mostrarNotificacion('❌ Error al generar el PDF: ' + error.message, 'danger');
    }
}

// ============================================================
// 13. EXPORTAR FUNCIONES AL ÁMBITO GLOBAL
// ============================================================

window.inicializarCarnet = inicializarCarnet;
window.generarCarnet = function() {
    // Recargar datos del empleado seleccionado
    if (DOM.selectEmpleado && DOM.selectEmpleado.value) {
        cargarDatosEmpleado(DOM.selectEmpleado.value);
    } else {
        mostrarNotificacion('⚠️ Seleccione un empleado primero', 'warning');
    }
};
window.descargarCarnetPNG = descargarCarnetPNG;
window.descargarCarnetPDF = descargarCarnetPDF;
window.actualizarVistaPreviaCarnet = actualizarVistaPrevia;
window.llenarSelectEmpleadosCarnet = llenarSelectEmpleadosCarnet;
window.CarnetState = CarnetState;

// ============================================================
// 14. INICIALIZACIÓN AUTOMÁTICA (desde system.js)
// ============================================================

function inicializarCarnetModulo() {
    console.log('[Carnet] Inicializando módulo...');
    // Esperar a que el DOM esté listo
    setTimeout(inicializarCarnet, 100);
    console.log('[Carnet] Inicialización completada.');
}

// ============================================================
// 15. EXPORTAR PARA INICIALIZACIÓN
// ============================================================

window.inicializarCarnetModulo = inicializarCarnetModulo;

// ============================================================
// 16. INICIALIZACIÓN AL CARGAR (desde system.js)
// ============================================================

document.addEventListener('DOMContentLoaded', function() {
    // Esperar a que system.js y core.js estén listos
    setTimeout(inicializarCarnetModulo, 600);
});

console.log('[Carnet.js] Cargado y listo.');