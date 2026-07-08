/**
 * ============================================================
 * GENERAL.JS – CONFIGURACIÓN Y GESTIÓN DE MAESTROS
 * ============================================================
 * Responsabilidades:
 *   - Gestión de empleados (CRUD desde configuración)
 *   - Gestión de cargos y departamentos
 *   - Gestión de precios de compra y venta (globales y por cliente)
 *   - Gestión de clientes con precios personalizados por material
 *   - Configuración de empresa (nombre, RIF, dirección, teléfono, logo)
 *   - Configuración de Telegram (token, chat ID, eventos)
 *   - Importación/Exportación de datos en JSON
 *   - Limpieza total de datos
 *   - Sincronización con la lógica de producción y transporte
 *   - Configuración de sueldos base por departamento y descuento por ausencia (NUEVO)
 * ============================================================
 */

'use strict';

// ============================================================
// 1. GESTIÓN DE EMPLEADOS (TABLA EN CONFIGURACIÓN)
// ============================================================

/**
 * Renderiza la tabla de empleados en la pestaña de configuración
 */
function renderConfigEmpleados() {
    const tbody = document.getElementById('config-empleados-body');
    if (!tbody) return;

    const empleados = getEmpleados() || [];

    if (empleados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No hay empleados registrados</td></tr>';
        return;
    }

    let html = '';
    empleados.forEach(emp => {
        const estadoBadge = emp.estado === 'activo' ? 'badge-success' : 'badge-danger';
        const estadoLabel = emp.estado === 'activo' ? 'Activo' : 'Inactivo';
        const tipoPagoLabel = emp.tipoPago === 'kilo' ? 'Por Kilo' : (emp.departamento === 'transporte' ? 'Transporte' : 'Semanal');
        const valorPago = emp.tipoPago === 'kilo'
            ? (emp.precioKgIndividual ? formatMoney(emp.precioKgIndividual) : 'N/A')
            : (emp.sueldoSemanalIndividual || emp.sueldoSemanalTransporte ? formatMoney(emp.sueldoSemanalIndividual || emp.sueldoSemanalTransporte) : 'N/A');

        html += `
            <tr>
                <td><strong>${sanitizar((emp.nombres || '') + ' ' + (emp.apellidos || ''))}</strong></td>
                <td>${sanitizar(emp.cedula || 'N/A')}</td>
                <td><span class="badge badge-info">${sanitizar((emp.departamento || 'N/A').toUpperCase())}</span></td>
                <td>${sanitizar(emp.cargo || 'N/A')}</td>
                <td>${tipoPagoLabel}</td>
                <td>${valorPago}</td>
                <td><span class="badge ${estadoBadge}">${estadoLabel}</span></td>
                <td>
                    <button class="btn btn-sm btn-primary" onclick="editarEmpleadoDesdeConfig('${emp.id}')" title="Editar">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="eliminarEmpleadoDesdeConfig('${emp.id}')" title="Eliminar">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    });

    tbody.innerHTML = html;
}

/**
 * Edita un empleado desde la tabla de configuración
 * @param {string} id - ID del empleado
 */
function editarEmpleadoDesdeConfig(id) {
    const emp = getEmpleadoById(id);
    if (!emp) {
        mostrarNotificacion('⚠️ Empleado no encontrado', 'danger');
        return;
    }

    // Usar la función core de system.js (ya disponible globalmente)
    if (typeof abrirModalEmpleadoCore === 'function') {
        abrirModalEmpleadoCore(id);
    } else {
        mostrarNotificacion('⚠️ La función de edición no está disponible', 'danger');
    }
}

/**
 * Elimina un empleado desde la tabla de configuración
 * @param {string} id - ID del empleado
 */
function eliminarEmpleadoDesdeConfig(id) {
    const emp = getEmpleadoById(id);
    if (!emp) {
        mostrarNotificacion('⚠️ Empleado no encontrado', 'danger');
        return;
    }

    mostrarConfirm(
        '🗑️ Eliminar Empleado',
        `¿Está seguro de eliminar a <strong>${sanitizar((emp.nombres || '') + ' ' + (emp.apellidos || ''))}</strong>?<br>Esta acción no se puede deshacer.`,
        function() {
            const empleados = getEmpleados().filter(e => e.id !== id);
            guardarEmpleados(empleados);
            renderConfigEmpleados();
            mostrarNotificacion(`✅ Empleado ${(emp.nombres || '') + ' ' + (emp.apellidos || '')} eliminado`, 'success');
            if (typeof renderDashboard === 'function') renderDashboard();
            if (typeof renderNomina === 'function') renderNomina();
            if (typeof renderTransporte === 'function') renderTransporte();
            if (typeof llenarSelectsTransporte === 'function') llenarSelectsTransporte();
        }
    );
}

// ============================================================
// 2. GESTIÓN DE CARGOS
// ============================================================

/**
 * Renderiza la lista de cargos en configuración
 */
function renderCargos() {
    const container = document.getElementById('config-cargos-list');
    if (!container) return;

    const config = getConfig();
    const cargos = config.cargos || [];

    if (cargos.length === 0) {
        container.innerHTML = '<p class="text-muted text-center">No hay cargos registrados</p>';
        return;
    }

    let html = '';
    cargos.forEach((cargo, index) => {
        html += `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px solid var(--border-light);">
                <span>${sanitizar(cargo)}</span>
                <button class="btn btn-sm btn-danger" onclick="eliminarCargo(${index})" title="Eliminar">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
        `;
    });

    container.innerHTML = html;
}

/**
 * Agrega un nuevo cargo
 */
function agregarCargo() {
    const nombre = prompt('📋 Ingrese el nombre del nuevo cargo:');
    if (!nombre || !nombre.trim()) return;

    const config = getConfig();
    if (!config.cargos) config.cargos = [];

    const cargoLimpio = nombre.trim().toUpperCase();
    if (config.cargos.includes(cargoLimpio)) {
        mostrarNotificacion(`⚠️ El cargo "${cargoLimpio}" ya existe`, 'warning');
        return;
    }

    config.cargos.push(cargoLimpio);
    guardarConfig(config);
    renderCargos();
    actualizarSelectsCargosGlobal();
    mostrarNotificacion(`✅ Cargo "${cargoLimpio}" agregado`, 'success');
}

/**
 * Elimina un cargo
 * @param {number} index - Índice en el array
 */
function eliminarCargo(index) {
    const config = getConfig();
    if (!config.cargos || index >= config.cargos.length) return;

    const cargo = config.cargos[index];
    mostrarConfirm(
        '🗑️ Eliminar Cargo',
        `¿Está seguro de eliminar el cargo "<strong>${sanitizar(cargo)}</strong>"?<br>Los empleados con este cargo conservarán el nombre, pero ya no estará disponible para nuevos.`,
        function() {
            config.cargos.splice(index, 1);
            guardarConfig(config);
            renderCargos();
            actualizarSelectsCargosGlobal();
            mostrarNotificacion(`✅ Cargo "${cargo}" eliminado`, 'success');
        }
    );
}

/**
 * Actualiza todos los selects de cargos en la interfaz
 */
function actualizarSelectsCargosGlobal() {
    const selects = document.querySelectorAll('select[id$="-cargo"], select[id*="cargo"]');
    const config = getConfig();
    const cargos = config.cargos || [];
    selects.forEach(select => {
        const currentVal = select.value;
        select.innerHTML = '';
        cargos.forEach(cargo => {
            const opt = document.createElement('option');
            opt.value = cargo;
            opt.textContent = cargo;
            select.appendChild(opt);
        });
        if (currentVal && cargos.includes(currentVal)) {
            select.value = currentVal;
        }
    });
}

// ============================================================
// 3. GESTIÓN DE DEPARTAMENTOS (CORREGIDA)
// ============================================================

/**
 * Renderiza la lista de departamentos en configuración
 */
function renderDepartamentos() {
    const container = document.getElementById('config-deptos-list');
    if (!container) return;

    const config = getConfig();
    const deptos = config.departamentos || [];

    if (deptos.length === 0) {
        container.innerHTML = '<p class="text-muted text-center">No hay departamentos registrados</p>';
        return;
    }

    const labels = {
        'plastico': 'Plástico',
        'pelicula': 'Película',
        'carton-nacional': 'Cartón Nacional',
        'carton-importado': 'Cartón Importado',
        'transporte': 'Transporte',
        'administracion': 'Administración'
    };

    let html = '';
    deptos.forEach((depto, index) => {
        const label = labels[depto] || depto;
        const esDefault = ['plastico', 'pelicula', 'carton-nacional', 'carton-importado', 'transporte', 'administracion'].includes(depto);
        html += `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px solid var(--border-light);">
                <span>${sanitizar(label)} ${esDefault ? '<span style="font-size:0.6rem; color:var(--text-muted);">(por defecto)</span>' : ''}</span>
                ${!esDefault ? `<button class="btn btn-sm btn-danger" onclick="eliminarDepartamento(${index})" title="Eliminar"><i class="fa-solid fa-xmark"></i></button>` : '<span style="font-size:0.6rem; color:var(--text-muted);">sistema</span>'}
            </div>
        `;
    });

    container.innerHTML = html;
}

/**
 * Agrega un nuevo departamento (CORREGIDO)
 */
function agregarDepartamento() {
    const nombre = prompt('📋 Ingrese el nombre del nuevo departamento (ej: calidad, mantenimiento):');
    if (!nombre || !nombre.trim()) return;

    const config = getConfig();
    if (!config.departamentos) config.departamentos = [];

    const deptoLimpio = nombre.trim().toLowerCase().replace(/\s+/g, '-');
    if (config.departamentos.includes(deptoLimpio)) {
        mostrarNotificacion(`⚠️ El departamento "${deptoLimpio}" ya existe`, 'warning');
        return;
    }

    config.departamentos.push(deptoLimpio);
    guardarConfig(config);
    renderDepartamentos();
    actualizarSelectsDepartamentoGlobal();

    // 🔥 FORZAR ACTUALIZACIÓN DE NÓMINA
    if (typeof renderNomina === 'function') {
        renderNomina();
    }

    mostrarNotificacion(`✅ Departamento "${deptoLimpio}" agregado`, 'success');
}

/**
 * Elimina un departamento (con reasignación de empleados si tiene)
 * @param {number} index - Índice en el array
 */
function eliminarDepartamento(index) {
    const config = getConfig();
    if (!config.departamentos || index >= config.departamentos.length) return;

    const depto = config.departamentos[index];
    const empleados = getEmpleados().filter(e => e.departamento === depto);

    if (empleados.length > 0) {
        mostrarConfirm(
            '⚠️ Departamento con empleados',
            `El departamento "<strong>${sanitizar(depto)}</strong>" tiene ${empleados.length} empleados asignados.<br><br>
             ¿Desea reasignarlos a otro departamento o eliminarlos?`,
            function() {
                const nuevoDepto = prompt(`Ingrese el nombre del departamento al que desea reasignar los ${empleados.length} empleados (o deje en blanco para marcarlos como "sin departamento"):`);
                const empleadosActualizados = getEmpleados().map(e => {
                    if (e.departamento === depto) {
                        e.departamento = nuevoDepto && nuevoDepto.trim() ? nuevoDepto.trim().toLowerCase().replace(/\s+/g, '-') : 'sin-asignar';
                    }
                    return e;
                });
                guardarEmpleados(empleadosActualizados);
                config.departamentos.splice(index, 1);
                guardarConfig(config);
                renderDepartamentos();
                renderConfigEmpleados();
                actualizarSelectsDepartamentoGlobal();
                mostrarNotificacion(`✅ Departamento "${depto}" eliminado y empleados reasignados`, 'success');
            }
        );
    } else {
        mostrarConfirm(
            '🗑️ Eliminar Departamento',
            `¿Está seguro de eliminar el departamento "<strong>${sanitizar(depto)}</strong>"?`,
            function() {
                config.departamentos.splice(index, 1);
                guardarConfig(config);
                renderDepartamentos();
                actualizarSelectsDepartamentoGlobal();
                mostrarNotificacion(`✅ Departamento "${depto}" eliminado`, 'success');
            }
        );
    }
}

/**
 * Actualiza todos los selects de departamentos en la interfaz (CORREGIDO)
 * Incluye explícitamente el select de nómina para garantizar que se actualice
 */
function actualizarSelectsDepartamentoGlobal() {
    // Seleccionar todos los selects que contienen "departamento" en su id o name
    const selects = document.querySelectorAll('select[id$="-departamento"], select[id*="departamento"], select[name*="departamento"]');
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

    // Actualizar todos los selects encontrados
    selects.forEach(select => {
        const currentVal = select.value;
        // Limpiar opciones
        select.innerHTML = '';
        // Agregar opción "Todos" si el select es de filtro (contiene "filter" o "filtro")
        if (select.id && (select.id.includes('filter') || select.id.includes('filtro') || select.id === 'nomina-filter-dept')) {
            const optAll = document.createElement('option');
            optAll.value = 'all';
            optAll.textContent = 'Todos';
            select.appendChild(optAll);
        }
        // Agregar departamentos
        deptos.forEach(depto => {
            const opt = document.createElement('option');
            opt.value = depto;
            opt.textContent = labels[depto] || depto;
            select.appendChild(opt);
        });
        // Restaurar valor seleccionado si aún existe
        if (currentVal && deptos.includes(currentVal)) {
            select.value = currentVal;
        } else if (currentVal === 'all' && select.querySelector('option[value="all"]')) {
            select.value = 'all';
        }
    });

    // 🔥 ACTUALIZAR EXPLÍCITAMENTE EL SELECT DE NÓMINA (por si no fue capturado)
    const selectNomina = document.getElementById('nomina-filter-dept');
    if (selectNomina) {
        const currentVal = selectNomina.value;
        selectNomina.innerHTML = '';
        // Agregar "Todos"
        const optAll = document.createElement('option');
        optAll.value = 'all';
        optAll.textContent = 'Todos';
        selectNomina.appendChild(optAll);
        // Agregar departamentos
        deptos.forEach(depto => {
            const opt = document.createElement('option');
            opt.value = depto;
            opt.textContent = labels[depto] || depto;
            selectNomina.appendChild(opt);
        });
        // Restaurar valor seleccionado
        if (currentVal && (currentVal === 'all' || deptos.includes(currentVal))) {
            selectNomina.value = currentVal;
        } else {
            selectNomina.value = 'all';
        }
    }
}

// ============================================================
// 4. CONFIGURACIÓN DE EMPRESA
// ============================================================

/**
 * Carga los datos de la empresa en el formulario de configuración
 */
function cargarConfigEmpresa() {
    const config = getConfig();
    const empresa = config.empresa || {};

    document.getElementById('config-company-name').value = empresa.nombre || '';
    document.getElementById('config-company-rif').value = empresa.rif || '';
    document.getElementById('config-company-address').value = empresa.direccion || '';
    document.getElementById('config-company-phone').value = empresa.telefono || '';
}

/**
 * Guarda los datos de la empresa
 */
function guardarConfigEmpresa() {
    const config = getConfig();
    if (!config.empresa) config.empresa = {};

    config.empresa.nombre = document.getElementById('config-company-name').value.trim().toUpperCase();
    config.empresa.rif = document.getElementById('config-company-rif').value.trim().toUpperCase();
    config.empresa.direccion = document.getElementById('config-company-address').value.trim();
    config.empresa.telefono = document.getElementById('config-company-phone').value.trim();

    guardarConfig(config);
    mostrarNotificacion('✅ Datos de empresa guardados', 'success');
}

// ============================================================
// 5. CONFIGURACIÓN DE PRECIOS GLOBALES
// ============================================================

/**
 * Carga los precios globales en el formulario de configuración
 */
function cargarConfigPrecios() {
    const config = getConfig();
    const precios = config.precios || {};

    // Precios generales de transporte
    document.getElementById('config-dia-normal').value = precios.diaNormal || 10;
    document.getElementById('config-dia-fin-semana').value = precios.diaFinSemana || 12;
    document.getElementById('config-hora-extra').value = precios.horaExtra || 1.5;

    // Precios de compra globales
    const compra = precios.compraGlobal || {};
    // Plástico
    const plasticoCompra = compra.plastico || {};
    document.getElementById('config-precio-plastico-gabera').value = plasticoCompra.gabera || 0;
    document.getElementById('config-precio-plastico-toboColor').value = plasticoCompra.toboColor || 0;
    document.getElementById('config-precio-plastico-toboBlanco').value = plasticoCompra.toboBlanco || 0;
    document.getElementById('config-precio-plastico-sopBlanco').value = plasticoCompra.sopBlanco || 0;
    document.getElementById('config-precio-plastico-sopMixto').value = plasticoCompra.sopMixto || 0;
    document.getElementById('config-precio-plastico-pp').value = plasticoCompra.pp || 0;
    document.getElementById('config-precio-plastico-tanque').value = plasticoCompra.tanque || 0;
    document.getElementById('config-precio-plastico-carboya').value = plasticoCompra.carboya || 0;
    document.getElementById('config-precio-plastico-basura').value = plasticoCompra.basura || 0;

    // Película
    const peliculaCompra = compra.pelicula || {};
    document.getElementById('config-precio-pelicula-blanca').value = peliculaCompra.blanca || 0.30;
    document.getElementById('config-precio-pelicula-color').value = peliculaCompra.color || 0.25;

    // Cartón Nacional
    const cnCompra = compra.cartonNacional || {};
    document.getElementById('config-precio-cn-carton').value = cnCompra.carton || 0.10;
    document.getElementById('config-precio-cn-archivo').value = cnCompra.archivo || 0.05;

    // Cartón Importado
    const ciCompra = compra.cartonImportado || {};
    document.getElementById('config-precio-ci-carton').value = ciCompra.carton || 0.12;
    document.getElementById('config-precio-ci-archivo').value = ciCompra.archivo || 0.06;

    // Precios de venta globales
    const venta = precios.ventaGlobal || {};
    // Plástico
    const plasticoVenta = venta.plastico || {};
    document.getElementById('config-precio-plastico-ppColor').value = plasticoVenta.ppColor || 0;
    document.getElementById('config-precio-plastico-ppNegro').value = plasticoVenta.ppNegro || 0;
    document.getElementById('config-precio-plastico-sopColor').value = plasticoVenta.sopColor || 0;
    document.getElementById('config-precio-plastico-sopBlancoVenta').value = plasticoVenta.sopBlanco || 0;
    document.getElementById('config-precio-plastico-toboColorVenta').value = plasticoVenta.toboColor || 0;
    document.getElementById('config-precio-plastico-gavera').value = plasticoVenta.gavera || 0;
    document.getElementById('config-precio-plastico-toboBlancoVenta').value = plasticoVenta.toboBlanco || 0;

    // Película
    const peliculaVenta = venta.pelicula || {};
    document.getElementById('config-precio-pelicula-aguaPanela').value = peliculaVenta.aguaPanela || 0.50;
    document.getElementById('config-precio-pelicula-peletizado').value = peliculaVenta.peletizado || 0.60;

    // Cartón Nacional
    const cnVenta = venta.cartonNacional || {};
    document.getElementById('config-precio-cn-kg').value = cnVenta.kg || 0.15;

    // Cartón Importado
    const ciVenta = venta.cartonImportado || {};
    document.getElementById('config-precio-ci-cajaGrande').value = ciVenta.cajaGrande || 5.00;
    document.getElementById('config-precio-ci-cajaPequena').value = ciVenta.cajaPequena || 3.00;
}

/**
 * Guarda los precios generales (transporte)
 */
function guardarConfigPreciosGenerales() {
    const config = getConfig();
    if (!config.precios) config.precios = {};

    config.precios.diaNormal = parseNumber(document.getElementById('config-dia-normal').value) || 10;
    config.precios.diaFinSemana = parseNumber(document.getElementById('config-dia-fin-semana').value) || 12;
    config.precios.horaExtra = parseNumber(document.getElementById('config-hora-extra').value) || 1.5;

    guardarConfig(config);
    mostrarNotificacion('✅ Precios de transporte guardados', 'success');
}

/**
 * Guarda los precios de compra globales
 */
function guardarConfigPreciosCompra() {
    const config = getConfig();
    if (!config.precios) config.precios = {};
    if (!config.precios.compraGlobal) config.precios.compraGlobal = {};

    config.precios.compraGlobal.plastico = {
        gabera: parseNumber(document.getElementById('config-precio-plastico-gabera').value) || 0,
        toboColor: parseNumber(document.getElementById('config-precio-plastico-toboColor').value) || 0,
        toboBlanco: parseNumber(document.getElementById('config-precio-plastico-toboBlanco').value) || 0,
        sopBlanco: parseNumber(document.getElementById('config-precio-plastico-sopBlanco').value) || 0,
        sopMixto: parseNumber(document.getElementById('config-precio-plastico-sopMixto').value) || 0,
        pp: parseNumber(document.getElementById('config-precio-plastico-pp').value) || 0,
        tanque: parseNumber(document.getElementById('config-precio-plastico-tanque').value) || 0,
        carboya: parseNumber(document.getElementById('config-precio-plastico-carboya').value) || 0,
        basura: parseNumber(document.getElementById('config-precio-plastico-basura').value) || 0
    };

    config.precios.compraGlobal.pelicula = {
        blanca: parseNumber(document.getElementById('config-precio-pelicula-blanca').value) || 0.30,
        color: parseNumber(document.getElementById('config-precio-pelicula-color').value) || 0.25
    };

    config.precios.compraGlobal.cartonNacional = {
        carton: parseNumber(document.getElementById('config-precio-cn-carton').value) || 0.10,
        archivo: parseNumber(document.getElementById('config-precio-cn-archivo').value) || 0.05
    };

    config.precios.compraGlobal.cartonImportado = {
        carton: parseNumber(document.getElementById('config-precio-ci-carton').value) || 0.12,
        archivo: parseNumber(document.getElementById('config-precio-ci-archivo').value) || 0.06
    };

    guardarConfig(config);
    mostrarNotificacion('✅ Precios de compra globales guardados', 'success');
}

/**
 * Guarda los precios de venta globales
 */
function guardarConfigPreciosVenta() {
    const config = getConfig();
    if (!config.precios) config.precios = {};
    if (!config.precios.ventaGlobal) config.precios.ventaGlobal = {};

    config.precios.ventaGlobal.plastico = {
        ppColor: parseNumber(document.getElementById('config-precio-plastico-ppColor').value) || 0,
        ppNegro: parseNumber(document.getElementById('config-precio-plastico-ppNegro').value) || 0,
        sopColor: parseNumber(document.getElementById('config-precio-plastico-sopColor').value) || 0,
        sopBlanco: parseNumber(document.getElementById('config-precio-plastico-sopBlancoVenta').value) || 0,
        toboColor: parseNumber(document.getElementById('config-precio-plastico-toboColorVenta').value) || 0,
        gavera: parseNumber(document.getElementById('config-precio-plastico-gavera').value) || 0,
        toboBlanco: parseNumber(document.getElementById('config-precio-plastico-toboBlancoVenta').value) || 0
    };

    config.precios.ventaGlobal.pelicula = {
        aguaPanela: parseNumber(document.getElementById('config-precio-pelicula-aguaPanela').value) || 0.50,
        peletizado: parseNumber(document.getElementById('config-precio-pelicula-peletizado').value) || 0.60
    };

    config.precios.ventaGlobal.cartonNacional = {
        kg: parseNumber(document.getElementById('config-precio-cn-kg').value) || 0.15
    };

    config.precios.ventaGlobal.cartonImportado = {
        cajaGrande: parseNumber(document.getElementById('config-precio-ci-cajaGrande').value) || 5.00,
        cajaPequena: parseNumber(document.getElementById('config-precio-ci-cajaPequena').value) || 3.00
    };

    guardarConfig(config);
    mostrarNotificacion('✅ Precios de venta globales guardados', 'success');
}

// ============================================================
// 6. GESTIÓN DE CLIENTES Y PRECIOS POR CLIENTE (CORREGIDO)
// ============================================================

let clienteEditandoId = null;

/**
 * Renderiza la tabla de clientes en configuración
 */
function renderClientes() {
    const tbody = document.getElementById('clientes-config-body');
    if (!tbody) return;

    const clientes = getClientes() || [];

    if (clientes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No hay clientes registrados</td></tr>';
        document.getElementById('client-count').textContent = '0';
        return;
    }

    document.getElementById('client-count').textContent = clientes.length;

    let html = '';
    clientes.forEach(c => {
        // Obtener precios resumidos para mostrar
        const precioPlasticoCompra = c.precios?.plastico?.compra?.gabera || 0;
        const precioPeliculaCompra = c.precios?.pelicula?.compra?.blanca || 0;
        const precioCartonNacCompra = c.precios?.carton?.nacional?.compra || 0;
        const precioCartonImpCompra = c.precios?.carton?.importado?.compra || 0;

        html += `
            <tr>
                <td><strong>${sanitizar(c.name)}</strong></td>
                <td>${formatMoney(precioPlasticoCompra)}</td>
                <td>${formatMoney(precioPeliculaCompra)}</td>
                <td>${formatMoney(precioCartonNacCompra)}</td>
                <td>${formatMoney(precioCartonImpCompra)}</td>
                <td>
                    <button class="btn btn-sm btn-primary" onclick="editarCliente('${c.id}')" title="Editar">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="eliminarClienteDesdeConfig('${c.id}')" title="Eliminar">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    });

    tbody.innerHTML = html;
}

