/**
 * ============================================================
 * SYSTEM.JS – ORQUESTADOR PRINCIPAL DEL SISTEMA INDUSTRIAL INTEGRADO
 * ============================================================
 * Responsabilidades:
 *   1. Inicializar la aplicación (cargar datos, configurar eventos)
 *   2. Gestionar la navegación por pestañas (tabs)
 *   3. Coordinar la renderización de cada módulo al cambiar de pestaña
 *   4. Escuchar eventos de actualización de datos (sincronización entre pestañas)
 *   5. Gestionar el estado de sincronización y Firebase
 *   6. Configurar valores por defecto en inputs de fecha y semana
 *   7. Gestionar el modal de empleado (abrir, guardar, editar)
 *   8. Proporcionar funciones globales para modales y utilidades
 *   9. Inicializar Firebase y sincronización automática (NUEVO)
 * ============================================================
 */

'use strict';

// ============================================================
// 1. ESTADO DEL SISTEMA
// ============================================================

const SystemState = {
    currentTab: 'dashboard',
    isInitialized: false,
    syncStatus: 'online',
    firebaseStatus: 'connecting',
    modules: {
        dashboard: { loaded: false },
        transporte: { loaded: false },
        plastico: { loaded: false },
        pelicula: { loaded: false },
        'carton-nacional': { loaded: false },
        'carton-importado': { loaded: false },
        mantenimiento: { loaded: false },
        carnet: { loaded: false },
        nomina: { loaded: false },
        configuracion: { loaded: false }
    },
    _changingTab: false // Flag para evitar recursión en cambiarTab
};

// ============================================================
// 2. INICIALIZACIÓN PRINCIPAL
// ============================================================

/**
 * Función principal de inicio del sistema
 * Se ejecuta al cargar el DOM (desde script.js)
 */
function iniciarSistema() {
    console.log('[System] Iniciando Sistema Industrial Integrado...');

    // 1. Cargar datos desde localStorage (core.js)
    if (typeof cargarDatosCore === 'function') {
        cargarDatosCore();
        console.log('[System] Datos cargados correctamente');
    } else {
        console.warn('[System] core.js no está cargado. Verifica el orden de los scripts.');
    }

    // 2. Configurar eventos de navegación
    configurarNavegacion();

    // 3. Configurar eventos globales (teclado, clicks, storage)
    configurarEventosGlobales();

    // 4. Establecer valores por defecto en inputs
    establecerValoresPorDefecto();

    // 5. Renderizar la pestaña activa (Dashboard)
    cambiarTab('dashboard');

    // 6. Actualizar estado de sincronización
    actualizarEstadoSync();

    // 7. Actualizar estado de Firebase
    actualizarEstadoFirebase();

    // 8. Iniciar auto-guardado periódico
    iniciarAutoGuardado();

    // 9. Inicializar Firebase (NUEVO)
    if (typeof window.firebase !== 'undefined') {
        try {
            // Mostrar estado del usuario en la UI
            if (typeof firebase.auth.mostrarUI === 'function') {
                firebase.auth.mostrarUI();
            }
            
            // Sincronizar datos al iniciar (después de un pequeño delay)
            setTimeout(() => {
                if (typeof firebase.sincronizarTodo === 'function') {
                    firebase.sincronizarTodo().then(() => {
                        SystemState.firebaseStatus = 'connected';
                        actualizarEstadoFirebase();
                    }).catch(err => {
                        SystemState.firebaseStatus = 'error';
                        actualizarEstadoFirebase();
                        console.warn('[System] Error en sincronización inicial:', err);
                    });
                }
            }, 1000);
            
            // Iniciar escucha en tiempo real
            if (typeof firebase.iniciarEscuchaEnTiempoReal === 'function') {
                firebase.iniciarEscuchaEnTiempoReal();
                console.log('[System] Escucha en tiempo real iniciada');
            }
            
            // Iniciar sincronización automática cada 5 min
            if (typeof firebase.iniciarSincronizacionAutomatica === 'function') {
                firebase.iniciarSincronizacionAutomatica();
                console.log('[System] Sincronización automática (5 min) iniciada');
            }
            
            console.log('[System] Firebase inicializado correctamente');
        } catch (e) {
            SystemState.firebaseStatus = 'error';
            actualizarEstadoFirebase();
            console.warn('[System] Error inicializando Firebase:', e);
        }
    } else {
        SystemState.firebaseStatus = 'unavailable';
        actualizarEstadoFirebase();
        console.warn('[System] Firebase no disponible');
    }

    // 10. Escuchar eventos de Firebase
    document.addEventListener('firebaseSyncComplete', function(e) {
        console.log('[System] Sincronización Firebase completada');
        SystemState.firebaseStatus = 'connected';
        actualizarEstadoFirebase();
        // Refrescar módulo actual
        refrescarModulo(SystemState.currentTab);
        if (SystemState.currentTab !== 'dashboard' && typeof renderDashboard === 'function') {
            renderDashboard();
        }
    });

    // 11. Escuchar cambios de autenticación
    document.addEventListener('authChange', function(e) {
        console.log('[System] Cambio de autenticación:', e.detail.user ? '✅ Autenticado' : '❌ No autenticado');
        if (typeof firebase.auth.mostrarUI === 'function') {
            firebase.auth.mostrarUI();
        }
        actualizarEstadoFirebase();
    });

    // 12. Marcar como inicializado
    SystemState.isInitialized = true;

    console.log('[System] Sistema inicializado correctamente');
}

