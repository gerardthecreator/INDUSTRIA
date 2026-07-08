/**
 * ============================================================
 * FUNCTIONS.JS – UTILIDADES Y FUNCIONES AUXILIARES
 * ============================================================
 * Responsabilidades:
 *   - Formateo de moneda, números y fechas
 *   - Gestión de modales (confirmación, alertas)
 *   - Notificaciones tipo toast
 *   - Validaciones de datos
 *   - Helpers para selects dinámicos
 *   - Exportación a Excel
 *   - Generación de IDs
 *   - Utilidades para producción (campos, filas vacías)
 *   - Utilidades para texto (normalización, sanitización)
 *   - Funciones de manipulación de empleados
 *   - Envío de notificaciones a Telegram (NUEVO)
 * ============================================================
 */

'use strict';

// ============================================================
// 1. FORMATEO DE MONEDA Y NÚMEROS
// ============================================================

/**
 * Formatea un número como moneda (USD)
 * @param {number|string} amount - Cantidad a formatear
 * @returns {string} - Ej: $1,234.56
 */
function formatMoney(amount) {
    const num = parseNumber(amount);
    return '$' + num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Formatea un número con separadores de miles
 * @param {number} num - Número a formatear
 * @param {number} decimals - Decimales (por defecto 0)
 * @returns {string}
 */
function formatNumber(num, decimals = 0) {
    return Number(num || 0).toLocaleString('es-ES', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    });
}

/**
 * Convierte un string a número, devolviendo 0 si no es válido
 * @param {string|number} val
 * @returns {number}
 */
function parseNumber(val) {
    const num = parseFloat(val);
    return isNaN(num) ? 0 : num;
}

// ============================================================
// 2. FORMATEO DE FECHAS
// ============================================================

/**
 * Formatea una fecha YYYY-MM-DD a DD/MM/YYYY
 * @param {string} dateStr
 * @returns {string}
 */
function formatDate(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return dateStr;
}

/**
 * Formatea una fecha a formato largo (ej: 1 de enero de 2026)
 * @param {string} dateStr - YYYY-MM-DD
 * @returns {string}
 */
function formatDateLong(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
    });
}

/**
 * Obtiene la fecha actual en formato YYYY-MM-DD
 * @returns {string}
 */
function getCurrentDate() {
    return new Date().toISOString().split('T')[0];
}

/**
 * Obtiene la semana actual en formato YYYY-WW
 * @returns {string}
 */
function getCurrentWeek() {
    const now = new Date();
    const year = now.getFullYear();
    const week = Math.ceil((((now - new Date(year, 0, 1)) / 86400000) + 1) / 7);
    return `${year}-W${String(week).padStart(2, '0')}`;
}

/**
 * Obtiene el rango de fechas de una semana
 * @param {string} weekStr - YYYY-WW
 * @returns {{ start: string, end: string }}
 */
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

/**
 * Obtiene una etiqueta legible para una semana
 * @param {string} weekStr
 * @returns {string}
 */
function getWeekLabel(weekStr) {
    const range = getWeekRange(weekStr);
    return `Semana del ${formatDate(range.start)} al ${formatDate(range.end)}`;
}

/**
 * Obtiene todos los días entre dos fechas
 * @param {string} startStr - YYYY-MM-DD
 * @param {string} endStr - YYYY-MM-DD
 * @returns {string[]}
 */
function getDaysBetween(startStr, endStr) {
    const start = new Date(startStr + 'T00:00:00');
    const end = new Date(endStr + 'T23:59:59');
    const days = [];
    const current = new Date(start);
    while (current <= end) {
        days.push(current.toISOString().split('T')[0]);
        current.setDate(current.getDate() + 1);
    }
    return days;
}

/**
 * Determina si un día es fin de semana
 * @param {string} dateStr - YYYY-MM-DD
 * @returns {boolean}
 */
function isWeekend(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    const day = d.getDay();
    return day === 0 || day === 6;
}

/**
 * Obtiene el tipo de día (weekday/weekend)
 * @param {string} dateStr
 * @returns {string}
 */
function getDayType(dateStr) {
    return isWeekend(dateStr) ? 'weekend' : 'weekday';
}