/**
 * Genera los campos de precios para el modal de cliente
 */
function generarCamposPreciosCliente() {
    // Plástico - Compra
    const plasticoCompra = ['gabera', 'toboColor', 'toboBlanco', 'sopBlanco', 'sopMixto', 'pp', 'tanque', 'carboya', 'basura'];
    // Plástico - Venta
    const plasticoVenta = ['ppColor', 'ppNegro', 'sopColor', 'sopBlanco', 'toboColor', 'gavera', 'toboBlanco'];
    // Película - Compra
    const peliculaCompra = ['blanca', 'color'];
    // Película - Venta
    const peliculaVenta = ['aguaPanela', 'peletizado'];
    // Cartón Nacional - Compra
    const cartonNacCompra = ['carton', 'archivo'];
    // Cartón Nacional - Venta
    const cartonNacVenta = ['kg'];
    // Cartón Importado - Compra
    const cartonImpCompra = ['carton', 'archivo'];
    // Cartón Importado - Venta
    const cartonImpVenta = ['cajaGrande', 'cajaPequena'];

    const labels = {
        'gabera': 'Gabera',
        'toboColor': 'Tobo Color',
        'toboBlanco': 'Tobo Blanco',
        'sopBlanco': 'Soplado Blanco',
        'sopMixto': 'Soplado Mixto',
        'pp': 'PP',
        'tanque': 'Tanque',
        'carboya': 'Carboya',
        'basura': 'Basura',
        'ppColor': 'PP Color',
        'ppNegro': 'PP Negro',
        'sopColor': 'Soplado Color',
        'gavera': 'Gavera',
        'blanca': 'Blanca',
        'color': 'Color',
        'aguaPanela': 'Agua Panela',
        'peletizado': 'Peletizado',
        'carton': 'Cartón',
        'archivo': 'Archivo',
        'kg': 'Kg',
        'cajaGrande': 'Caja Grande',
        'cajaPequena': 'Caja Pequeña'
    };

    // Generar HTML para cada pestaña
    function generarTab(tabName, camposCompra, camposVenta) {
        let html = `<h5 style="font-size:0.9rem; margin-bottom:8px; color:var(--info);">Precios de Compra</h5>`;
        html += `<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:12px;">`;
        camposCompra.forEach(campo => {
            html += `
                <div>
                    <label style="font-size:0.65rem;">${labels[campo] || campo}</label>
                    <input type="number" step="0.01" class="cliente-precio" data-tab="${tabName}" data-tipo="compra" data-campo="${campo}" value="0" style="width:100%; padding:4px 6px; border:1px solid var(--border); border-radius:4px; font-size:0.8rem;">
                </div>
            `;
        });
        html += `</div>`;

        html += `<h5 style="font-size:0.9rem; margin-bottom:8px; color:var(--success);">Precios de Venta</h5>`;
        html += `<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:12px;">`;
        camposVenta.forEach(campo => {
            html += `
                <div>
                    <label style="font-size:0.65rem;">${labels[campo] || campo}</label>
                    <input type="number" step="0.01" class="cliente-precio" data-tab="${tabName}" data-tipo="venta" data-campo="${campo}" value="0" style="width:100%; padding:4px 6px; border:1px solid var(--border); border-radius:4px; font-size:0.8rem;">
                </div>
            `;
        });
        html += `</div>`;
        return html;
    }

    // Asignar HTML a cada pestaña
    document.getElementById('cliente-tab-plastico').innerHTML = generarTab('plastico', plasticoCompra, plasticoVenta);
    document.getElementById('cliente-tab-pelicula').innerHTML = generarTab('pelicula', peliculaCompra, peliculaVenta);
    document.getElementById('cliente-tab-carton-nacional').innerHTML = generarTab('carton-nacional', cartonNacCompra, cartonNacVenta);
    document.getElementById('cliente-tab-carton-importado').innerHTML = generarTab('carton-importado', cartonImpCompra, cartonImpVenta);
}