// ============================================================
// 3. NAVEGACIÓN POR PESTAÑAS
// ============================================================

/**
 * Configura los eventos de clic en los botones de navegación
 */
function configurarNavegacion() {
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => {
        btn.addEventListener('click', function(e) {
            const tabId = this.dataset.tab;
            if (tabId) {
                cambiarTab(tabId);
            }
        });
    });

    // También permitir navegación desde enlaces externos (si existen)
    document.addEventListener('click', function(e) {
        const target = e.target.closest('[data-tab]');
        if (target && target.dataset.tab) {
            e.preventDefault();
            cambiarTab(target.dataset.tab);
        }
    });
}

/**
 * Cambia a una pestaña específica (con bloqueo anti-recursión)
 * @param {string} tabId - ID de la pestaña (ej. 'dashboard', 'transporte')
 */
function cambiarTab(tabId) {
    // Evitar recursión
    if (SystemState._changingTab) {
        console.warn('[System] Cambio de pestaña en progreso, ignorando llamada recursiva.');
        return;
    }

    SystemState._changingTab = true;
    try {
        // Validar que la pestaña existe
        const tabPane = document.getElementById(`tab-${tabId}`);
        if (!tabPane) {
            console.warn(`[System] Pestaña "${tabId}" no encontrada`);
            SystemState._changingTab = false;
            return;
        }

        // Ocultar todas las pestañas
        document.querySelectorAll('.tab-pane').forEach(pane => {
            pane.classList.remove('active');
        });

        // Mostrar la pestaña seleccionada
        tabPane.classList.add('active');

        // Actualizar botones de navegación
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.tab === tabId) {
                btn.classList.add('active');
            }
        });

        // Actualizar estado
        SystemState.currentTab = tabId;

        // Cargar el módulo correspondiente
        cargarModulo(tabId);

        // Disparar evento personalizado
        document.dispatchEvent(new CustomEvent('tabChanged', {
            detail: { tab: tabId }
        }));

        console.log(`[System] Cambiado a pestaña: ${tabId}`);
    } catch (e) {
        console.error('[System] Error en cambiarTab:', e);
    } finally {
        SystemState._changingTab = false;
    }
}

/**
 * Carga (renderiza) el módulo correspondiente a una pestaña
 * @param {string} tabId - ID de la pestaña
 */
function cargarModulo(tabId) {
    // Evitar recargar si ya está cargado
    if (SystemState.modules[tabId] && SystemState.modules[tabId].loaded) {
        // Pero igual refrescar la vista por si los datos cambiaron
        refrescarModulo(tabId);
        return;
    }

    switch (tabId) {
        case 'dashboard':
            if (typeof renderDashboard === 'function') renderDashboard();
            break;

        case 'transporte':
            if (typeof renderTransporte === 'function') renderTransporte();
            if (typeof renderViajes === 'function') renderViajes();
            if (typeof llenarSelectsTransporte === 'function') llenarSelectsTransporte();
            break;

        case 'plastico':
        case 'pelicula':
        case 'carton-nacional':
        case 'carton-importado':
            if (typeof renderRecepcion === 'function') renderRecepcion(tabId);
            if (typeof renderDespacho === 'function') renderDespacho(tabId);
            if (typeof llenarSelectTrabajadores === 'function') llenarSelectTrabajadores(tabId);
            break;

        case 'mantenimiento':
            if (typeof renderDashboardMantenimiento === 'function') renderDashboardMantenimiento();
            if (typeof renderHistorialMantenimiento === 'function') renderHistorialMantenimiento();
            if (typeof llenarSelectVehiculosMantenimiento === 'function') llenarSelectVehiculosMantenimiento();
            break;

        case 'carnet':
            if (typeof actualizarVistaPreviaCarnet === 'function') actualizarVistaPreviaCarnet();
            if (typeof llenarSelectEmpleadosCarnet === 'function') llenarSelectEmpleadosCarnet();
            break;

        case 'nomina':
            if (typeof renderNomina === 'function') renderNomina();
            break;

        case 'configuracion':
            if (typeof renderConfigEmpleados === 'function') renderConfigEmpleados();
            if (typeof renderCargos === 'function') renderCargos();
            if (typeof renderDepartamentos === 'function') renderDepartamentos();
            if (typeof renderClientes === 'function') renderClientes();
            if (typeof cargarConfigEmpresa === 'function') cargarConfigEmpresa();
            if (typeof cargarConfigPrecios === 'function') cargarConfigPrecios();
            // Firebase status ya se actualiza automáticamente
            if (typeof renderConfigSueldosBase === 'function') renderConfigSueldosBase();
            // Actualizar stock y balance general
            if (typeof actualizarStockYBalanceGeneral === 'function') {
                actualizarStockYBalanceGeneral();
            } else {
                // Actualizar cada módulo de producción individualmente
                const deptos = ['plastico', 'pelicula', 'carton-nacional', 'carton-importado'];
                deptos.forEach(d => {
                    const modName = d.charAt(0).toUpperCase() + d.slice(1) + 'Module';
                    if (window[modName] && typeof window[modName].actualizarStockYBalance === 'function') {
                        try {
                            window[modName].actualizarStockYBalance();
                        } catch (e) { /* ignore */ }
                    }
                });
            }
            if (typeof renderConfigRutasTransporte === 'function') {
                renderConfigRutasTransporte();
            }
            // Actualizar estado de Firebase en configuración
            actualizarEstadoFirebase();
            break;

        default:
            console.warn(`[System] Módulo no reconocido: ${tabId}`);
            return;
    }

    // Marcar módulo como cargado
    if (SystemState.modules[tabId]) {
        SystemState.modules[tabId].loaded = true;
    }

    console.log(`[System] Módulo "${tabId}" cargado`);
}