// ============================================================
// 3. GENERACIÓN DE IDS
// ============================================================

/**
 * Genera un ID único basado en timestamp y random
 * @returns {string}
 */
function generateId() {
    return 'id_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// ============================================================
// 4. MODALES Y CONFIRMACIONES
// ============================================================

let confirmCallback = null;

/**
 * Muestra un modal de confirmación
 * @param {string} titulo - Título del modal
 * @param {string} mensaje - Mensaje HTML
 * @param {Function} callback - Función a ejecutar al confirmar
 */
function mostrarConfirm(titulo, mensaje, callback) {
    const tituloEl = document.getElementById('confirm-titulo');
    const mensajeEl = document.getElementById('confirm-mensaje');
    if (tituloEl) tituloEl.textContent = titulo || 'Confirmar';
    if (mensajeEl) mensajeEl.innerHTML = mensaje || '<p>¿Está seguro?</p>';
    confirmCallback = callback || null;
    const modal = document.getElementById('modal-confirm');
    if (modal) modal.classList.add('show');
}

/**
 * Cierra el modal de confirmación
 */
function cerrarConfirm() {
    const modal = document.getElementById('modal-confirm');
    if (modal) modal.classList.remove('show');
    confirmCallback = null;
    const btn = document.getElementById('confirm-btn');
    if (btn) {
        btn.textContent = 'Confirmar';
        btn.className = 'btn btn-danger';
    }
}

/**
 * Ejecuta la acción de confirmación
 */
function ejecutarConfirm() {
    if (typeof confirmCallback === 'function') {
        confirmCallback();
    }
    cerrarConfirm();
}

/**
 * Muestra una notificación tipo toast
 * @param {string} mensaje
 * @param {string} tipo - 'success' | 'danger' | 'warning' | 'info'
 */
function mostrarNotificacion(mensaje, tipo = 'info') {
    let container = document.getElementById('notification-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'notification-container';
        container.className = 'notification-container';
        document.body.appendChild(container);
    }

    const colors = {
        success: { bg: '#ecfdf5', border: '#10b981', text: '#065f46' },
        danger: { bg: '#fef2f2', border: '#ef4444', text: '#991b1b' },
        warning: { bg: '#fffbeb', border: '#f59e0b', text: '#92400e' },
        info: { bg: '#eff6ff', border: '#3b82f6', text: '#1e40af' }
    };

    const color = colors[tipo] || colors.info;

    const notif = document.createElement('div');
    notif.className = `toast toast-${tipo}`;
    notif.style.cssText = `
        background: ${color.bg};
        border-left: 4px solid ${color.border};
        color: ${color.text};
        padding: 12px 16px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        font-size: 0.85rem;
        animation: slideIn 0.3s ease;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-family: var(--font-main, 'Inter', sans-serif);
        pointer-events: auto;
    `;
    notif.innerHTML = `
        <span>${mensaje}</span>
        <button class="toast-close" onclick="this.parentElement.remove()" style="background:none;border:none;cursor:pointer;font-size:1.2rem;color:${color.text};padding:0 0 0 12px;opacity:0.6;">&times;</button>
    `;

    container.appendChild(notif);

    setTimeout(() => {
        if (notif.parentElement) {
            notif.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => notif.remove(), 300);
        }
    }, 5000);
}

// ============================================================
// 5. SELECTS DINÁMICOS
// ============================================================

/**
 * Llena un select con opciones de cargos
 * @param {string} selectId - ID del elemento select
 * @param {string} selected - Valor seleccionado por defecto
 */
function llenarSelectCargos(selectId, selected = '') {
    const select = document.getElementById(selectId);
    if (!select) return;
    const config = getConfig();
    const cargos = config.cargos || [];
    select.innerHTML = '';
    cargos.forEach(cargo => {
        const opt = document.createElement('option');
        opt.value = cargo;
        opt.textContent = cargo;
        if (cargo === selected) opt.selected = true;
        select.appendChild(opt);
    });
}

/**
 * Llena un select con opciones de departamentos
 * @param {string} selectId - ID del elemento select
 * @param {string} selected - Valor seleccionado por defecto
 */