/**
 * Abre el modal de cliente (nuevo o edición)
 * @param {string|null} id - ID del cliente a editar (null para nuevo)
 */
function abrirModalCliente(id = null) {
    const modal = document.getElementById('modal-cliente');
    if (!modal) {
        mostrarNotificacion('⚠️ Modal de cliente no encontrado', 'danger');
        return;
    }

    clienteEditandoId = id;

    // Resetear formulario
    document.getElementById('cliente-id').value = '';
    document.getElementById('cliente-nombre').value = '';

    // Generar campos de precios
    generarCamposPreciosCliente();

    // Cambiar título y botón
    const titulo = document.getElementById('modal-cliente-titulo');
    if (id) {
        titulo.innerHTML = '<i class="fa-solid fa-user-edit"></i> Editar Cliente';
        cargarClienteEnModal(id);
    } else {
        titulo.innerHTML = '<i class="fa-solid fa-user-plus"></i> Agregar Cliente';
    }

    // Asegurar que la primera pestaña esté activa
    cambiarTabCliente('plastico');

    modal.classList.add('show');
}

/**
 * Cierra el modal de cliente
 */
function cerrarModalCliente() {
    const modal = document.getElementById('modal-cliente');
    if (modal) modal.classList.remove('show');
    clienteEditandoId = null;
}