/**
 * Refresca un módulo ya cargado (cuando los datos cambian)
 * @param {string} tabId
 */
function refrescarModulo(tabId) {
    switch (tabId) {
        case 'dashboard':
            if (typeof renderDashboard === 'function') renderDashboard();
            break;
        case 'transporte':
            if (typeof renderTransporte === 'function') renderTransporte();
            if (typeof renderViajes === 'function') renderViajes();
            if (typeof llenarSelectsTransporte === 'function') llenarSelectsTransporte();
            break;
        case 'plastico':
        case 'pelicula':
        case 'carton-nacional':
        case 'carton-importado':
            if (typeof renderRecepcion === 'function') renderRecepcion(tabId);
            if (typeof renderDespacho === 'function') renderDespacho(tabId);
            break;
        case 'mantenimiento':
            if (typeof renderDashboardMantenimiento === 'function') renderDashboardMantenimiento();
            if (typeof renderHistorialMantenimiento === 'function') renderHistorialMantenimiento();
            break;
        case 'carnet':
            if (typeof actualizarVistaPreviaCarnet === 'function') actualizarVistaPreviaCarnet();
            break;
        case 'nomina':
            if (typeof renderNomina === 'function') renderNomina();
            break;
        case 'configuracion':
            if (typeof renderConfigEmpleados === 'function') renderConfigEmpleados();
            if (typeof renderCargos === 'function') renderCargos();
            if (typeof renderDepartamentos === 'function') renderDepartamentos();
            if (typeof renderClientes === 'function') renderClientes();
            if (typeof cargarConfigEmpresa === 'function') cargarConfigEmpresa();
            if (typeof cargarConfigPrecios === 'function') cargarConfigPrecios();
            if (typeof renderConfigSueldosBase === 'function') renderConfigSueldosBase();
            if (typeof actualizarStockYBalanceGeneral === 'function') {
                actualizarStockYBalanceGeneral();
            }
            if (typeof renderConfigRutasTransporte === 'function') {
                renderConfigRutasTransporte();
            }
            actualizarEstadoFirebase();
            break;
    }
}

// ============================================================
// 4. EVENTOS GLOBALES
// ============================================================

/**
 * Configura eventos globales: teclado, clicks, storage, resize
 */
function configurarEventosGlobales() {
    // Cerrar modales con tecla ESC
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            cerrarTodosModales();
        }
    });

    // Cerrar modales al hacer clic fuera
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal-bg')) {
            e.target.classList.remove('show');
        }
    });

    // Sincronización entre pestañas (storage event)
    window.addEventListener('storage', function(e) {
        if (e.key === 'sistema_integrado_data') {
            console.log('[System] Datos actualizados desde otra pestaña');
            if (typeof cargarDatosCore === 'function') {
                cargarDatosCore();
            }
            refrescarModulo(SystemState.currentTab);
            if (SystemState.currentTab !== 'dashboard' && typeof renderDashboard === 'function') {
                renderDashboard();
            }
            actualizarEstadoSync();
        }
    });

    // Evento personalizado: datos actualizados desde core.js
    document.addEventListener('datosActualizados', function() {
        console.log('[System] Datos actualizados localmente');
        refrescarModulo(SystemState.currentTab);
        if (SystemState.currentTab !== 'dashboard' && typeof renderDashboard === 'function') {
            renderDashboard();
        }
        actualizarEstadoSync();
    });

    // Evento personalizado: cambio de pestaña (para otros módulos que quieran escuchar)
    document.addEventListener('tabChanged', function(e) {
        // Pueden suscribirse otros módulos
    });

    // Redimensionar ventana (para carnet y otros elementos responsive)
    let resizeTimeout;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            if (SystemState.currentTab === 'carnet' && typeof actualizarVistaPreviaCarnet === 'function') {
                actualizarVistaPreviaCarnet();
            }
        }, 300);
    });

    // Evento: visibilidad de la página (cuando vuelve a estar activa)
    document.addEventListener('visibilitychange', function() {
        if (!document.hidden) {
            console.log('[System] Página visible nuevamente');
            actualizarEstadoSync();
            actualizarEstadoFirebase();
            // Si la pestaña actual es dashboard, refrescar
            if (SystemState.currentTab === 'dashboard' && typeof renderDashboard === 'function') {
                renderDashboard();
            }
        }
    });

    console.log('[System] Eventos globales configurados');
}