function llenarSelectDepartamentos(selectId, selected = '') {
    const select = document.getElementById(selectId);
    if (!select) return;
    const config = getConfig();
    const deptos = config.departamentos || [];
    const labels = {
        'plastico': 'Plástico',
        'pelicula': 'Película',
        'carton-nacional': 'Cartón Nacional',
        'carton-importado': 'Cartón Importado',
        'transporte': 'Transporte',
        'administracion': 'Administración'
    };
    select.innerHTML = '';
    deptos.forEach(depto => {
        const opt = document.createElement('option');
        opt.value = depto;
        opt.textContent = labels[depto] || depto;
        if (depto === selected) opt.selected = true;
        select.appendChild(opt);
    });
}

/**
 * Llena un select con opciones de empleados de un departamento
 * @param {string} selectId - ID del elemento select
 * @param {string} departamento - Departamento a filtrar
 * @param {string} selected - ID seleccionado por defecto
 */
function llenarSelectEmpleados(selectId, departamento = null, selected = '') {
    const select = document.getElementById(selectId);
    if (!select) return;
    let empleados = getEmpleados().filter(e => e.estado === 'activo');
    if (departamento) {
        empleados = empleados.filter(e => e.departamento === departamento);
    }
    select.innerHTML = '<option value="">-- Seleccionar --</option>';
    empleados.forEach(emp => {
        const opt = document.createElement('option');
        opt.value = emp.id;
        opt.textContent = emp.nombres + ' ' + emp.apellidos;
        if (emp.id === selected) opt.selected = true;
        select.appendChild(opt);
    });
}

/**
 * Llena un select con opciones de clientes
 * @param {string} selectId - ID del elemento select
 * @param {string} selected - Nombre seleccionado por defecto
 */
function llenarSelectClientes(selectId, selected = '') {
    const select = document.getElementById(selectId);
    if (!select) return;
    const clientes = getClientes() || [];
    select.innerHTML = '<option value="">-- Seleccionar Cliente --</option>';
    clientes.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.name;
        opt.textContent = c.name;
        if (c.name === selected) opt.selected = true;
        select.appendChild(opt);
    });
}

// ============================================================
// 6. MANIPULACIÓN DE EMPLEADOS
// ============================================================

/**
 * Actualiza un campo de un empleado y guarda
 * @param {string} id - ID del empleado
 * @param {string} campo - Nombre del campo
 * @param {*} valor - Nuevo valor
 * @param {string} departamento - Opcional, para refrescar la vista
 */
function actualizarEmpleado(id, campo, valor, departamento = null) {
    const emp = getEmpleadoById(id);
    if (!emp) return;

    const numericos = ['diasTrabajados', 'horasExtras', 'ausencias', 'descuentosManuales', 'bonos', 'sueldoSemanal', 'sueldoSemanalIndividual', 'sueldoSemanalTransporte', 'precioKgIndividual', 'kilos', 'diasLV', 'diasSD', 'comisiones', 'descuento', 'sueldoBaseDiario'];
    if (numericos.includes(campo)) {
        emp[campo] = parseNumber(valor);
    } else if (campo === 'motivo') {
        emp[campo] = valor;
    } else {
        emp[campo] = valor;
    }

    guardarEmpleados(getEmpleados());
    const activeTab = document.querySelector('.tab-pane.active');
    if (activeTab && typeof refrescarModulo === 'function') {
        const tabId = activeTab.id.replace('tab-', '');
        refrescarModulo(tabId);
    }
    if (typeof renderDashboard === 'function') renderDashboard();
}

/**
 * Cambia el tipo de pago de un empleado de producción
 * @param {string} id - ID del empleado
 * @param {string} nuevoTipo - 'kilo' o 'semanal'
 */