/**
 * Carga los datos de un cliente en el modal
 * @param {string} id - ID del cliente
 */
function cargarClienteEnModal(id) {
    const cliente = getClienteById(id);
    if (!cliente) return;

    document.getElementById('cliente-id').value = cliente.id;
    document.getElementById('cliente-nombre').value = cliente.name;

    const precios = cliente.precios || {};

    // Función para cargar precios en los inputs
    function cargarPrecios(tab, tipo, campos, valores) {
        campos.forEach(campo => {
            const input = document.querySelector(`.cliente-precio[data-tab="${tab}"][data-tipo="${tipo}"][data-campo="${campo}"]`);
            if (input) {
                input.value = valores[campo] || 0;
            }
        });
    }

    // Cargar precios de plástico
    if (precios.plastico) {
        cargarPrecios('plastico', 'compra', ['gabera', 'toboColor', 'toboBlanco', 'sopBlanco', 'sopMixto', 'pp', 'tanque', 'carboya', 'basura'], precios.plastico.compra || {});
        cargarPrecios('plastico', 'venta', ['ppColor', 'ppNegro', 'sopColor', 'sopBlanco', 'toboColor', 'gavera', 'toboBlanco'], precios.plastico.venta || {});
    }

    // Cargar precios de película
    if (precios.pelicula) {
        cargarPrecios('pelicula', 'compra', ['blanca', 'color'], precios.pelicula.compra || {});
        cargarPrecios('pelicula', 'venta', ['aguaPanela', 'peletizado'], precios.pelicula.venta || {});
    }

    // Cargar precios de cartón nacional
    if (precios.carton && precios.carton.nacional) {
        cargarPrecios('carton-nacional', 'compra', ['carton', 'archivo'], { carton: precios.carton.nacional.compra, archivo: precios.carton.nacional.archivo });
        cargarPrecios('carton-nacional', 'venta', ['kg'], { kg: precios.carton.nacional.venta });
    }

    // Cargar precios de cartón importado
    if (precios.carton && precios.carton.importado) {
        cargarPrecios('carton-importado', 'compra', ['carton', 'archivo'], { carton: precios.carton.importado.compra, archivo: precios.carton.importado.archivo });
        cargarPrecios('carton-importado', 'venta', ['cajaGrande', 'cajaPequena'], precios.carton.importado.venta || {});
    }
}