/**
 * Cierra todos los modales abiertos
 */
function cerrarTodosModales() {
    document.querySelectorAll('.modal-bg.show').forEach(modal => {
        modal.classList.remove('show');
    });
}

// ============================================================
// 5. ESTADO DE SINCRONIZACIÓN Y FIREBASE
// ============================================================

/**
 * Actualiza el indicador de sincronización en el header
 */
function actualizarEstadoSync() {
    const el = document.getElementById('sync-status');
    if (!el) return;

    const online = navigator.onLine;
    const status = online ? 'online' : 'offline';

    if (status === 'online') {
        el.innerHTML = '<i class="fa-solid fa-circle-check" style="color:var(--success);"></i> Sincronizado';
        el.style.color = 'var(--success)';
    } else {
        el.innerHTML = '<i class="fa-solid fa-triangle-exclamation" style="color:var(--warning);"></i> Sin conexión';
        el.style.color = 'var(--warning)';
    }

    SystemState.syncStatus = status;
}

/**
 * Actualiza el indicador de estado de Firebase
 */
function actualizarEstadoFirebase() {
    // Header
    const headerEl = document.getElementById('firebase-status');
    if (headerEl) {
        const status = SystemState.firebaseStatus;
        switch (status) {
            case 'connected':
                const user = window.firebase?.auth?.getCurrentUser?.();
                const userLabel = user ? (user.email || 'Anónimo') : 'Conectado';
                headerEl.innerHTML = `<i class="fa-brands fa-firebase" style="color:#FFCA28;"></i> Firebase: ${userLabel}`;
                headerEl.style.color = 'var(--success)';
                break;
            case 'connecting':
                headerEl.innerHTML = '<i class="fa-brands fa-firebase" style="color:#FFCA28;"></i> Conectando...';
                headerEl.style.color = 'var(--warning)';
                break;
            case 'error':
                headerEl.innerHTML = '<i class="fa-brands fa-firebase" style="color:#FFCA28;"></i> Error de conexión';
                headerEl.style.color = 'var(--danger)';
                break;
            case 'unavailable':
                headerEl.innerHTML = '<i class="fa-brands fa-firebase" style="color:#FFCA28;"></i> No disponible';
                headerEl.style.color = 'var(--text-muted)';
                break;
            default:
                headerEl.innerHTML = '<i class="fa-brands fa-firebase" style="color:#FFCA28;"></i> Conectando...';
                headerEl.style.color = 'var(--warning)';
        }
    }

    // Configuración
    const configStatusEl = document.getElementById('firebase-connection-status');
    const configUserEl = document.getElementById('firebase-user-status');
    const lastSyncEl = document.getElementById('last-sync-time');

    if (configStatusEl) {
        const status = SystemState.firebaseStatus;
        switch (status) {
            case 'connected':
                configStatusEl.textContent = '✅ Conectado';
                configStatusEl.style.color = 'var(--success)';
                break;
            case 'connecting':
                configStatusEl.textContent = '⏳ Conectando...';
                configStatusEl.style.color = 'var(--warning)';
                break;
            case 'error':
                configStatusEl.textContent = '❌ Error de conexión';
                configStatusEl.style.color = 'var(--danger)';
                break;
            case 'unavailable':
                configStatusEl.textContent = '⚠️ No disponible';
                configStatusEl.style.color = 'var(--text-muted)';
                break;
            default:
                configStatusEl.textContent = '⏳ Conectando...';
                configStatusEl.style.color = 'var(--warning)';
        }
    }

    if (configUserEl) {
        const user = window.firebase?.auth?.getCurrentUser?.();
        if (user) {
            configUserEl.textContent = user.email || 'Usuario anónimo';
            configUserEl.style.color = 'var(--success)';
        } else {
            configUserEl.textContent = 'No autenticado';
            configUserEl.style.color = 'var(--warning)';
        }
    }

    if (lastSyncEl) {
        const now = new Date();
        lastSyncEl.textContent = now.toLocaleTimeString('es-ES', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    }
}

// ============================================================
// 6. VALORES POR DEFECTO EN INPUTS
// ============================================================

/**
 * Establece valores por defecto en inputs de fecha, semana, etc.
 */
function establecerValoresPorDefecto() {
    const today = getCurrentDate();
    const week = getCurrentWeek();

    document.querySelectorAll('input[type="week"]').forEach(el => {
        if (!el.value) el.value = week;
    });

    document.querySelectorAll('input[type="date"]').forEach(el => {
        if (!el.value) el.value = today;
    });

    const fechaIngreso = document.getElementById('emp-fechaIngreso');
    if (fechaIngreso && !fechaIngreso.value) fechaIngreso.value = today;

    const maintFecha = document.getElementById('maint-fecha');
    if (maintFecha && !maintFecha.value) maintFecha.value = today;

    const tripDate = document.getElementById('trip-date');
    if (tripDate && !tripDate.value) tripDate.value = today;

    // Rango personalizado en nómina (últimos 30 días)
    const startDate = document.getElementById('nomina-start-date');
    const endDate = document.getElementById('nomina-end-date');
    if (startDate && !startDate.value) {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        startDate.value = d.toISOString().split('T')[0];
    }
    if (endDate && !endDate.value) endDate.value = today;

    // Rango personalizado en mantenimiento
    const maintStart = document.getElementById('maint-start-date');
    const maintEnd = document.getElementById('maint-end-date');
    if (maintStart && !maintStart.value) {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        maintStart.value = d.toISOString().split('T')[0];
    }
    if (maintEnd && !maintEnd.value) maintEnd.value = today;

    // Rango personalizado en viajes
    const viajesStart = document.getElementById('viajes-start-date');
    const viajesEnd = document.getElementById('viajes-end-date');
    if (viajesStart && !viajesStart.value) {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        viajesStart.value = d.toISOString().split('T')[0];
    }
    if (viajesEnd && !viajesEnd.value) viajesEnd.value = today;

    actualizarFechaHeader();
    console.log('[System] Valores por defecto establecidos');
}

/**
 * Actualiza la fecha en el header
 */
function actualizarFechaHeader() {
    const el = document.getElementById('current-date');
    if (el) {
        const now = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        el.innerHTML = `<i class="fa-regular fa-calendar"></i> ${now.toLocaleDateString('es-ES', options)}`;
    }
}

// ============================================================
// 7. AUTO-GUARDADO PERIÓDICO
// ============================================================

let autoSaveInterval = null;

/**
 * Inicia el auto-guardado cada 30 segundos
 */
function iniciarAutoGuardado() {
    if (autoSaveInterval) clearInterval(autoSaveInterval);

    autoSaveInterval = setInterval(() => {
        if (typeof guardarDatosCore === 'function') {
            guardarDatosCore();
            const statusEl = document.getElementById('sync-status');
            if (statusEl) {
                const originalHtml = statusEl.innerHTML;
                statusEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Guardando...';
                setTimeout(() => { 
                    if (statusEl) statusEl.innerHTML = originalHtml; 
                }, 1000);
            }
        }
    }, 30000);

    window.addEventListener('beforeunload', function() {
        if (typeof guardarDatosCore === 'function') guardarDatosCore();
    });

    console.log('[System] Auto-guardado activado (cada 30 segundos)');
}

// ============================================================
// 8. GESTIÓN DEL MODAL DE EMPLEADO
// ============================================================

/**
 * ABRE el modal de empleado (Nuevo o Edición)
 * @param {string|null} id - ID del empleado a editar (null = nuevo)
 * @param {string|null} departamentoPredefinido - Departamento para nuevo empleado
 */
function abrirModalEmpleadoCore(id = null, departamentoPredefinido = null) {
    const modal = document.getElementById('modal-empleado');
    if (!modal) {
        mostrarNotificacion('⚠️ Modal de empleado no encontrado', 'danger');
        return;
    }

    // Resetear formulario
    document.getElementById('form-empleado').reset();
    document.getElementById('emp-id').value = '';

    // Ocultar grupos especiales por defecto
    document.getElementById('emp-transporte-group').style.display = 'none';
    document.getElementById('emp-tipo-pago-group').style.display = 'grid';

    if (id) {
        // --- MODO EDICIÓN ---
        const emp = getEmpleadoById(id);
        if (!emp) {
            mostrarNotificacion('⚠️ Empleado no encontrado', 'danger');
            return;
        }

        document.getElementById('modal-empleado-titulo').innerHTML = '<i class="fa-solid fa-user-edit"></i> Editar Empleado';
        document.getElementById('emp-id').value = emp.id;
        document.getElementById('emp-cedula').value = emp.cedula || '';
        document.getElementById('emp-nombres').value = emp.nombres || '';
        document.getElementById('emp-apellidos').value = emp.apellidos || '';
        document.getElementById('emp-departamento').value = emp.departamento || 'plastico';
        document.getElementById('emp-cargo').value = emp.cargo || '';
        document.getElementById('emp-telefono').value = emp.telefono || '';
        document.getElementById('emp-fechaIngreso').value = emp.fechaIngreso || getCurrentDate();
        document.getElementById('emp-estado').value = emp.estado || 'activo';
        document.getElementById('emp-direccion').value = emp.direccion || '';
        document.getElementById('emp-banco').value = emp.banco || '';
        document.getElementById('emp-cuenta').value = emp.cuenta || '';
        document.getElementById('emp-alergias').value = emp.alergias || '';
        document.getElementById('emp-enfermedades').value = emp.enfermedades || '';
        document.getElementById('emp-limitaciones').value = emp.limitaciones || '';

        // Tipo de pago
        const tipoPago = emp.tipoPago || 'semanal';
        document.getElementById('emp-tipo-pago').value = tipoPago;

        if (emp.departamento === 'transporte') {
            document.getElementById('emp-tipo-transporte').value = emp.tipoTransporte || 'chofer';
            document.getElementById('emp-valor-pago').value = emp.sueldoSemanalTransporte || 0;
            document.getElementById('emp-transporte-group').style.display = 'grid';
            document.getElementById('emp-tipo-pago-group').style.display = 'none';
        } else {
            if (tipoPago === 'kilo') {
                document.getElementById('emp-valor-pago').value = emp.precioKgIndividual || 0;
            } else {
                document.getElementById('emp-valor-pago').value = emp.sueldoSemanalIndividual || 0;
            }
            document.getElementById('emp-tipo-pago-group').style.display = 'grid';
            document.getElementById('emp-transporte-group').style.display = 'none';
        }

    } else {
        // --- MODO NUEVO ---
        document.getElementById('modal-empleado-titulo').innerHTML = '<i class="fa-solid fa-user-plus"></i> Nuevo Empleado';
        document.getElementById('emp-fechaIngreso').value = getCurrentDate();
        document.getElementById('emp-estado').value = 'activo';
        document.getElementById('emp-tipo-pago').value = 'kilo';
        document.getElementById('emp-valor-pago').value = '';

        if (departamentoPredefinido) {
            document.getElementById('emp-departamento').value = departamentoPredefinido;
            if (departamentoPredefinido === 'transporte') {
                document.getElementById('emp-transporte-group').style.display = 'grid';
                document.getElementById('emp-tipo-pago-group').style.display = 'none';
            } else {
                document.getElementById('emp-transporte-group').style.display = 'none';
                document.getElementById('emp-tipo-pago-group').style.display = 'grid';
            }
        }
    }

    // Llenar selects de cargos y departamentos (después de cargar los valores)
    const currentCargo = document.getElementById('emp-cargo').value;
    const currentDepto = document.getElementById('emp-departamento').value;

    if (typeof llenarSelectCargos === 'function') {
        llenarSelectCargos('emp-cargo', currentCargo);
    }
    if (typeof llenarSelectDepartamentos === 'function') {
        llenarSelectDepartamentos('emp-departamento', currentDepto);
    }

    // Mostrar modal
    modal.classList.add('show');
}

/**
 * GUARDA los datos del empleado desde el modal
 */
function guardarEmpleadoCore() {
    const id = document.getElementById('emp-id').value;
    const cedula = document.getElementById('emp-cedula').value.trim();
    const nombres = document.getElementById('emp-nombres').value.trim().toUpperCase();
    const apellidos = document.getElementById('emp-apellidos').value.trim().toUpperCase();
    const departamento = document.getElementById('emp-departamento').value;
    const cargo = document.getElementById('emp-cargo').value || 'OPERADOR';
    const telefono = document.getElementById('emp-telefono').value.trim();
    const direccion = document.getElementById('emp-direccion').value.trim();
    const fechaIngreso = document.getElementById('emp-fechaIngreso').value || getCurrentDate();
    const estado = document.getElementById('emp-estado').value;
    const banco = document.getElementById('emp-banco').value.trim().toUpperCase();
    const cuenta = document.getElementById('emp-cuenta').value.trim();
    const alergias = document.getElementById('emp-alergias').value.trim();
    const enfermedades = document.getElementById('emp-enfermedades').value.trim();
    const limitaciones = document.getElementById('emp-limitaciones').value.trim();

    // Validaciones básicas
    if (!cedula || !nombres || !apellidos) {
        mostrarNotificacion('⚠️ Cédula, nombres y apellidos son obligatorios', 'warning');
        return;
    }

    const empleados = getEmpleados();

    // Verificar duplicado de cédula (excepto si es el mismo empleado en edición)
    const duplicado = empleados.find(e => e.cedula === cedula && e.id !== id);
    if (duplicado) {
        mostrarNotificacion('⚠️ Ya existe un empleado con esta cédula', 'warning');
        return;
    }

    let empleadoExistente = null;
    if (id) {
        empleadoExistente = getEmpleadoById(id);
        if (!empleadoExistente) {
            mostrarNotificacion('⚠️ Empleado no encontrado', 'danger');
            return;
        }
    }

    // Preparar datos comunes
    const datosBase = {
        cedula,
        nombres,
        apellidos,
        departamento,
        cargo,
        telefono,
        direccion,
        fechaIngreso,
        estado,
        banco,
        cuenta,
        alergias,
        enfermedades,
        limitaciones
    };

    // Datos según el departamento
    let datosEspecificos = {};

    if (departamento === 'transporte') {
        const tipoTransporte = document.getElementById('emp-tipo-transporte').value;
        const valorPago = parseNumber(document.getElementById('emp-valor-pago').value);
        datosEspecificos = {
            tipoPago: 'dias',
            tipoTransporte: tipoTransporte,
            sueldoSemanalTransporte: valorPago,
            sueldoSemanalIndividual: 0,
            precioKgIndividual: null,
            diasTrabajados: 0,
            horasExtras: 0,
            ausencias: 0,
            descuentosManuales: 0,
            kilos: 0,
            diasLV: 0,
            diasSD: 0,
            comisiones: 0,
            bonos: 0,
            descuento: 0,
            motivo: '',
            incluir: true,
            edad: null,
            tieneHijos: false,
            cantidadHijos: 0,
            sueldoSemanal: 0,
            foto: null
        };
    } else {
        const tipoPago = document.getElementById('emp-tipo-pago').value;
        const valorPago = parseNumber(document.getElementById('emp-valor-pago').value);
        datosEspecificos = {
            tipoPago: tipoPago,
            tipoTransporte: null,
            sueldoSemanalTransporte: 0,
            sueldoSemanalIndividual: (tipoPago === 'semanal') ? valorPago : 0,
            precioKgIndividual: (tipoPago === 'kilo' && valorPago > 0) ? valorPago : null,
            diasTrabajados: 0,
            horasExtras: 0,
            ausencias: 0,
            descuentosManuales: 0,
            kilos: 0,
            diasLV: 0,
            diasSD: 0,
            comisiones: 0,
            bonos: 0,
            descuento: 0,
            motivo: '',
            incluir: true,
            edad: null,
            tieneHijos: false,
            cantidadHijos: 0,
            sueldoSemanal: 0,
            foto: null
        };
    }

    if (empleadoExistente) {
        // --- ACTUALIZAR EMPLEADO EXISTENTE ---
        Object.assign(empleadoExistente, datosBase, datosEspecificos);
        guardarEmpleados(empleados);
        mostrarNotificacion('✅ Empleado actualizado correctamente', 'success');
    } else {
        // --- CREAR NUEVO EMPLEADO ---
        const nuevoEmp = {
            id: generateId(),
            ...datosBase,
            ...datosEspecificos
        };
        empleados.push(nuevoEmp);
        guardarEmpleados(empleados);
        mostrarNotificacion('✅ Empleado agregado correctamente', 'success');
    }

    // Cerrar modal y refrescar interfaces
    cerrarModalEmpleado();

    // Refrescar todas las vistas que dependen de empleados
    if (typeof renderConfigEmpleados === 'function') renderConfigEmpleados();
    if (typeof renderNomina === 'function') renderNomina();
    if (typeof renderTransporte === 'function') renderTransporte();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof llenarSelectsTransporte === 'function') llenarSelectsTransporte();
    if (typeof llenarSelectEmpleadosCarnet === 'function') llenarSelectEmpleadosCarnet();
    if (typeof actualizarVistaPreviaCarnet === 'function') actualizarVistaPreviaCarnet();
}