function cambiarTipoPagoProduccion(id, nuevoTipo) {
    const emp = getEmpleadoById(id);
    if (!emp || emp.departamento === 'transporte') return;

    emp.tipoPago = nuevoTipo;
    if (nuevoTipo === 'kilo') {
        emp.sueldoSemanalIndividual = 0;
        emp.diasLV = 0;
        emp.diasSD = 0;
        emp.horasExtras = 0;
        emp.comisiones = 0;
    } else {
        emp.precioKgIndividual = null;
        emp.kilos = 0;
    }
    guardarEmpleados(getEmpleados());
    mostrarNotificacion(`✅ Tipo de pago cambiado a ${nuevoTipo === 'kilo' ? 'Por Kilo' : 'Semanal'}`, 'success');
    const activeTab = document.querySelector('.tab-pane.active');
    if (activeTab && typeof refrescarModulo === 'function') {
        const tabId = activeTab.id.replace('tab-', '');
        refrescarModulo(tabId);
    }
    if (typeof renderConfigEmpleados === 'function') renderConfigEmpleados();
}

/**
 * Cambia el tipo de transporte de un empleado
 * @param {string} id - ID del empleado
 * @param {string} nuevoTipo - 'chofer' o 'mecanico'
 */
function cambiarTipoTransporte(id, nuevoTipo) {
    const emp = getEmpleadoById(id);
    if (!emp || emp.departamento !== 'transporte') return;

    emp.tipoTransporte = nuevoTipo;
    guardarEmpleados(getEmpleados());
    mostrarNotificacion(`✅ Tipo de transporte cambiado a ${nuevoTipo === 'chofer' ? 'Chofer' : 'Mecánico'}`, 'success');
    if (typeof renderTransporte === 'function') renderTransporte();
}

// ============================================================
// 7. EXPORTACIÓN A EXCEL
// ============================================================

/**
 * Exporta datos a un archivo Excel
 * @param {Array} data - Array de objetos
 * @param {string} nombreArchivo - Nombre del archivo (sin extensión)
 * @param {string} nombreHoja - Nombre de la hoja
 */