/**
 * Guarda un cliente (nuevo o edición) desde el modal
 */
function guardarCliente() {
    const id = document.getElementById('cliente-id').value;
    const nombre = document.getElementById('cliente-nombre').value.trim().toUpperCase();

    if (!nombre) {
        mostrarNotificacion('⚠️ El nombre del cliente es obligatorio', 'warning');
        return;
    }

    // Verificar duplicado (excepto si es edición)
    const clientes = getClientes();
    const duplicado = clientes.find(c => c.name === nombre && c.id !== id);
    if (duplicado) {
        mostrarNotificacion(`⚠️ Ya existe un cliente con el nombre "${nombre}"`, 'warning');
        return;
    }

    // Recolectar todos los precios
    const precios = {};

    // Función para recolectar precios de un grupo
    function recolectarPrecios(tab, tipo, campos) {
        const valores = {};
        campos.forEach(campo => {
            const input = document.querySelector(`.cliente-precio[data-tab="${tab}"][data-tipo="${tipo}"][data-campo="${campo}"]`);
            valores[campo] = input ? parseNumber(input.value) : 0;
        });
        return valores;
    }

    // Plástico
    precios.plastico = {
        compra: recolectarPrecios('plastico', 'compra', ['gabera', 'toboColor', 'toboBlanco', 'sopBlanco', 'sopMixto', 'pp', 'tanque', 'carboya', 'basura']),
        venta: recolectarPrecios('plastico', 'venta', ['ppColor', 'ppNegro', 'sopColor', 'sopBlanco', 'toboColor', 'gavera', 'toboBlanco'])
    };

    // Película
    precios.pelicula = {
        compra: recolectarPrecios('pelicula', 'compra', ['blanca', 'color']),
        venta: recolectarPrecios('pelicula', 'venta', ['aguaPanela', 'peletizado'])
    };

    // Cartón Nacional
    const cnCompra = recolectarPrecios('carton-nacional', 'compra', ['carton', 'archivo']);
    const cnVenta = recolectarPrecios('carton-nacional', 'venta', ['kg']);
    precios.carton = {
        nacional: {
            compra: cnCompra.carton || 0,
            archivo: cnCompra.archivo || 0,
            venta: cnVenta.kg || 0
        },
        importado: {
            compra: recolectarPrecios('carton-importado', 'compra', ['carton', 'archivo']).carton || 0,
            archivo: recolectarPrecios('carton-importado', 'compra', ['carton', 'archivo']).archivo || 0,
            venta: recolectarPrecios('carton-importado', 'venta', ['cajaGrande', 'cajaPequena'])
        }
    };

    if (id) {
        // Editar cliente existente
        const cliente = getClienteById(id);
        if (cliente) {
            cliente.name = nombre;
            cliente.precios = precios;
            guardarClientes(getClientes());
            mostrarNotificacion(`✅ Cliente "${nombre}" actualizado`, 'success');
        }
    } else {
        // Crear nuevo cliente
        try {
            agregarCliente(nombre, precios);
            mostrarNotificacion(`✅ Cliente "${nombre}" agregado`, 'success');
        } catch (error) {
            mostrarNotificacion(`⚠️ ${error.message}`, 'danger');
            return;
        }
    }

    cerrarModalCliente();
    renderClientes();
}

/**
 * Edita un cliente (wrapper)
 * @param {string} id - ID del cliente
 */
function editarCliente(id) {
    abrirModalCliente(id);
}

/**
 * Elimina un cliente desde configuración
 * @param {string} id - ID del cliente
 */