// ============================================================
// 9. FUNCIONES GLOBALES PARA MODALES
// ============================================================

/**
 * Guardar referencias originales para evitar recursión
 */
const _originalAbrirModalCliente = window.abrirModalCliente;
const _originalGuardarCliente = window.guardarCliente;
const _originalGuardarMantenimiento = window.guardarMantenimiento;

/**
 * Abre el modal de empleado (wrapper público)
 * @param {string|null} id - ID del empleado a editar (null para nuevo)
 * @param {string|null} departamentoPredefinido - Departamento para nuevo empleado
 */
function abrirModalEmpleado(id = null, departamentoPredefinido = null) {
    abrirModalEmpleadoCore(id, departamentoPredefinido);
}

/**
 * Cierra el modal de empleado
 */
function cerrarModalEmpleado() {
    const modal = document.getElementById('modal-empleado');
    if (modal) modal.classList.remove('show');
}

/**
 * Guarda los datos del empleado (wrapper público)
 */
function guardarEmpleado() {
    guardarEmpleadoCore();
}

// ============================================================
// FUNCIONES PARA MODALES DE CLIENTE Y MANTENIMIENTO
// ============================================================

/**
 * Abre el modal de cliente (sin recursión)
 */
window.abrirModalCliente = function(id = null) {
    console.log('[System] abrirModalCliente llamado con id:', id);
    try {
        if (typeof _originalAbrirModalCliente === 'function') {
            return _originalAbrirModalCliente(id);
        }
        mostrarNotificacion('⚠️ La función de apertura de cliente no está disponible', 'danger');
    } catch (e) {
        console.error('[System] Error en abrirModalCliente:', e);
        mostrarNotificacion('⚠️ Error al abrir cliente: ' + e.message, 'danger');
    }
};

