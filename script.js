/**
 * ============================================================
 * SCRIPT.JS – PUNTO DE ENTRADA DE LA APLICACIÓN
 * ============================================================
 * Responsabilidades:
 *   - Inicializar el sistema cuando el DOM esté listo
 *   - Configurar eventos globales (teclado, clicks)
 *   - Gestionar el Dashboard: renderizar estadísticas, gráficos y actividades
 *   - Cerrar modales con ESC y clic fuera
 *   - Ejecutar la inicialización incluso si el DOM ya está cargado
 * ============================================================
 */

'use strict';

// ============================================================
// 1. VARIABLES DE GRÁFICOS (para mantener instancias)
// ============================================================

let chartDepartamentosInstance = null;
let chartEvolucionInstance = null;

// ============================================================
// 2. INICIALIZACIÓN PRINCIPAL
// ============================================================

/**
 * Función principal que se ejecuta cuando el DOM está listo
 * Llama al orquestador principal (system.js) para iniciar todo
 */
function iniciarApp() {
    console.log('[Script] Iniciando aplicación...');

    // 1. Inicializar el sistema (system.js)
    if (typeof iniciarSistema === 'function') {
        iniciarSistema();
        console.log('[Script] Sistema iniciado correctamente');
    } else {
        console.error('[Script] Error: iniciarSistema no está definido. Verifica que system.js esté cargado.');
        mostrarNotificacion('⚠️ Error al iniciar el sistema. Recarga la página.', 'danger');
    }

    // 2. Configurar eventos globales
    configurarEventosGlobales();

    // 3. Renderizar el dashboard después de la inicialización
    setTimeout(() => {
        if (typeof renderDashboard === 'function') {
            renderDashboard();
        } else {
            console.warn('[Script] renderDashboard no está definido aún');
        }
    }, 500);

    // 4. Actualizar fecha en el header
    if (typeof actualizarFechaHeader === 'function') {
        actualizarFechaHeader();
    }

    console.log('[Script] Aplicación lista');
}

// ============================================================
// 3. CONFIGURACIÓN DE EVENTOS GLOBALES
// ============================================================

/**
 * Configura eventos globales de la aplicación:
 * - Tecla ESC para cerrar modales
 * - Clic fuera de modales para cerrarlos
 * - Evento de actualización de datos para refrescar dashboard
 */
function configurarEventosGlobales() {
    // 1. Cerrar modales con tecla ESC
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            cerrarTodosModalesGlobal();
        }
    });

    // 2. Cerrar modales al hacer clic fuera del contenido (en el fondo)
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal-bg')) {
            e.target.classList.remove('show');
        }
    });

    // 3. Evento para cuando los datos cambian (disparado por core.js)
    document.addEventListener('datosActualizados', function() {
        console.log('[Script] Datos actualizados, refrescando dashboard...');
        if (typeof renderDashboard === 'function') {
            renderDashboard();
        }
    });

    // 4. Evento para cambio de pestaña (cuando se cambia a dashboard, refrescar)
    document.addEventListener('tabChanged', function(e) {
        if (e.detail && e.detail.tab === 'dashboard') {
            if (typeof renderDashboard === 'function') {
                renderDashboard();
            }
        }
    });

    // 5. Evento para cuando la página se cierra (guardar datos)
    window.addEventListener('beforeunload', function() {
        if (typeof guardarDatosCore === 'function') {
            guardarDatosCore();
        }
    });

    // 6. Evento para detectar cuando la página vuelve a tener foco
    document.addEventListener('visibilitychange', function() {
        if (!document.hidden) {
            if (typeof actualizarEstadoSync === 'function') {
                actualizarEstadoSync();
            }
            if (typeof actualizarEstadoTelegram === 'function') {
                actualizarEstadoTelegram();
            }
            // Si la pestaña visible es dashboard, refrescar
            const activeTab = document.querySelector('.tab-pane.active');
            if (activeTab && activeTab.id === 'tab-dashboard') {
                if (typeof renderDashboard === 'function') {
                    renderDashboard();
                }
            }
        }
    });

    console.log('[Script] Eventos globales configurados');
}

// ============================================================
// 4. FUNCIÓN AUXILIAR PARA CERRAR TODOS LOS MODALES
// ============================================================