function eliminarClienteDesdeConfig(id) {
    const cliente = getClienteById(id);
    if (!cliente) {
        mostrarNotificacion('⚠️ Cliente no encontrado', 'danger');
        return;
    }

    mostrarConfirm(
        '🗑️ Eliminar Cliente',
        `¿Está seguro de eliminar el cliente "<strong>${sanitizar(cliente.name)}</strong>"?<br>Los registros históricos no se verán afectados.`,
        function() {
            if (eliminarCliente(id)) {
                renderClientes();
                mostrarNotificacion(`✅ Cliente "${cliente.name}" eliminado`, 'success');
            } else {
                mostrarNotificacion('⚠️ Error al eliminar el cliente', 'danger');
            }
        }
    );
}

/**
 * Cambia la pestaña activa en el modal de cliente
 * @param {string} tab - 'plastico', 'pelicula', 'carton-nacional', 'carton-importado'
 */
function cambiarTabCliente(tab) {
    // Ocultar todos los contenidos
    document.querySelectorAll('.cliente-tab-content').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.cliente-tab-btn').forEach(el => el.classList.remove('active'));

    // Mostrar la pestaña seleccionada
    const content = document.getElementById(`cliente-tab-${tab}`);
    if (content) content.style.display = 'block';

    // Activar el botón correspondiente
    const btn = document.querySelector(`.cliente-tab-btn[data-tab="cliente-tab-${tab}"]`);
    if (btn) btn.classList.add('active');
}

// ============================================================
// 7. CONFIGURACIÓN DE TELEGRAM
// ============================================================

/**
 * Carga la configuración de Telegram en el formulario
 */
function cargarConfigTelegram() {
    const token = localStorage.getItem('telegram_token') || '';
    const chatId = localStorage.getItem('telegram_chatid') || '';
    const eventos = localStorage.getItem('telegram_eventos') || '';

    document.getElementById('config-telegram-token').value = token;
    document.getElementById('config-telegram-chatid').value = chatId;

    if (eventos) {
        const eventosList = eventos.split(',');
        const select = document.getElementById('config-telegram-eventos');
        for (let option of select.options) {
            option.selected = eventosList.includes(option.value);
        }
    }
}

/**
 * Guarda la configuración de Telegram
 */
function guardarConfigTelegram() {
    const token = document.getElementById('config-telegram-token').value.trim();
    const chatId = document.getElementById('config-telegram-chatid').value.trim();

    const select = document.getElementById('config-telegram-eventos');
    const eventos = [];
    for (let option of select.options) {
        if (option.selected) eventos.push(option.value);
    }

    if (!token || !chatId) {
        mostrarNotificacion('⚠️ Token y Chat ID son obligatorios', 'warning');
        return;
    }

    localStorage.setItem('telegram_token', token);
    localStorage.setItem('telegram_chatid', chatId);
    localStorage.setItem('telegram_eventos', eventos.join(','));

    // Actualizar estado en system.js
    if (typeof actualizarEstadoTelegram === 'function') {
        actualizarEstadoTelegram();
    }

    mostrarNotificacion('✅ Configuración de Telegram guardada', 'success');
}

/**
 * Prueba la conexión con Telegram enviando un mensaje de prueba
 */
function probarTelegram() {
    const token = localStorage.getItem('telegram_token');
    const chatId = localStorage.getItem('telegram_chatid');

    if (!token || !chatId) {
        mostrarNotificacion('⚠️ Primero guarde la configuración de Telegram', 'warning');
        return;
    }

    mostrarNotificacion('⏳ Enviando mensaje de prueba...', 'info');

    const mensaje = '🔔 *Prueba de conexión del sistema integrado*\n\n✅ El bot está funcionando correctamente.\n📅 ' + new Date().toLocaleString();

    fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            chat_id: chatId,
            text: mensaje,
            parse_mode: 'Markdown'
        })
    })
        .then(response => response.json())
        .then(data => {
            if (data.ok) {
                mostrarNotificacion('✅ Mensaje de prueba enviado a Telegram', 'success');
            } else {
                mostrarNotificacion(`⚠️ Error: ${data.description}`, 'danger');
            }
        })
        .catch(error => {
            mostrarNotificacion(`⚠️ Error de conexión: ${error.message}`, 'danger');
        });
}

// ============================================================
// 8. CONFIGURACIÓN DE SUELDOS BASE Y DESCUENTO POR AUSENCIA (NUEVO)
// ============================================================

/**
 * Renderiza la sección de configuración de sueldos base por departamento
 * y descuento por ausencia en la pestaña de configuración.
 */
function renderConfigSueldosBase() {
    const container = document.getElementById('config-sueldos-base');
    if (!container) return;

    const config = getConfig();
    const sueldos = config.sueldosBaseDiarios || {
        'plastico': 10,
        'pelicula': 10,
        'carton-nacional': 10,
        'carton-importado': 10,
        'transporte': 10,
        'administracion': 10
    };

    const labels = {
        'plastico': 'Plástico',
        'pelicula': 'Película',
        'carton-nacional': 'Cartón Nacional',
        'carton-importado': 'Cartón Importado',
        'transporte': 'Transporte',
        'administracion': 'Administración'
    };

    // También agregar departamentos personalizados que puedan existir
    const deptos = config.departamentos || [];
    deptos.forEach(depto => {
        if (!sueldos[depto]) {
            sueldos[depto] = 10;
        }
    });

    let html = `
        <h4><i class="fa-solid fa-dollar-sign"></i> Sueldos Base por Departamento</h4>
        <p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:12px;">
            Precio por día para trabajadores de nómina semanal (régimen "Por Días").
            Si un empleado no tiene un sueldo diario personalizado, se usará el valor de su departamento.
        </p>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px,1fr)); gap:12px;">
    `;

    Object.keys(sueldos).forEach(depto => {
        const label = labels[depto] || depto;
        html += `
            <div style="display:flex; flex-direction:column; gap:4px;">
                <label style="font-size:0.75rem; font-weight:600;">${sanitizar(label)}</label>
                <div style="display:flex; gap:4px; align-items:center;">
                    <input type="number" step="0.5" value="${sueldos[depto]}" 
                        onchange="guardarSueldoBase('${depto}', this.value)" 
                        style="width:80px; padding:4px 6px; border:1px solid var(--border); border-radius:4px;">
                    <span style="font-size:0.7rem; color:var(--text-muted);">$/día</span>
                </div>
            </div>
        `;
    });

    html += `
        </div>
        <div style="margin-top:16px; border-top:1px solid var(--border); padding-top:16px;">
            <h5 style="font-size:0.9rem; margin-bottom:8px;"><i class="fa-solid fa-user-slash"></i> Descuento por Ausencia</h5>
            <p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:8px;">
                Valor que se descuenta automáticamente por cada día de ausencia (aplica solo para régimen "Por Días").
                Si un empleado tiene configurado un descuento personalizado, se usará ese en su lugar.
            </p>
            <div style="display:flex; gap:8px; align-items:center;">
                <label style="font-size:0.75rem; font-weight:600;">Valor global:</label>
                <input type="number" step="0.5" value="${config.descuentoPorAusencia || 10}" 
                    onchange="guardarDescuentoAusencia(this.value)" 
                    style="width:80px; padding:4px 6px; border:1px solid var(--border); border-radius:4px;">
                <span style="font-size:0.7rem; color:var(--text-muted);">$/ausencia</span>
            </div>
        </div>
    `;

    container.innerHTML = html;
}