/**
 * Guarda los datos del cliente (sin recursión)
 */
window.guardarCliente = function() {
    console.log('[System] guardarCliente llamado');
    try {
        if (typeof _originalGuardarCliente === 'function') {
            return _originalGuardarCliente();
        }
        mostrarNotificacion('⚠️ La función de guardado de cliente no está disponible', 'danger');
    } catch (e) {
        console.error('[System] Error en guardarCliente:', e);
        mostrarNotificacion('⚠️ Error al guardar cliente: ' + e.message, 'danger');
    }
};

/**
 * Cierra el modal de cliente
 */
window.cerrarModalCliente = function() {
    const modal = document.getElementById('modal-cliente');
    if (modal) modal.classList.remove('show');
};

/**
 * Abre el modal de mantenimiento
 */
window.abrirModalMantenimiento = function() {
    const modal = document.getElementById('modal-mantenimiento');
    if (modal) {
        modal.classList.add('show');
        if (typeof llenarSelectVehiculosMantenimiento === 'function') llenarSelectVehiculosMantenimiento();
        if (typeof llenarSelectTiposMantenimiento === 'function') llenarSelectTiposMantenimiento();
        const fecha = document.getElementById('maint-fecha');
        if (fecha && !fecha.value) fecha.value = getCurrentDate();
    }
};