/**
 * Cierra todos los modales abiertos
 * Esta función es un wrapper para la de system.js
 */
function cerrarTodosModalesGlobal() {
    if (typeof cerrarTodosModales === 'function') {
        cerrarTodosModales();
    } else {
        // Fallback: cerrar manualmente
        document.querySelectorAll('.modal-bg.show').forEach(modal => {
            modal.classList.remove('show');
        });
    }
}

// ============================================================
// 5. FUNCIÓN RENDER DASHBOARD (COMPLETA Y CORREGIDA)
// ============================================================

/**
 * Renderiza el dashboard con estadísticas, gráficos y últimas actividades
 * Esta función se ejecuta al cargar la página y cada vez que los datos cambian
 */
function renderDashboard() {
    console.log('[Dashboard] Actualizando...');

    try {
        // ============================================================
        // 5.1 OBTENER DATOS
        // ============================================================
        const empleados = getEmpleados() || [];
        const nominas = getNominas() || [];
        const viajes = getViajes() || [];
        const vehiculos = getVehiculos() || [];
        const mantenimientos = getMantenimientos() || [];

        // Empleados activos
        const empleadosActivos = empleados.filter(e => e.estado === 'activo');

        // ============================================================
        // 5.2 CALCULAR ESTADÍSTICAS
        // ============================================================

        // --- Total Empleados ---
        const totalEmpleadosEl = document.getElementById('dash-total-empleados');
        if (totalEmpleadosEl) totalEmpleadosEl.textContent = empleadosActivos.length;

        // --- Nómina Semanal (última nómina) ---
        let totalNomina = 0;
        if (nominas.length > 0) {
            const ultimaNomina = nominas[0];
            totalNomina = ultimaNomina.totalNeto || 0;
        } else {
            // Si no hay nóminas guardadas, calcular la nómina actual de producción y transporte
            const deptos = ['plastico', 'pelicula', 'carton-nacional', 'carton-importado', 'transporte'];
            deptos.forEach(d => {
                if (d === 'transporte') {
                    if (typeof getTransporteModule === 'function') {
                        try {
                            const mod = getTransporteModule();
                            const week = getCurrentWeek();
                            const resultado = mod.calcularTransporte(week, 'all', 'all');
                            if (resultado && resultado.resultados) {
                                totalNomina += resultado.totalGeneral || 0;
                            }
                        } catch (e) { /* Ignorar errores */ }
                    }
                } else {
                    const mods = {
                        'plastico': typeof PlasticoModule !== 'undefined' ? PlasticoModule : null,
                        'pelicula': typeof PeliculaModule !== 'undefined' ? PeliculaModule : null,
                        'carton-nacional': typeof CartonNacionalModule !== 'undefined' ? CartonNacionalModule : null,
                        'carton-importado': typeof CartonImportadoModule !== 'undefined' ? CartonImportadoModule : null
                    };
                    const mod = mods[d];
                    if (mod && typeof mod.calcularProduccion === 'function') {
                        try {
                            const week = getCurrentWeek();
                            const resultado = mod.calcularProduccion(week, 'all');
                            if (resultado && resultado.resultados) {
                                totalNomina += resultado.totalGeneral || 0;
                            }
                        } catch (e) { /* Ignorar errores */ }
                    }
                }
            });
        }
        const totalNominaEl = document.getElementById('dash-total-nomina');
        if (totalNominaEl) totalNominaEl.textContent = formatMoney(totalNomina);

        // --- Kilos Procesados (suma de recepciones de todos los departamentos) ---
        let totalKilos = 0;
        const deptosProduccion = ['plastico', 'pelicula', 'carton-nacional', 'carton-importado'];
        deptosProduccion.forEach(d => {
            try {
                const recepciones = getRecepciones(d) || [];
                recepciones.forEach(r => {
                    totalKilos += calcularTotalKgReception(r, d);
                });
            } catch (e) { /* Ignorar errores */ }
        });
        const totalKilosEl = document.getElementById('dash-total-kilos');
        if (totalKilosEl) totalKilosEl.textContent = totalKilos.toFixed(2);

        // --- Stock Total ---
        let stockTotal = 0;
        deptosProduccion.forEach(d => {
            try {
                const stock = calcularStock(d);
                stockTotal += stock.stockDisponible;
            } catch (e) { /* Ignorar errores */ }
        });
        const totalStockEl = document.getElementById('dash-total-stock');
        if (totalStockEl) totalStockEl.textContent = stockTotal.toFixed(2);

        // --- Vehículos Críticos (estado rojo en mantenimiento) ---
        let vehiculosCriticos = 0;
        if (typeof getMantenimientoModule === 'function') {
            try {
                const mod = getMantenimientoModule();
                if (mod && typeof mod.calcularMetricas === 'function') {
                    const thresholds = getConfig().mantenimiento || { aceiteKm: 5000, frenosKm: 15000, neumaticosKm: 30000 };
                    vehiculos.forEach(v => {
                        try {
                            const metrics = mod.calcularMetricas(v.id);
                            const sAceite = mod.getStatusClass(metrics.currentAceite, thresholds.aceiteKm);
                            const sFrenos = mod.getStatusClass(metrics.currentFrenos, thresholds.frenosKm);
                            const sNeum = mod.getStatusClass(metrics.currentNeumaticos, thresholds.neumaticosKm);
                            if (sAceite === 'red' || sFrenos === 'red' || sNeum === 'red') {
                                vehiculosCriticos++;
                            }
                        } catch (e) { /* Ignorar errores de vehículo individual */ }
                    });
                }
            } catch (e) { /* Ignorar errores */ }
        }
        const vehiculosCriticosEl = document.getElementById('dash-vehiculos-criticos');
        if (vehiculosCriticosEl) vehiculosCriticosEl.textContent = vehiculosCriticos;

        // --- Viajes del Mes ---
        const now = new Date();
        const mesActual = now.getMonth();
        const anioActual = now.getFullYear();
        const viajesMes = viajes.filter(v => {
            try {
                const d = new Date(v.date);
                return d.getMonth() === mesActual && d.getFullYear() === anioActual;
            } catch (e) { return false; }
        });
        const viajesMesEl = document.getElementById('dash-viajes-mes');
        if (viajesMesEl) viajesMesEl.textContent = viajesMes.length;

        // ============================================================
        // 5.3 ACTUALIZAR GRÁFICOS (Chart.js) - CON MANEJO DE ERRORES
        // ============================================================

        if (typeof Chart !== 'undefined') {
            try {
                // --- Gráfico de Distribución por Departamento ---
                const deptosLabels = [];
                const deptosData = [];
                const colores = ['#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444', '#10b981', '#6b7280', '#ec4899', '#14b8a6'];

                // Agrupar empleados activos por departamento
                const deptosCount = {};
                empleadosActivos.forEach(e => {
                    const d = e.departamento || 'sin-asignar';
                    if (!deptosCount[d]) deptosCount[d] = 0;
                    deptosCount[d]++;
                });

                const labelsMap = {
                    'plastico': 'Plástico',
                    'pelicula': 'Película',
                    'carton-nacional': 'Cartón Nacional',
                    'carton-importado': 'Cartón Importado',
                    'transporte': 'Transporte',
                    'administracion': 'Administración',
                    'servicios-adicionales': 'Servicios Adicionales'
                };

                Object.keys(deptosCount).forEach((d, i) => {
                    deptosLabels.push(labelsMap[d] || d);
                    deptosData.push(deptosCount[d]);
                });

                const ctxDeptos = document.getElementById('chartDepartamentos');
                if (ctxDeptos && deptosData.length > 0) {
                    // Destruir gráfico anterior si existe
                    if (chartDepartamentosInstance) {
                        try {
                            chartDepartamentosInstance.destroy();
                        } catch (e) { /* Ignorar */ }
                        chartDepartamentosInstance = null;
                    }
                    
                    chartDepartamentosInstance = new Chart(ctxDeptos, {
                        type: 'doughnut',
                        data: {
                            labels: deptosLabels,
                            datasets: [{
                                data: deptosData,
                                backgroundColor: colores.slice(0, deptosLabels.length),
                                borderWidth: 2,
                                borderColor: '#ffffff'
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: {
                                    position: 'bottom',
                                    labels: {
                                        padding: 10,
                                        font: { size: 10, family: 'Inter' },
                                        boxWidth: 12,
                                        usePointStyle: true
                                    }
                                }
                            },
                            cutout: '65%'
                        }
                    });
                } else if (ctxDeptos) {
                    // Limpiar canvas si no hay datos
                    const canvas = ctxDeptos;
                    const parent = canvas.parentElement;
                    if (parent) {
                        // Remover mensajes anteriores
                        const oldMsg = parent.querySelector('.no-data-message');
                        if (oldMsg) oldMsg.remove();
                        
                        const msg = document.createElement('div');
                        msg.className = 'no-data-message';
                        msg.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); color:var(--text-muted); font-size:0.85rem; text-align:center;';
                        msg.textContent = 'No hay datos de empleados';
                        parent.style.position = 'relative';
                        parent.appendChild(msg);
                    }
                }

                // --- Gráfico de Evolución Semanal ---
                const semanas = [];
                const kilosPorSemana = [];
                const fechaActual = new Date();

                for (let i = 5; i >= 0; i--) {
                    const d = new Date(fechaActual);
                    d.setDate(d.getDate() - (i * 7));
                    const year = d.getFullYear();
                    const week = Math.ceil((((d - new Date(year, 0, 1)) / 86400000) + 1) / 7);
                    const weekLabel = `${year}-W${String(week).padStart(2, '0')}`;
                    semanas.push(`Sem ${week}`);
                    
                    let kilos = 0;
                    deptosProduccion.forEach(depto => {
                        try {
                            const recepciones = getRecepciones(depto) || [];
                            const range = getWeekRange(weekLabel);
                            recepciones.forEach(r => {
                                if (r.fecha && r.fecha >= range.start && r.fecha <= range.end) {
                                    kilos += calcularTotalKgReception(r, depto);
                                }
                            });
                        } catch (e) { /* Ignorar errores */ }
                    });
                    kilosPorSemana.push(kilos);
                }

                const ctxEvolucion = document.getElementById('chartEvolucion');
                const tieneDatosEvolucion = kilosPorSemana.some(k => k > 0);
                
                if (ctxEvolucion && tieneDatosEvolucion) {
                    // Destruir gráfico anterior si existe
                    if (chartEvolucionInstance) {
                        try {
                            chartEvolucionInstance.destroy();
                        } catch (e) { /* Ignorar */ }
                        chartEvolucionInstance = null;
                    }
                    
                    chartEvolucionInstance = new Chart(ctxEvolucion, {
                        type: 'line',
                        data: {
                            labels: semanas,
                            datasets: [{
                                label: 'Kilos Procesados',
                                data: kilosPorSemana,
                                borderColor: '#3b82f6',
                                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                                fill: true,
                                tension: 0.3,
                                pointBackgroundColor: '#3b82f6',
                                pointBorderColor: '#ffffff',
                                pointBorderWidth: 2,
                                borderWidth: 2
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: {
                                    display: false
                                }
                            },
                            scales: {
                                y: {
                                    beginAtZero: true,
                                    grid: {
                                        color: 'rgba(0,0,0,0.05)'
                                    }
                                },
                                x: {
                                    grid: {
                                        display: false
                                    }
                                }
                            }
                        }
                    });
                } else if (ctxEvolucion) {
                    // Limpiar canvas si no hay datos
                    const canvas = ctxEvolucion;
                    const parent = canvas.parentElement;
                    if (parent) {
                        // Remover mensajes anteriores
                        const oldMsg = parent.querySelector('.no-data-message');
                        if (oldMsg) oldMsg.remove();
                        
                        const msg = document.createElement('div');
                        msg.className = 'no-data-message';
                        msg.style.cssText = 'position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); color:var(--text-muted); font-size:0.85rem; text-align:center;';
                        msg.textContent = 'No hay datos de producción';
                        parent.style.position = 'relative';
                        parent.appendChild(msg);
                    }
                }

            } catch (chartError) {
                console.warn('[Dashboard] Error en gráficos:', chartError.message);
                // No mostrar notificación para no molestar al usuario
            }
        } else {
            console.warn('[Dashboard] Chart.js no disponible');
        }

        // ============================================================
        // 5.4 ÚLTIMAS ACTIVIDADES
        // ============================================================

        const actividades = [];

        // --- Viajes ---
        viajes.forEach(v => {
            try {
                const driver = getEmpleados().find(e => e.id === v.driverId);
                const nombreDriver = driver ? (driver.nombres + ' ' + driver.apellidos) : (v.driverName || 'Desconocido');
                actividades.push({
                    fecha: v.date,
                    tipo: 'viaje',
                    texto: `Viaje a ${v.locationName} con ${sanitizar(nombreDriver)} (${formatMoney(v.price)})`,
                    icono: 'fa-truck',
                    color: '#3b82f6'
                });
            } catch (e) { /* Ignorar errores */ }
        });

        // --- Recepciones de producción ---
        deptosProduccion.forEach(depto => {
            try {
                const recepciones = getRecepciones(depto) || [];
                recepciones.forEach(r => {
                    const totalKg = calcularTotalKgReception(r, depto);
                    const totalMoney = calcularTotalMoneyReception(r, depto);
                    if (totalKg > 0) {
                        const deptoLabel = {
                            'plastico': 'Plástico',
                            'pelicula': 'Película',
                            'carton-nacional': 'Cartón Nacional',
                            'carton-importado': 'Cartón Importado'
                        }[depto] || depto;
                        actividades.push({
                            fecha: r.fecha,
                            tipo: 'recepcion',
                            texto: `Recepción ${deptoLabel}: ${totalKg.toFixed(2)} kg (${formatMoney(totalMoney)})`,
                            icono: 'fa-arrow-down',
                            color: '#10b981'
                        });
                    }
                });
            } catch (e) { /* Ignorar errores */ }
        });

        // --- Mantenimientos ---
        mantenimientos.forEach(m => {
            try {
                const vehicle = getVehiculos().find(v => v.id === m.vehicleId);
                const vName = vehicle ? vehicle.name : 'Vehículo';
                actividades.push({
                    fecha: m.date,
                    tipo: 'mantenimiento',
                    texto: `Mantenimiento ${m.type} en ${vName} (${formatMoney(m.cost)})`,
                    icono: 'fa-screwdriver-wrench',
                    color: '#f59e0b'
                });
            } catch (e) { /* Ignorar errores */ }
        });

        // Ordenar por fecha descendente y tomar los 5 más recientes
        actividades.sort((a, b) => b.fecha.localeCompare(a.fecha));
        const ultimas = actividades.slice(0, 5);

        const container = document.getElementById('ultimas-actividades');
        if (container) {
            if (ultimas.length === 0) {
                container.innerHTML = '<p class="text-muted text-center">No hay registros recientes</p>';
            } else {
                let html = '<ul style="list-style:none; padding:0; margin:0;">';
                ultimas.forEach(a => {
                    html += `
                        <li style="display:flex; align-items:center; gap:12px; padding:8px 12px; border-bottom:1px solid var(--border-light);">
                            <span style="display:flex; align-items:center; justify-content:center; width:32px; height:32px; border-radius:50%; background:${a.color}20; color:${a.color};">
                                <i class="fa-solid ${a.icono}"></i>
                            </span>
                            <div style="flex:1;">
                                <div style="font-size:0.85rem;">${a.texto}</div>
                                <div style="font-size:0.65rem; color:var(--text-muted);">${formatDate(a.fecha)}</div>
                            </div>
                        </li>
                    `;
                });
                html += '</ul>';
                container.innerHTML = html;
            }
        }

        // ============================================================
        // 5.5 ACTUALIZAR FECHA DE ACTUALIZACIÓN
        // ============================================================

        const updateTime = document.getElementById('dash-update-time');
        if (updateTime) {
            const now = new Date();
            updateTime.textContent = now.toLocaleString('es-ES', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        }

        console.log('[Dashboard] Actualizado correctamente');

    } catch (error) {
        console.error('[Dashboard] Error al renderizar:', error);
        // No mostrar notificación para no molestar al usuario
    }
}

// ============================================================
// 6. EXPORTAR FUNCIONES AL ÁMBITO GLOBAL
// ============================================================

window.iniciarApp = iniciarApp;
window.cerrarTodosModalesGlobal = cerrarTodosModalesGlobal;
window.renderDashboard = renderDashboard;

// ============================================================
// 7. EJECUCIÓN AUTOMÁTICA
// ============================================================

// Esperar a que el DOM esté listo para iniciar
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
        setTimeout(iniciarApp, 100);
    });
} else {
    // Si el DOM ya está cargado, ejecutar inmediatamente
    setTimeout(iniciarApp, 100);
}

console.log('[Script.js] Cargado. Esperando inicialización...');