/**
 * Guarda el sueldo base diario para un departamento específico
 * @param {string} depto - Clave del departamento
 * @param {string|number} valor - Nuevo valor
 */
function guardarSueldoBase(depto, valor) {
    const config = getConfig();
    if (!config.sueldosBaseDiarios) config.sueldosBaseDiarios = {};
    const num = parseNumber(valor);
    if (num < 0) {
        mostrarNotificacion('⚠️ El sueldo no puede ser negativo', 'warning');
        return;
    }
    config.sueldosBaseDiarios[depto] = num;
    guardarConfig(config);
    mostrarNotificacion(`✅ Sueldo base para "${depto}" actualizado a ${formatMoney(num)}`, 'success');
}

/**
 * Guarda el valor global de descuento por ausencia
 * @param {string|number} valor - Nuevo valor
 */
function guardarDescuentoAusencia(valor) {
    const config = getConfig();
    const num = parseNumber(valor);
    if (num < 0) {
        mostrarNotificacion('⚠️ El descuento no puede ser negativo', 'warning');
        return;
    }
    config.descuentoPorAusencia = num;
    guardarConfig(config);
    mostrarNotificacion(`✅ Descuento por ausencia global actualizado a ${formatMoney(num)}`, 'success');
}

// ============================================================
// 9. IMPORTACIÓN/EXPORTACIÓN JSON
// ============================================================

/**
 * Exporta todos los datos del sistema a un archivo JSON
 */