/**
 * Cierra el modal de mantenimiento
 */
window.cerrarModalMantenimiento = function() {
    const modal = document.getElementById('modal-mantenimiento');
    if (modal) modal.classList.remove('show');
};

/**
 * Guarda los datos de mantenimiento (sin recursión)
 */
window.guardarMantenimiento = function() {
    console.log('[System] guardarMantenimiento llamado');
    try {
        if (typeof _originalGuardarMantenimiento === 'function') {
            return _originalGuardarMantenimiento();
        }
        mostrarNotificacion('⚠️ La función de guardado de mantenimiento no está disponible', 'danger');
    } catch (e) {
        console.error('[System] Error en guardarMantenimiento:', e);
        mostrarNotificacion('⚠️ Error al guardar mantenimiento: ' + e.message, 'danger');
    }
};

/**
 * Cierra todos los modales abiertos
 */
window.cerrarTodosModales = cerrarTodosModales;

// ============================================================
// 10. FUNCIONES DE UTILIDAD PARA MÓDULOS
// ============================================================

function getTabActual() {
    return SystemState.currentTab;
}

function isModuloCargado(tabId) {
    return SystemState.modules[tabId] && SystemState.modules[tabId].loaded;
}

function recargarTodosLosModulos() {
    Object.keys(SystemState.modules).forEach(key => {
        SystemState.modules[key].loaded = false;
    });
    cargarModulo(SystemState.currentTab);
    if (SystemState.currentTab !== 'dashboard' && typeof renderDashboard === 'function') {
        renderDashboard();
    }
    console.log('[System] Todos los módulos recargados');
}