function exportarExcel(data, nombreArchivo = 'reporte', nombreHoja = 'Datos') {
    if (typeof XLSX === 'undefined') {
        mostrarNotificacion('⚠️ La librería XLSX no está cargada', 'danger');
        return;
    }

    if (!data || data.length === 0) {
        mostrarNotificacion('⚠️ No hay datos para exportar', 'warning');
        return;
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    const colWidths = [];
    Object.keys(data[0]).forEach(key => {
        let maxLen = key.length;
        data.forEach(row => {
            const val = row[key] !== undefined ? String(row[key]).length : 0;
            if (val > maxLen) maxLen = val;
        });
        colWidths.push({ wch: Math.min(Math.max(maxLen + 2, 12), 50) });
    });
    ws['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, nombreHoja);
    XLSX.writeFile(wb, `${nombreArchivo}_${getCurrentDate()}.xlsx`);
    mostrarNotificacion(`✅ Excel exportado: ${nombreArchivo}`, 'success');
}

// ============================================================
// 8. VALIDACIONES
// ============================================================

/**
 * Valida que un campo no esté vacío
 * @param {string} valor
 * @param {string} nombreCampo
 * @returns {boolean}
 */
function validarRequerido(valor, nombreCampo = 'Campo') {
    if (!valor || !valor.toString().trim()) {
        mostrarNotificacion(`⚠️ ${nombreCampo} es obligatorio`, 'warning');
        return false;
    }
    return true;
}

/**
 * Valida que un valor sea un número positivo
 * @param {*} valor
 * @param {string} nombreCampo
 * @returns {boolean}
 */
function validarPositivo(valor, nombreCampo = 'Valor') {
    const num = parseNumber(valor);
    if (num < 0) {
        mostrarNotificacion(`⚠️ ${nombreCampo} no puede ser negativo`, 'warning');
        return false;
    }
    return true;
}

/**
 * Valida que un valor sea un número mayor que cero
 * @param {*} valor
 * @param {string} nombreCampo
 * @returns {boolean}
 */
function validarMayorQueCero(valor, nombreCampo = 'Valor') {
    const num = parseNumber(valor);
    if (num <= 0) {
        mostrarNotificacion(`⚠️ ${nombreCampo} debe ser mayor a 0`, 'warning');
        return false;
    }
    return true;
}

/**
 * Valida que una fecha sea válida
 * @param {string} fecha
 * @returns {boolean}
 */
function validarFecha(fecha) {
    if (!fecha) return false;
    const d = new Date(fecha + 'T00:00:00');
    return d instanceof Date && !isNaN(d);
}

// ============================================================
// 9. RENDERIZADO DE TABLAS (Helper)
// ============================================================

/**
 * Renderiza una tabla con datos genéricos
 * @param {string} tbodyId - ID del tbody
 * @param {Array} data - Array de objetos
 * @param {Array} columnas - Array de { key, label, formatter? }
 */
function renderizarTablaGenerica(tbodyId, data, columnas) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;

    if (!data || data.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${columnas.length}" class="text-center text-muted">No hay datos</td></tr>`;
        return;
    }

    let html = '';
    data.forEach(row => {
        html += '<tr>';
        columnas.forEach(col => {
            let valor = row[col.key] !== undefined ? row[col.key] : '';
            if (col.formatter && typeof col.formatter === 'function') {
                valor = col.formatter(valor, row);
            }
            html += `<td>${valor}</td>`;
        });
        html += '</tr>';
    });

    tbody.innerHTML = html;
}

// ============================================================
// 10. FUNCIONES PARA CARNET
// ============================================================

/**
 * Obtiene los datos de un empleado para el carnet
 * @param {string} id - ID del empleado
 * @returns {Object|null}
 */
function getDatosCarnet(id) {
    const emp = getEmpleadoById(id);
    if (!emp) return null;

    return {
        nombre: (emp.nombres || '') + ' ' + (emp.apellidos || ''),
        cedula: emp.cedula || 'N/A',
        cargo: emp.cargo || 'N/A',
        departamento: emp.departamento || 'N/A',
        foto: emp.foto || null,
        fechaIngreso: emp.fechaIngreso || ''
    };
}

/**
 * Ajusta el tamaño de la fuente del nombre según su longitud
 * @param {string} nombre
 * @param {HTMLElement} elemento - Elemento donde se muestra el nombre
 */
function ajustarTamanioNombre(nombre, elemento) {
    if (!elemento) return;
    elemento.className = 'worker-name';
    elemento.style.overflow = '';
    elemento.style.textOverflow = '';
    elemento.style.maxWidth = '';
    elemento.style.whiteSpace = '';

    const longitud = nombre.length;
    if (longitud <= 12) elemento.classList.add('size-xl');
    else if (longitud <= 16) elemento.classList.add('size-lg');
    else if (longitud <= 20) elemento.classList.add('size-md');
    else if (longitud <= 25) elemento.classList.add('size-sm');
    else {
        elemento.classList.add('size-xs');
        elemento.style.overflow = 'hidden';
        elemento.style.textOverflow = 'ellipsis';
        elemento.style.maxWidth = '100%';
        elemento.style.whiteSpace = 'normal';
        elemento.style.wordBreak = 'break-word';
    }
}

// ============================================================
// 11. FUNCIONES PARA PRODUCCIÓN (RECEPCIÓN/DESPACHO)
// ============================================================

/**
 * Obtiene los campos de recepción para un departamento
 * @param {string} departamento
 * @returns {string[]}
 */
function getCamposReception(departamento) {
    const map = {
        'plastico': ['gabera', 'toboColor', 'toboBlanco', 'sopBlanco', 'sopMixto', 'pp', 'tanque', 'carboya', 'basura'],
        'pelicula': ['blanca', 'color'],
        'carton-nacional': ['carton', 'archivo'],
        'carton-importado': ['carton', 'archivo']
    };
    return map[departamento] || [];
}

/**
 * Obtiene los campos de despacho para un departamento
 * @param {string} departamento
 * @returns {string[]}
 */
function getCamposDispatch(departamento) {
    const map = {
        'plastico': ['ppColor', 'ppNegro', 'sopColor', 'sopBlanco', 'toboColor', 'gavera', 'toboBlanco'],
        'pelicula': ['aguaPanela', 'peletizado'],
        'carton-nacional': ['cantidad'],
        'carton-importado': ['cajaGrande', 'cajaPequena']
    };
    return map[departamento] || [];
}

/**
 * Obtiene una fila de recepción vacía para un departamento
 * @param {string} departamento
 * @returns {Object}
 */
function getReceptionRowEmpty(departamento) {
    const row = {
        id: generateId(),
        fecha: getCurrentDate(),
        cliente: '',
        chofer: ''
    };
    const campos = getCamposReception(departamento);
    campos.forEach(campo => {
        row[campo] = 0;
    });
    row.totalKg = 0;
    row.totalMoney = 0;
    return row;
}

/**
 * Obtiene una fila de despacho vacía para un departamento
 * @param {string} departamento
 * @returns {Object}
 */
function getDispatchRowEmpty(departamento) {
    const row = {
        id: generateId(),
        fecha: getCurrentDate(),
        cliente: ''
    };
    const campos = getCamposDispatch(departamento);
    campos.forEach(campo => {
        row[campo] = 0;
    });
    row.totalKg = 0;
    row.totalMoney = 0;
    return row;
}

// ============================================================
// 12. UTILIDADES DE TEXTO (Sanitización y Normalización)
// ============================================================

/**
 * Sanitiza texto para evitar XSS (escapa HTML)
 * @param {string} texto
 * @returns {string}
 */
function sanitizar(texto) {
    if (!texto) return '';
    const div = document.createElement('div');
    div.textContent = texto;
    return div.innerHTML;
}

/**
 * Normaliza un texto (minúsculas, sin acentos, sin espacios extra)
 * @param {string} texto
 * @returns {string}
 */
function normalizarTexto(texto) {
    return (texto || '')
        .toString()
        .toLowerCase()
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Compara dos nombres de forma flexible
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function nombresSimilares(a, b) {
    return normalizarTexto(a) === normalizarTexto(b);
}

// ============================================================
// 13. FUNCIÓN PARA GENERAR PDF (BASE)
// ============================================================

/**
 * Genera un PDF profesional usando jsPDF y autoTable
 * @param {Object} config - Configuración del PDF
 * @param {string} config.titulo - Título del reporte
 * @param {string} config.subtitulo - Subtítulo (opcional)
 * @param {Array} config.headers - Array de nombres de columnas
 * @param {Array} config.rows - Array de filas (cada fila es un array)
 * @param {Array} config.totales - Array de { label, value, bold? }
 * @param {Array} config.firmas - Array de textos para firmas
 * @param {string} config.nombreArchivo - Nombre del archivo PDF
 * @param {Object} config.empresa - Datos de la empresa (opcional)
 */
function generarPDF(config) {
    if (typeof window.jspdf === 'undefined' || typeof window.jspdf.jsPDF === 'undefined') {
        mostrarNotificacion('⚠️ La librería jspdf no está cargada.', 'danger');
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 14;
    let y = 20;

    const empresa = config.empresa || getConfig().empresa || {};

    // Logo
    if (empresa.logo) {
        try {
            doc.addImage(empresa.logo, 'PNG', margin, y, 45, 25);
        } catch (e) {
            console.log('Error adding logo to PDF', e);
        }
    }

    // Datos de empresa
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(empresa.nombre || 'EMPRESA', pageWidth - margin, y + 8, { align: 'right' });
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    if (empresa.rif) doc.text(`RIF: ${empresa.rif}`, pageWidth - margin, y + 14, { align: 'right' });
    if (empresa.direccion) doc.text(empresa.direccion, pageWidth - margin, y + 19, { align: 'right' });
    if (empresa.telefono) doc.text(`Tel: ${empresa.telefono}`, pageWidth - margin, y + 24, { align: 'right' });
    y += 30;

    // Línea separadora
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    // Título
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(config.titulo || 'REPORTE', pageWidth / 2, y, { align: 'center' });
    y += 6;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    if (config.subtitulo) {
        doc.text(config.subtitulo, pageWidth / 2, y, { align: 'center' });
        y += 6;
    }
    doc.text(`Fecha Emisión: ${new Date().toLocaleDateString('es-ES')}`, pageWidth / 2, y, { align: 'center' });
    y += 10;

    // Filtros (si existen)
    if (config.filtros) {
        doc.setFontSize(8);
        doc.setTextColor(80);
        doc.text(`Filtros: ${config.filtros}`, margin, y);
        y += 8;
        doc.setTextColor(0);
    }

    // Tabla
    const headers = config.headers || ['Descripción', 'Monto'];
    const rows = config.rows || [];
    const columnStyles = {};
    if (headers.length > 0) {
        columnStyles[headers.length - 1] = { halign: 'right' };
    }

    doc.autoTable({
        head: [headers],
        body: rows,
        startY: y,
        theme: 'grid',
        headStyles: {
            fillColor: [30, 41, 59],
            textColor: 255,
            fontSize: 8,
            fontStyle: 'bold'
        },
        bodyStyles: { fontSize: 8 },
        columnStyles: columnStyles
    });

    let finalY = doc.lastAutoTable.finalY + 10;

    // Totales
    if (config.totales && config.totales.length > 0) {
        doc.setFontSize(10);
        config.totales.forEach((item, index) => {
            doc.setFont('helvetica', item.bold ? 'bold' : 'normal');
            const text = `${item.label}: ${item.value}`;
            doc.text(text, pageWidth - margin, finalY + 5 + (index * 6), { align: 'right' });
        });
        finalY += config.totales.length * 6 + 10;
    }

    // Firmas
    const signatureY = Math.max(finalY + 20, 230);
    doc.setLineWidth(0.5);
    doc.line(margin, signatureY, margin + 70, signatureY);
    doc.line(pageWidth - margin - 70, signatureY, pageWidth - margin, signatureY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const firmas = config.firmas || ['Firma del Trabajador', 'Administración'];
    if (firmas.length >= 2) {
        doc.text(firmas[0], margin + 35, signatureY + 6, { align: 'center' });
        doc.text(firmas[1], pageWidth - margin - 35, signatureY + 6, { align: 'center' });
    } else {
        doc.text('Firma del Trabajador', margin + 35, signatureY + 6, { align: 'center' });
        doc.text('Administración', pageWidth - margin - 35, signatureY + 6, { align: 'center' });
    }

    // Pie de página
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(
        `${empresa.nombre || 'Empresa'} · Documento generado el ${new Date().toLocaleString()}`,
        pageWidth / 2, 280, { align: 'center' }
    );

    const nombreArchivo = config.nombreArchivo || `Reporte_${getCurrentDate()}.pdf`;
    doc.save(nombreArchivo);
}

// ============================================================
// 14. ENVÍO DE NOTIFICACIONES A TELEGRAM (NUEVO CON LOGS)
// ============================================================

/**
 * Envía una notificación a Telegram usando la configuración guardada.
 * Verifica que el evento esté habilitado y que el bot esté configurado.
 * @param {string} mensaje - Texto del mensaje (soporta Markdown)
 * @param {string} tipo - Tipo de evento ('viaje', 'recepcion', 'despacho', 'mantenimiento', 'critico', 'nomina')
 */
function enviarTelegram(mensaje, tipo = 'info') {
    const token = localStorage.getItem('telegram_token');
    const chatId = localStorage.getItem('telegram_chatid');
    const eventos = localStorage.getItem('telegram_eventos') || '';

    // Verificar configuración básica
    if (!token || !chatId) {
        console.warn('[Telegram] No configurado. Token o Chat ID faltante.');
        console.log(`   Token: ${token ? '✅ Configurado' : '❌ Faltante'}`);
        console.log(`   Chat ID: ${chatId ? '✅ Configurado' : '❌ Faltante'}`);
        return;
    }

    // Verificar si este tipo de evento está habilitado
    if (eventos) {
        const eventosList = eventos.split(',');
        if (!eventosList.includes(tipo)) {
            console.log(`[Telegram] Evento "${tipo}" no habilitado. Eventos activos: ${eventosList.join(', ')}`);
            return;
        }
    } else {
        console.log('[Telegram] No hay eventos configurados. Enviando de todas formas.');
    }

    // Construir mensaje completo con fecha
    const fecha = new Date().toLocaleString('es-ES');
    const mensajeCompleto = `📋 *${fecha}*\n\n${mensaje}`;

    // Logs de depuración
    console.log('[Telegram] Enviando mensaje...');
    console.log(`   Tipo: ${tipo}`);
    console.log(`   Chat ID: ${chatId}`);
    console.log(`   Longitud mensaje: ${mensajeCompleto.length} caracteres`);
    console.log(`   Mensaje (primeros 150 chars): ${mensajeCompleto.substring(0, 150)}...`);

    // Enviar a Telegram
    fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            chat_id: chatId,
            text: mensajeCompleto,
            parse_mode: 'Markdown'
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.ok) {
            console.log(`[Telegram] ✅ Mensaje enviado correctamente (${tipo})`);
        } else {
            console.error('[Telegram] ❌ Error de Telegram:', data.description);
            console.error('   Código de error:', data.error_code);
        }
    })
    .catch(error => {
        console.error('[Telegram] ❌ Error de conexión:', error.message);
        console.error('   Verifica tu conexión a internet.');
    });
}

// ============================================================
// 15. EXPORTAR FUNCIONES AL ÁMBITO GLOBAL
// ============================================================

// Formateo
window.formatMoney = formatMoney;
window.formatNumber = formatNumber;
window.parseNumber = parseNumber;

// Fechas
window.formatDate = formatDate;
window.formatDateLong = formatDateLong;
window.getCurrentDate = getCurrentDate;
window.getCurrentWeek = getCurrentWeek;
window.getWeekRange = getWeekRange;
window.getWeekLabel = getWeekLabel;
window.getDaysBetween = getDaysBetween;
window.isWeekend = isWeekend;
window.getDayType = getDayType;

// IDs
window.generateId = generateId;

// Modales y notificaciones
window.mostrarConfirm = mostrarConfirm;
window.cerrarConfirm = cerrarConfirm;
window.ejecutarConfirm = ejecutarConfirm;
window.mostrarNotificacion = mostrarNotificacion;

// Selects
window.llenarSelectCargos = llenarSelectCargos;
window.llenarSelectDepartamentos = llenarSelectDepartamentos;
window.llenarSelectEmpleados = llenarSelectEmpleados;
window.llenarSelectClientes = llenarSelectClientes;

// Empleados
window.actualizarEmpleado = actualizarEmpleado;
window.cambiarTipoPagoProduccion = cambiarTipoPagoProduccion;
window.cambiarTipoTransporte = cambiarTipoTransporte;

// Exportación
window.exportarExcel = exportarExcel;

// Validaciones
window.validarRequerido = validarRequerido;
window.validarPositivo = validarPositivo;
window.validarMayorQueCero = validarMayorQueCero;
window.validarFecha = validarFecha;

// Tablas
window.renderizarTablaGenerica = renderizarTablaGenerica;

// Carnet
window.getDatosCarnet = getDatosCarnet;
window.ajustarTamanioNombre = ajustarTamanioNombre;

// Producción
window.getCamposReception = getCamposReception;
window.getCamposDispatch = getCamposDispatch;
window.getReceptionRowEmpty = getReceptionRowEmpty;
window.getDispatchRowEmpty = getDispatchRowEmpty;

// Texto
window.sanitizar = sanitizar;
window.normalizarTexto = normalizarTexto;
window.nombresSimilares = nombresSimilares;

// PDF
window.generarPDF = generarPDF;

// Telegram (NUEVO)
window.enviarTelegram = enviarTelegram;

// ============================================================
// FUNCIONES GLOBALES PARA EL BOTÓN FLOTANTE DE TELEGRAM
// ============================================================

/**
 * Envía TODOS los pendientes de TODOS los módulos a Telegram
 */
window.enviarTodosPendientesTelegram = function() {
    if (typeof enviarTodosPendientesTelegramGlobal === 'function') {
        enviarTodosPendientesTelegramGlobal();
    } else {
        console.warn('[Telegram] Función global no disponible');
    }
};

/**
 * Actualiza el contador del botón flotante
 */
window.actualizarContadorTelegramGlobal = function() {
    if (typeof actualizarContadorTelegram === 'function') {
        actualizarContadorTelegram();
    }
};

console.log('[Functions.js] Cargado y listo.');