function exportarJSON() {
    const data = {
        version: '2.0',
        fechaExportacion: new Date().toISOString(),
        config: getConfig(),
        empleados: getEmpleados(),
        vehiculos: getVehiculos(),
        viajes: getViajes(),
        mantenimientos: getMantenimientos(),
        kilosData: appData.kilosData || {},
        nominas: getNominas(),
        clientes: getClientes(),
        produccion: appData.produccion || { reception: {}, dispatch: {} },
        carnet: getCarnetConfig()
    };

    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_sistema_${getCurrentDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    mostrarNotificacion('✅ Datos exportados correctamente', 'success');
}

/**
 * Importa datos desde un archivo JSON
 */
function importarJSON() {
    const input = document.getElementById('import-json-input');
    const mode = document.getElementById('import-mode').value;

    if (!input.files || input.files.length === 0) {
        mostrarNotificacion('⚠️ Seleccione un archivo JSON', 'warning');
        return;
    }

    const file = input.files[0];
    const reader = new FileReader();

    reader.onload = function(e) {
        try {
            const importedData = JSON.parse(e.target.result);

            if (!importedData.empleados || !importedData.config) {
                mostrarNotificacion('⚠️ El archivo no tiene el formato correcto', 'danger');
                return;
            }

            if (mode === 'replace') {
                // Sobrescribir todo
                appData = {
                    config: importedData.config,
                    empleados: importedData.empleados || [],
                    vehiculos: importedData.vehiculos || [],
                    viajes: importedData.viajes || [],
                    mantenimientos: importedData.mantenimientos || [],
                    kilosData: importedData.kilosData || {},
                    nominas: importedData.nominas || [],
                    clientes: importedData.clientes || [],
                    produccion: importedData.produccion || { reception: {}, dispatch: {} },
                    carnet: importedData.carnet || getCarnetConfig()
                };
                guardarDatosCore();
                mostrarNotificacion('✅ Datos importados (modo sobrescribir)', 'success');

            } else if (mode === 'merge') {
                // Fusionar: actualizar existentes, agregar nuevos
                const empleadosExistentes = getEmpleados();
                const nuevosEmpleados = [];
                (importedData.empleados || []).forEach(emp => {
                    const existente = empleadosExistentes.find(e => e.id === emp.id);
                    if (existente) {
                        Object.assign(existente, emp);
                        nuevosEmpleados.push(existente);
                    } else {
                        nuevosEmpleados.push(emp);
                    }
                });

                // Vehículos
                const vehiculosExistentes = getVehiculos();
                const nuevosVehiculos = [];
                (importedData.vehiculos || []).forEach(v => {
                    const existente = vehiculosExistentes.find(e => e.id === v.id);
                    if (existente) {
                        Object.assign(existente, v);
                        nuevosVehiculos.push(existente);
                    } else {
                        nuevosVehiculos.push(v);
                    }
                });

                // Viajes (solo agregar nuevos, no fusionar)
                const viajesExistentes = getViajes();
                const idsViajes = new Set(viajesExistentes.map(v => v.id));
                const nuevosViajes = [...viajesExistentes];
                (importedData.viajes || []).forEach(v => {
                    if (!idsViajes.has(v.id)) {
                        nuevosViajes.push(v);
                    }
                });

                // Mantenimientos
                const mantenimientosExistentes = getMantenimientos();
                const idsMaint = new Set(mantenimientosExistentes.map(m => m.id));
                const nuevosMaint = [...mantenimientosExistentes];
                (importedData.mantenimientos || []).forEach(m => {
                    if (!idsMaint.has(m.id)) {
                        nuevosMaint.push(m);
                    }
                });

                // Clientes
                const clientesExistentes = getClientes();
                const idsClientes = new Set(clientesExistentes.map(c => c.id));
                const nuevosClientes = [...clientesExistentes];
                (importedData.clientes || []).forEach(c => {
                    if (!idsClientes.has(c.id)) {
                        nuevosClientes.push(c);
                    }
                });

                appData.empleados = nuevosEmpleados;
                appData.vehiculos = nuevosVehiculos;
                appData.viajes = nuevosViajes;
                appData.mantenimientos = nuevosMaint;
                appData.clientes = nuevosClientes;
                appData.kilosData = { ...appData.kilosData, ...(importedData.kilosData || {}) };
                appData.nominas = [...appData.nominas, ...(importedData.nominas || [])];
                appData.produccion = { ...appData.produccion, ...(importedData.produccion || {}) };
                appData.config = importedData.config;
                appData.carnet = importedData.carnet || getCarnetConfig();

                guardarDatosCore();
                mostrarNotificacion('✅ Datos importados (modo fusionar)', 'success');

            } else if (mode === 'add') {
                // Solo agregar nuevos (no actualizar existentes)
                const empleadosExistentes = getEmpleados();
                const idsExistentes = new Set(empleadosExistentes.map(e => e.id));
                const nuevosEmpleados = [...empleadosExistentes];
                (importedData.empleados || []).forEach(emp => {
                    if (!idsExistentes.has(emp.id)) {
                        nuevosEmpleados.push(emp);
                    }
                });

                const vehiculosExistentes = getVehiculos();
                const idsVehiculos = new Set(vehiculosExistentes.map(v => v.id));
                const nuevosVehiculos = [...vehiculosExistentes];
                (importedData.vehiculos || []).forEach(v => {
                    if (!idsVehiculos.has(v.id)) {
                        nuevosVehiculos.push(v);
                    }
                });

                const viajesExistentes = getViajes();
                const idsViajes = new Set(viajesExistentes.map(v => v.id));
                const nuevosViajes = [...viajesExistentes];
                (importedData.viajes || []).forEach(v => {
                    if (!idsViajes.has(v.id)) {
                        nuevosViajes.push(v);
                    }
                });

                const mantenimientosExistentes = getMantenimientos();
                const idsMaint = new Set(mantenimientosExistentes.map(m => m.id));
                const nuevosMaint = [...mantenimientosExistentes];
                (importedData.mantenimientos || []).forEach(m => {
                    if (!idsMaint.has(m.id)) {
                        nuevosMaint.push(m);
                    }
                });

                const clientesExistentes = getClientes();
                const idsClientes = new Set(clientesExistentes.map(c => c.id));
                const nuevosClientes = [...clientesExistentes];
                (importedData.clientes || []).forEach(c => {
                    if (!idsClientes.has(c.id)) {
                        nuevosClientes.push(c);
                    }
                });

                appData.empleados = nuevosEmpleados;
                appData.vehiculos = nuevosVehiculos;
                appData.viajes = nuevosViajes;
                appData.mantenimientos = nuevosMaint;
                appData.clientes = nuevosClientes;
                appData.kilosData = { ...appData.kilosData, ...(importedData.kilosData || {}) };
                appData.nominas = [...appData.nominas, ...(importedData.nominas || [])];
                appData.produccion = { ...appData.produccion, ...(importedData.produccion || {}) };
                appData.config = importedData.config;
                appData.carnet = importedData.carnet || getCarnetConfig();

                guardarDatosCore();
                mostrarNotificacion('✅ Datos importados (modo solo agregar)', 'success');
            }

            // Recargar toda la interfaz
            if (typeof recargarTodosLosModulos === 'function') {
                recargarTodosLosModulos();
            } else {
                // Fallback: recargar módulos manualmente
                if (typeof renderConfigEmpleados === 'function') renderConfigEmpleados();
                if (typeof renderCargos === 'function') renderCargos();
                if (typeof renderDepartamentos === 'function') renderDepartamentos();
                if (typeof renderClientes === 'function') renderClientes();
                if (typeof renderConfigSueldosBase === 'function') renderConfigSueldosBase();
                if (typeof renderDashboard === 'function') renderDashboard();
                if (typeof renderTransporte === 'function') renderTransporte();
                if (typeof renderNomina === 'function') renderNomina();
            }

            input.value = '';

        } catch (error) {
            mostrarNotificacion(`⚠️ Error al importar: ${error.message}`, 'danger');
        }
    };

    reader.readAsText(file);
}

// ============================================================
// 10. LIMPIAR TODOS LOS DATOS
// ============================================================

/**
 * Elimina todos los datos del sistema (con confirmación)
 */
function limpiarTodosDatos() {
    mostrarConfirm(
        '⚠️ Limpiar Todos los Datos',
        '¿Está seguro de que desea ELIMINAR TODOS LOS DATOS del sistema?<br><br>' +
        'Esto incluye: empleados, vehículos, viajes, mantenimientos, nóminas, kilos, clientes, recepciones y despachos.<br><br>' +
        '<strong style="color:var(--danger);">Esta acción NO se puede deshacer.</strong>',
        function() {
            const config = getConfig(); // Conservar configuración
            appData = {
                config: config,
                empleados: [],
                vehiculos: [],
                viajes: [],
                mantenimientos: [],
                kilosData: {},
                nominas: [],
                clientes: [],
                produccion: { reception: {}, dispatch: {} },
                carnet: getCarnetConfig()
            };
            guardarDatosCore();
            mostrarNotificacion('🗑️ Todos los datos han sido eliminados', 'danger');

            // Recargar toda la interfaz
            if (typeof recargarTodosLosModulos === 'function') {
                recargarTodosLosModulos();
            } else {
                if (typeof renderConfigEmpleados === 'function') renderConfigEmpleados();
                if (typeof renderCargos === 'function') renderCargos();
                if (typeof renderDepartamentos === 'function') renderDepartamentos();
                if (typeof renderClientes === 'function') renderClientes();
                if (typeof renderConfigSueldosBase === 'function') renderConfigSueldosBase();
                if (typeof renderDashboard === 'function') renderDashboard();
                if (typeof renderTransporte === 'function') renderTransporte();
                if (typeof renderNomina === 'function') renderNomina();
            }
        }
    );
}

// ============================================================
// 11. INICIALIZACIÓN DE LA CONFIGURACIÓN
// ============================================================

/**
 * Inicializa la pestaña de configuración (llamada desde system.js)
 */
function inicializarConfiguracion() {
    console.log('[General] Inicializando configuración...');

    cargarConfigEmpresa();
    cargarConfigPrecios();
    cargarConfigTelegram();

    renderConfigEmpleados();
    renderCargos();
    renderDepartamentos();
    renderClientes();
    renderConfigSueldosBase(); // <-- NUEVO

    // 🔥 Asegurar que el select de nómina se actualice al inicio
    if (typeof actualizarSelectsDepartamentoGlobal === 'function') {
        actualizarSelectsDepartamentoGlobal();
    }

    console.log('[General] Configuración inicializada');
}

// ============================================================
// 12. EXPORTAR FUNCIONES AL ÁMBITO GLOBAL
// ============================================================

// Empleados
window.renderConfigEmpleados = renderConfigEmpleados;
window.editarEmpleadoDesdeConfig = editarEmpleadoDesdeConfig;
window.eliminarEmpleadoDesdeConfig = eliminarEmpleadoDesdeConfig;

// Cargos
window.renderCargos = renderCargos;
window.agregarCargo = agregarCargo;
window.eliminarCargo = eliminarCargo;
window.actualizarSelectsCargosGlobal = actualizarSelectsCargosGlobal;

// Departamentos
window.renderDepartamentos = renderDepartamentos;
window.agregarDepartamento = agregarDepartamento;
window.eliminarDepartamento = eliminarDepartamento;
window.actualizarSelectsDepartamentoGlobal = actualizarSelectsDepartamentoGlobal;

// Empresa
window.cargarConfigEmpresa = cargarConfigEmpresa;
window.guardarConfigEmpresa = guardarConfigEmpresa;

// Precios
window.cargarConfigPrecios = cargarConfigPrecios;
window.guardarConfigPreciosGenerales = guardarConfigPreciosGenerales;
window.guardarConfigPreciosCompra = guardarConfigPreciosCompra;
window.guardarConfigPreciosVenta = guardarConfigPreciosVenta;

// Clientes
window.renderClientes = renderClientes;
window.abrirModalCliente = abrirModalCliente;
window.cerrarModalCliente = cerrarModalCliente;
window.guardarCliente = guardarCliente;
window.editarCliente = editarCliente;
window.eliminarClienteDesdeConfig = eliminarClienteDesdeConfig;
window.cambiarTabCliente = cambiarTabCliente;

// Telegram
window.cargarConfigTelegram = cargarConfigTelegram;
window.guardarConfigTelegram = guardarConfigTelegram;
window.probarTelegram = probarTelegram;

// Sueldos Base y Descuento por Ausencia (NUEVO)
window.renderConfigSueldosBase = renderConfigSueldosBase;
window.guardarSueldoBase = guardarSueldoBase;
window.guardarDescuentoAusencia = guardarDescuentoAusencia;

// Import/Export
window.exportarJSON = exportarJSON;
window.importarJSON = importarJSON;
window.limpiarTodosDatos = limpiarTodosDatos;

// Inicialización
window.inicializarConfiguracion = inicializarConfiguracion;

// ============================================================
// 13. INICIALIZACIÓN AUTOMÁTICA (desde system.js)
// ============================================================

document.addEventListener('DOMContentLoaded', function() {
    setTimeout(inicializarConfiguracion, 300);
});

console.log('[General.js] Cargado y listo.');