// ============================================================
// 11. FUNCIÓN PARA MOSTRAR MODAL DE LOGIN
// ============================================================

/**
 * Muestra el modal de login de Firebase
 */
function mostrarModalLogin() {
    const email = prompt('📧 Correo electrónico:');
    if (!email) return;
    const password = prompt('🔑 Contraseña:');
    if (!password) return;
    
    if (typeof firebase !== 'undefined' && firebase.auth && typeof firebase.auth.login === 'function') {
        firebase.auth.login(email, password);
    } else {
        mostrarNotificacion('⚠️ Firebase no disponible', 'danger');
    }
}

// ============================================================
// 12. EXPORTAR FUNCIONES AL ÁMBITO GLOBAL
// ============================================================

// Inicialización
window.iniciarSistema = iniciarSistema;

// Navegación
window.cambiarTab = cambiarTab;
window.getTabActual = getTabActual;
window.isModuloCargado = isModuloCargado;
window.recargarTodosLosModulos = recargarTodosLosModulos;

// Modales de empleado
window.abrirModalEmpleadoCore = abrirModalEmpleadoCore;
window.guardarEmpleadoCore = guardarEmpleadoCore;
window.abrirModalEmpleado = abrirModalEmpleado;
window.cerrarModalEmpleado = cerrarModalEmpleado;
window.guardarEmpleado = guardarEmpleado;

// Estado
window.actualizarEstadoSync = actualizarEstadoSync;
window.actualizarEstadoFirebase = actualizarEstadoFirebase;

// Utilidades
window.establecerValoresPorDefecto = establecerValoresPorDefecto;
window.actualizarFechaHeader = actualizarFechaHeader;
window.mostrarModalLogin = mostrarModalLogin;

// ============================================================
// 13. INICIALIZACIÓN AUTOMÁTICA (DESDE SCRIPT.JS)
// ============================================================

console.log('[System.js] Cargado y listo. Esperando inicialización desde script.js');

if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(() => {
        if (!SystemState.isInitialized) {
            console.log('[System] Inicialización automática (fallback)');
            iniciarSistema();
        }
    }, 200);
}