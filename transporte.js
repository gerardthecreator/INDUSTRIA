/**
 * ============================================================
 * TRANSPORTE.JS – MÓDULO DE GESTIÓN DE TRANSPORTE Y FLETES
 * ============================================================
 * Responsabilidades:
 *   - Gestión de viajes (fletes): CRUD, filtros, resúmenes
 *   - Gestión de rutas (procedencias/destinos) con precios y comisiones
 *   - Cálculo de nómina de transporte (choferes y mecánicos)
 *   - Renderizado de tabla de nómina con edición en vivo
 *   - Exportación a PDF y Excel (viajes y nómina)
 *   - Sincronización con core.js para persistencia de datos
 *   - Reparación de viajes migrados (asignar choferes por nombre)
 *   - Notificaciones a Telegram al registrar un nuevo viaje (NUEVO)
 * ============================================================
 */

'use strict';

// ============================================================
// 1. CONFIGURACIÓN POR DEFECTO (si no existe en core.js)
// ============================================================

const DEFAULT_RUTAS_CONFIG = {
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
};

// ============================================================
// 2. CLASE TRANSPORTE_MODULE
// ============================================================

class TransporteModule {
    constructor() {
        this.inicializarConfig();
        // Al crear la instancia, reparar viajes migrados
        this.repararViajesMigrados();
    }

    // ---------- INICIALIZACIÓN DE CONFIGURACIÓN ----------

    inicializarConfig() {
        const config = getConfig();
        if (!config.rutas) {
            config.rutas = JSON.parse(JSON.stringify(DEFAULT_RUTAS_CONFIG));
            guardarConfig(config);
        }
        // Asegurar que los km estén en routesKm (para mantenimiento)
        if (!config.routesKm) config.routesKm = {};
        const todasLasRutas = [...config.rutas.procedencias, ...config.rutas.destinos];
        todasLasRutas.forEach(r => {
            if (r.km && !config.routesKm[r.name]) {
                config.routesKm[r.name] = r.km;
            }
        });
        guardarConfig(config);
    }

    // ---------- GETTERS DE DATOS ----------

    getViajes() {
        return getViajes() || [];
    }

    getVehiculos() {
        return getVehiculos() || [];
    }

    getChoferes() {
        return getEmpleados().filter(e => e.departamento === 'transporte' && e.tipoTransporte === 'chofer' && e.estado === 'activo');
    }

    getMecanicos() {
        return getEmpleados().filter(e => e.departamento === 'transporte' && e.tipoTransporte === 'mecanico' && e.estado === 'activo');
    }

    getTrabajadoresTransporte() {
        return getEmpleados().filter(e => e.departamento === 'transporte' && e.estado === 'activo');
    }

    getProcedencias() {
        return getConfig().rutas?.procedencias || [];
    }

    getDestinos() {
        return getConfig().rutas?.destinos || [];
    }

    getRutas() {
        return [...this.getProcedencias(), ...this.getDestinos()];
    }

    // ---------- REPARACIÓN DE VIAJES MIGRADOS ----------

    repararViajesMigrados() {
        const viajes = this.getViajes();
        const choferes = this.getChoferes();
        let reparados = 0;

        viajes.forEach(viaje => {
            // Si el viaje no tiene driverId o no coincide con ningún chofer
            if (!viaje.driverId) {
                // Intentar encontrar por nombre (si existe)
                if (viaje.driverName) {
                    const chofer = choferes.find(c => {
                        const nombreCompleto = (c.nombres || '') + ' ' + (c.apellidos || '');
                        return nombreCompleto.toUpperCase().includes(viaje.driverName.toUpperCase());
                    });
                    if (chofer) {
                        viaje.driverId = chofer.id;
                        reparados++;
                    }
                }
            } else {
                // Verificar que el driverId exista en el sistema
                const existe = choferes.some(c => c.id === viaje.driverId);
                if (!existe) {
                    // Intentar reparar por nombre si está disponible
                    if (viaje.driverName) {
                        const chofer = choferes.find(c => {
                            const nombreCompleto = (c.nombres || '') + ' ' + (c.apellidos || '');
                            return nombreCompleto.toUpperCase().includes(viaje.driverName.toUpperCase());
                        });
                        if (chofer) {
                            viaje.driverId = chofer.id;
                            reparados++;
                        } else {
                            // Si no se encuentra, dejar como null
                            viaje.driverId = null;
                        }
                    } else {
                        viaje.driverId = null;
                    }
                }
            }
        });

        if (reparados > 0) {
            guardarViajes(viajes);
            console.log(`[Transporte] ${reparados} viajes reparados (choferes asignados).`);
        }
    }

    // ---------- GESTIÓN DE VIAJES ----------

    addTrip(data) {
        const viajes = this.getViajes();
        const nuevoViaje = {
            id: generateId(),
            date: data.date || getCurrentDate(),
            driverId: data.driverId,
            driverName: data.driverName || '',
            vehicleId: data.vehicleId,
            type: data.type, // 'procedencia' o 'destino'
            locationId: data.locationId,
            locationName: data.locationName,
            price: parseNumber(data.price),
            commission: parseNumber(data.commission)
        };
        viajes.push(nuevoViaje);
        guardarViajes(viajes);
        mostrarNotificacion('✅ Viaje agregado correctamente', 'success');
        document.dispatchEvent(new CustomEvent('datosActualizados'));

        // 🔥 ENVIAR NOTIFICACIÓN A TELEGRAM
        if (typeof enviarTelegram === 'function') {
            const driver = this.getChoferes().find(c => c.id === data.driverId);
            const vehicle = this.getVehiculos().find(v => v.id === data.vehicleId);
            const driverName = driver ? (driver.nombres + ' ' + driver.apellidos) : (data.driverName || 'Desconocido');
            const vehicleName = vehicle ? `${vehicle.name} [${vehicle.placa}]` : 'N/A';
            const tipoLabel = data.type === 'procedencia' ? 'Entrada' : 'Salida';
            
            enviarTelegram(
                `🚛 *VIAJE REGISTRADO*\n` +
                `Fecha: ${data.date || getCurrentDate()}\n` +
                `Chofer: ${driverName}\n` +
                `Vehículo: ${vehicleName}\n` +
                `Tipo: ${tipoLabel}\n` +
                `Ubicación: ${data.locationName}\n` +
                `Precio: ${formatMoney(data.price)}\n` +
                `Comisión: ${formatMoney(data.commission)}`,
                'viaje'
            );
        }

        return nuevoViaje;
    }

    deleteTrip(id) {
        if (!confirm('¿Eliminar este viaje?')) return;
        let viajes = this.getViajes();
        viajes = viajes.filter(v => v.id !== id);
        guardarViajes(viajes);
        mostrarNotificacion('✅ Viaje eliminado', 'success');
        document.dispatchEvent(new CustomEvent('datosActualizados'));
    }

    clearAllTrips() {
        if (!confirm('¿BORRAR TODOS LOS VIAJES? Esta acción no se puede deshacer.')) return;
        guardarViajes([]);
        mostrarNotificacion('🗑️ Todos los viajes eliminados', 'danger');
        document.dispatchEvent(new CustomEvent('datosActualizados'));
    }

    getViajesFiltrados(period = 'current-week', driverId = 'all', search = '', startDate = null, endDate = null) {
        let viajes = this.getViajes();

        if (period !== 'all') {
            let range = null;
            if (period === 'current-week') range = getWeekRange(getCurrentWeek());
            else if (period === 'last-week') {
                const week = getCurrentWeek();
                const [year, w] = week.split('-W').map(Number);
                const lastWeek = `${year}-W${String(w - 1).padStart(2, '0')}`;
                range = getWeekRange(lastWeek);
            } else if (period === 'current-month') {
                const now = new Date();
                const start = new Date(now.getFullYear(), now.getMonth(), 1);
                const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                range = { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] };
            } else if (period === 'last-month') {
                const now = new Date();
                const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                const end = new Date(now.getFullYear(), now.getMonth(), 0);
                range = { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] };
            } else if (period === 'custom') {
                if (startDate && endDate) {
                    range = { start: startDate, end: endDate };
                }
            }
            if (range) {
                viajes = viajes.filter(v => v.date >= range.start && v.date <= range.end);
            }
        }

        if (driverId !== 'all') {
            viajes = viajes.filter(v => v.driverId === driverId);
        }

        if (search) {
            const s = search.toLowerCase();
            viajes = viajes.filter(v => v.locationName.toLowerCase().includes(s) ||
                (v.driverName && v.driverName.toLowerCase().includes(s)));
        }

        viajes.sort((a, b) => b.date.localeCompare(a.date));

        return viajes;
    }

    // ---------- RENDERIZADO DE VIAJES ----------

    renderViajes() {
        const tbody = document.getElementById('viajes-body');
        if (!tbody) return;

        const period = document.getElementById('viajes-filter-period')?.value || 'current-week';
        const driverId = document.getElementById('viajes-filter-driver')?.value || 'all';
        const search = document.getElementById('viajes-buscar')?.value || '';
        const startDate = document.getElementById('viajes-start-date')?.value || null;
        const endDate = document.getElementById('viajes-end-date')?.value || null;

        const isCustom = period === 'custom';
        const startGroup = document.getElementById('viajes-custom-range-start');
        const endGroup = document.getElementById('viajes-custom-range-end');
        if (startGroup) startGroup.style.display = isCustom ? 'flex' : 'none';
        if (endGroup) endGroup.style.display = isCustom ? 'flex' : 'none';

        const viajes = this.getViajesFiltrados(period, driverId, search, startDate, endDate);
        const vehiculos = this.getVehiculos();
        const choferes = this.getChoferes();

        if (viajes.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No hay viajes con los filtros seleccionados</td></tr>';
            document.getElementById('viajes-total-price').textContent = '$0.00';
            document.getElementById('viajes-total-commission').textContent = '$0.00';
            document.getElementById('viajes-result-count').textContent = '0 viajes';
            return;
        }

        let totalPrice = 0, totalCommission = 0;
        let html = '';

        viajes.forEach(trip => {
            const driver = choferes.find(c => c.id === trip.driverId);
            const vehicle = vehiculos.find(v => v.id === trip.vehicleId);
            const driverName = driver ? (driver.nombres + ' ' + driver.apellidos) : (trip.driverName || 'Desconocido');
            const vehicleName = vehicle ? `${vehicle.name} [${vehicle.placa}]` : 'N/A';

            totalPrice += trip.price;
            totalCommission += trip.commission;

            const tipoLabel = trip.type === 'procedencia' ? 'Entrada' : 'Salida';
            const tipoColor = trip.type === 'procedencia' ? '#dbeafe' : '#dcfce7';
            const tipoTextColor = trip.type === 'procedencia' ? '#1e40af' : '#166534';

            html += `
                <tr>
                    <td>${formatDate(trip.date)}</td>
                    <td><strong>${sanitizar(driverName)}</strong></td>
                    <td>${sanitizar(vehicleName)}</td>
                    <td><span style="padding:3px 8px; border-radius:4px; font-size:0.8rem; font-weight:700; background:${tipoColor}; color:${tipoTextColor};">${tipoLabel}</span></td>
                    <td>${sanitizar(trip.locationName)}</td>
                    <td style="font-weight:700;">${formatMoney(trip.price)}</td>
                    <td style="font-weight:700; color:var(--success);">${formatMoney(trip.commission)}</td>
                    <td class="no-print">
                        <button class="btn btn-sm btn-danger" onclick="deleteTrip('${trip.id}')"><i class="fa-solid fa-trash"></i></button>
                    </td>
                </tr>
            `;
        });

        tbody.innerHTML = html;
        document.getElementById('viajes-total-price').textContent = formatMoney(totalPrice);
        document.getElementById('viajes-total-commission').textContent = formatMoney(totalCommission);
        document.getElementById('viajes-result-count').textContent = `${viajes.length} viaje(s)`;
    }

    // ---------- RENDERIZADO DE NÓMINA DE TRANSPORTE ----------

    renderNominaTransporte() {
        const tbody = document.getElementById('transporte-body');
        if (!tbody) return;

        const weekStr = document.getElementById('transporte-semana')?.value || getCurrentWeek();
        const filtroTipo = document.getElementById('transporte-filtro-tipo')?.value || 'all';
        const filtroChofer = document.getElementById('transporte-filtro-chofer')?.value || 'all';
        const busqueda = document.getElementById('transporte-buscar')?.value?.toLowerCase() || '';

        const resultado = this.calcularTransporte(weekStr, filtroChofer, filtroTipo, busqueda);
        const totalEl = document.getElementById('transporte-total');
        const countEl = document.getElementById('transporte-result-count');

        if (resultado.resultados.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">No hay trabajadores de transporte con estos filtros</td></tr>';
            if (totalEl) totalEl.textContent = '$0.00';
            if (countEl) countEl.textContent = '0 trabajadores';
            return;
        }

        let html = '';
        resultado.resultados.forEach(r => {
            const tipoBadge = r.tipo === 'chofer' ? 'badge-info' : 'badge-warning';
            html += `
                <tr>
                    <td><strong>${sanitizar(r.nombre)}</strong></td>
                    <td><span class="badge ${tipoBadge}">${r.tipo.toUpperCase()}</span></td>
                    <td>
                        <input type="number" step="0.5" value="${r.diasTrabajados}" 
                            onchange="actualizarEmpleado('${r.empleadoId}', 'diasTrabajados', this.value, 'transporte')" 
                            style="width:50px; padding:2px 4px; text-align:center; border:1px solid var(--border); border-radius:4px;">
                    </td>
                    <td>
                        <input type="number" step="0.5" value="${r.horasExtras}" 
                            onchange="actualizarEmpleado('${r.empleadoId}', 'horasExtras', this.value, 'transporte')" 
                            style="width:50px; padding:2px 4px; text-align:center; border:1px solid var(--border); border-radius:4px;">
                    </td>
                    <td>${formatMoney(r.comisiones)}</td>
                    <td>
                        <input type="number" step="0.5" value="${r.descuentos}" 
                            onchange="actualizarEmpleado('${r.empleadoId}', 'descuentosManuales', this.value, 'transporte')" 
                            style="width:55px; padding:2px 4px; text-align:center; color:var(--danger); border:1px solid var(--border); border-radius:4px;">
                    </td>
                    <td>
                        <input type="number" step="0.5" value="${r.ausencias}" 
                            onchange="actualizarEmpleado('${r.empleadoId}', 'ausencias', this.value, 'transporte')" 
                            style="width:50px; padding:2px 4px; text-align:center; color:var(--danger); border:1px solid var(--border); border-radius:4px;">
                    </td>
                    <td style="font-weight:700; color:var(--success);">${formatMoney(r.total)}</td>
                    <td>
                        <button class="btn btn-sm btn-outline" onclick="verDetalleEmpleado('${r.empleadoId}')" title="Ver detalles">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                    </td>
                </tr>
            `;
        });

        tbody.innerHTML = html;
        if (totalEl) totalEl.textContent = formatMoney(resultado.totalGeneral);
        if (countEl) countEl.textContent = `${resultado.resultados.length} trabajadores`;
    }

    // ---------- CÁLCULO DE NÓMINA DE TRANSPORTE ----------

    calcularTransporte(weekStr, filtroChofer = 'all', filtroTipo = 'all', busqueda = '') {
        const empleados = this.getTrabajadoresTransporte();
        const viajes = getViajesByWeek(weekStr);
        const config = getConfig();
        const tarifas = config.precios || { diaNormal: 10, diaFinSemana: 12, horaExtra: 1.5 };

        let trabajadores = empleados;

        if (filtroTipo !== 'all') {
            trabajadores = trabajadores.filter(e => e.tipoTransporte === filtroTipo);
        }
        if (filtroChofer !== 'all') {
            trabajadores = trabajadores.filter(e => e.id === filtroChofer);
        }
        if (busqueda) {
            trabajadores = trabajadores.filter(e => {
                const nombre = (e.nombres || '') + ' ' + (e.apellidos || '');
                return nombre.toLowerCase().includes(busqueda);
            });
        }

        const resultados = [];
        let totalGeneral = 0;

        trabajadores.forEach(emp => {
            const tipo = emp.tipoTransporte || 'chofer';
            const diasTrabajados = emp.diasTrabajados || 0;
            const ausencias = emp.ausencias || 0;
            const horasExtras = emp.horasExtras || 0;
            const descuentos = emp.descuentosManuales || 0;
            const sueldoBase = emp.sueldoSemanalTransporte || 0;

            const diasEfectivos = Math.max(0, diasTrabajados - ausencias);
            const pagoDias = diasEfectivos * tarifas.diaNormal;

            const pagoHorasExtras = horasExtras * tarifas.horaExtra;

            let comisiones = 0;
            if (tipo === 'chofer') {
                const viajesChofer = viajes.filter(v => v.driverId === emp.id);
                comisiones = viajesChofer.reduce((sum, v) => sum + (v.commission || 0), 0);
            }

            let total = sueldoBase + pagoDias + pagoHorasExtras + comisiones - descuentos;
            total = Math.max(0, total);

            resultados.push({
                empleadoId: emp.id,
                nombre: (emp.nombres || '') + ' ' + (emp.apellidos || ''),
                tipo: tipo,
                diasTrabajados: diasTrabajados,
                ausencias: ausencias,
                horasExtras: horasExtras,
                pagoDias: pagoDias,
                pagoHorasExtras: pagoHorasExtras,
                comisiones: comisiones,
                sueldoBase: sueldoBase,
                descuentos: descuentos,
                total: total,
                _emp: emp
            });

            totalGeneral += total;
        });

        return {
            resultados: resultados,
            totalGeneral: totalGeneral,
            semana: weekStr
        };
    }

    // ---------- GUARDAR NÓMINA DE TRANSPORTE ----------

    guardarNomina() {
        const weekStr = document.getElementById('transporte-semana')?.value || getCurrentWeek();
        const resultado = this.calcularTransporte(weekStr, 'all', 'all');
        if (resultado.resultados.length === 0) {
            mostrarNotificacion('No hay trabajadores para guardar', 'warning');
            return;
        }

        if (!confirm(`¿Guardar nómina de Transporte para ${weekStr}?`)) return;

        const payroll = guardarNomina('transporte', resultado, 'semanal');
        mostrarNotificacion(`✅ Nómina de Transporte guardada. ID: ${payroll.id}`, 'success');
        if (typeof renderDashboard === 'function') renderDashboard();

        // 🔥 ENVIAR NOTIFICACIÓN A TELEGRAM
        if (typeof enviarTelegram === 'function') {
            const totalNeto = resultado.totalGeneral || 0;
            const trabajadores = resultado.resultados.length;
            enviarTelegram(
                `📋 *NÓMINA DE TRANSPORTE GUARDADA*\n` +
                `Semana: ${weekStr}\n` +
                `Trabajadores: ${trabajadores}\n` +
                `Total a Pagar: ${formatMoney(totalNeto)}`,
                'nomina'
            );
        }
    }

    // ---------- EXPORTACIÓN A PDF (Nómina) ----------

    exportarPDFNomina() {
        const weekStr = document.getElementById('transporte-semana')?.value || getCurrentWeek();
        const resultado = this.calcularTransporte(weekStr, 'all', 'all');
        if (resultado.resultados.length === 0) {
            mostrarNotificacion('No hay datos para exportar', 'warning');
            return;
        }

        const headers = ['Trabajador', 'Tipo', 'Días', 'H. Extras', 'Comisiones', 'Descuentos', 'Ausencias', 'Total'];
        const rows = resultado.resultados.map(r => [
            r.nombre,
            r.tipo.toUpperCase(),
            r.diasTrabajados.toString(),
            r.horasExtras.toString(),
            formatMoney(r.comisiones),
            formatMoney(r.descuentos),
            r.ausencias.toString(),
            formatMoney(r.total)
        ]);

        const totales = [
            { label: 'Total Nómina Transporte', value: formatMoney(resultado.totalGeneral), bold: true }
        ];

        const config = getConfig();
        generarPDF({
            titulo: 'NÓMINA DE TRANSPORTE',
            subtitulo: `Semana ${weekStr}`,
            headers: headers,
            rows: rows,
            totales: totales,
            firmas: ['Administración', 'Conformidad'],
            nombreArchivo: `Nomina_Transporte_${weekStr}.pdf`,
            empresa: config.empresa
        });
    }

    // ---------- EXPORTACIÓN A EXCEL (Viajes) ----------

    exportarExcelViajes() {
        const period = document.getElementById('viajes-filter-period')?.value || 'current-week';
        const driverId = document.getElementById('viajes-filter-driver')?.value || 'all';
        const search = document.getElementById('viajes-buscar')?.value || '';
        const startDate = document.getElementById('viajes-start-date')?.value || null;
        const endDate = document.getElementById('viajes-end-date')?.value || null;

        const viajes = this.getViajesFiltrados(period, driverId, search, startDate, endDate);
        if (viajes.length === 0) {
            mostrarNotificacion('No hay datos para exportar', 'warning');
            return;
        }

        const choferes = this.getChoferes();
        const vehiculos = this.getVehiculos();

        const data = viajes.map(t => {
            const driver = choferes.find(c => c.id === t.driverId);
            const vehicle = vehiculos.find(v => v.id === t.vehicleId);
            return {
                'Fecha': formatDate(t.date),
                'Chofer': driver ? (driver.nombres + ' ' + driver.apellidos) : (t.driverName || 'Desconocido'),
                'Vehículo': vehicle ? vehicle.name : 'N/A',
                'Placa': vehicle ? vehicle.placa : 'N/A',
                'Tipo': t.type === 'procedencia' ? 'Entrada' : 'Salida',
                'Ubicación': t.locationName,
                'Precio ($)': t.price,
                'Comisión ($)': t.commission,
                'Neto ($)': t.price - t.commission
            };
        });

        exportarExcel(data, `Viajes_${getCurrentDate()}`, 'Viajes');
    }

    // ---------- EXPORTACIÓN A PDF (Viajes - Resumen) ----------

    exportarPDFViajes() {
        const period = document.getElementById('viajes-filter-period')?.value || 'current-week';
        const driverId = document.getElementById('viajes-filter-driver')?.value || 'all';
        const search = document.getElementById('viajes-buscar')?.value || '';
        const startDate = document.getElementById('viajes-start-date')?.value || null;
        const endDate = document.getElementById('viajes-end-date')?.value || null;

        const viajes = this.getViajesFiltrados(period, driverId, search, startDate, endDate);
        if (viajes.length === 0) {
            mostrarNotificacion('No hay datos para exportar', 'warning');
            return;
        }

        const choferes = this.getChoferes();
        const vehiculos = this.getVehiculos();

        const headers = ['Fecha', 'Chofer', 'Vehículo', 'Placa', 'Tipo', 'Ubicación', 'Precio', 'Comisión'];
        const rows = viajes.map(t => {
            const driver = choferes.find(c => c.id === t.driverId);
            const vehicle = vehiculos.find(v => v.id === t.vehicleId);
            return [
                formatDate(t.date),
                driver ? (driver.nombres + ' ' + driver.apellidos) : (t.driverName || 'Desconocido'),
                vehicle ? vehicle.name : 'N/A',
                vehicle ? vehicle.placa : 'N/A',
                t.type === 'procedencia' ? 'Entrada' : 'Salida',
                t.locationName,
                formatMoney(t.price),
                formatMoney(t.commission)
            ];
        });

        const totalPrice = viajes.reduce((sum, t) => sum + t.price, 0);
        const totalCommission = viajes.reduce((sum, t) => sum + t.commission, 0);

        const totales = [
            { label: 'Total Precio', value: formatMoney(totalPrice), bold: true },
            { label: 'Total Comisión', value: formatMoney(totalCommission), bold: true },
            { label: 'Neto Total', value: formatMoney(totalPrice - totalCommission), bold: true }
        ];

        const config = getConfig();
        const periodLabel = this.getPeriodLabel(period);

        generarPDF({
            titulo: 'RELACIÓN DE VIAJES',
            subtitulo: `Período: ${periodLabel}`,
            headers: headers,
            rows: rows,
            totales: totales,
            firmas: ['Administración', 'Conformidad'],
            nombreArchivo: `Viajes_${getCurrentDate()}.pdf`,
            empresa: config.empresa
        });
    }

    // ---------- UTILIDAD: Etiqueta de período ----------

    getPeriodLabel(period) {
        if (period === 'all') return 'Todo el Historial';
        if (period === 'current-week') {
            const r = getWeekRange(getCurrentWeek());
            return `Semana del ${formatDate(r.start)} al ${formatDate(r.end)}`;
        }
        if (period === 'last-week') {
            const week = getCurrentWeek();
            const [year, w] = week.split('-W').map(Number);
            const lastWeek = `${year}-W${String(w - 1).padStart(2, '0')}`;
            const r = getWeekRange(lastWeek);
            return `Semana Pasada (${formatDate(r.start)} al ${formatDate(r.end)})`;
        }
        if (period === 'current-month') {
            const now = new Date();
            const monthName = now.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
            return `Mes de ${monthName.charAt(0).toUpperCase() + monthName.slice(1)}`;
        }
        if (period === 'last-month') {
            const now = new Date();
            const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const monthName = d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
            return `Mes de ${monthName.charAt(0).toUpperCase() + monthName.slice(1)} (Pasado)`;
        }
        if (period === 'custom') {
            const s = document.getElementById('viajes-start-date')?.value;
            const e = document.getElementById('viajes-end-date')?.value;
            if (s && e) return `Del ${formatDate(s)} al ${formatDate(e)}`;
            return 'Rango Personalizado';
        }
        return '';
    }

    // ---------- RENDERIZADO DE CONFIGURACIÓN DE RUTAS ----------

    renderConfigRutas() {
        const container = document.getElementById('routes-config-container');
        if (!container) return;

        const config = getConfig();
        const todasLasRutas = [...(config.rutas?.procedencias || []), ...(config.rutas?.destinos || [])];

        if (todasLasRutas.length === 0) {
            container.innerHTML = '<p class="text-muted text-center">No hay rutas configuradas.</p>';
            return;
        }

        let html = '<div class="form-row" style="grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px;">';
        todasLasRutas.forEach(ruta => {
            const km = config.routesKm?.[ruta.name] || ruta.km || 50;
            html += `
                <div style="background:#f8fafc; padding:10px; border-radius:6px; border:1px solid var(--border); display:flex; flex-direction:column; gap:4px;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <strong style="font-size:0.85rem;">${sanitizar(ruta.name)}</strong>
                        <span style="font-size:0.7rem; color:var(--text-muted);">${ruta.type === 'procedencia' ? '📥 Entrada' : '📤 Salida'}</span>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <div style="flex:1; min-width:60px;">
                            <label style="font-size:0.6rem; color:var(--text-muted);">Precio</label>
                            <input type="number" step="0.01" value="${ruta.price}" onchange="updateRuta('${ruta.id}', 'price', this.value)" style="width:100%; padding:3px 5px; border:1px solid var(--border); border-radius:4px; font-size:0.8rem;">
                        </div>
                        <div style="flex:1; min-width:60px;">
                            <label style="font-size:0.6rem; color:var(--text-muted);">Comisión</label>
                            <input type="number" step="0.01" value="${ruta.commission}" onchange="updateRuta('${ruta.id}', 'commission', this.value)" style="width:100%; padding:3px 5px; border:1px solid var(--border); border-radius:4px; font-size:0.8rem;">
                        </div>
                        <div style="flex:1; min-width:60px;">
                            <label style="font-size:0.6rem; color:var(--text-muted);">KM</label>
                            <input type="number" step="1" value="${km}" onchange="updateRutaKm('${ruta.name}', this.value)" style="width:100%; padding:3px 5px; border:1px solid var(--border); border-radius:4px; font-size:0.8rem;">
                        </div>
                        <button class="btn btn-sm btn-danger" onclick="deleteRuta('${ruta.id}')" style="padding:2px 8px; font-size:0.7rem; align-self:flex-end;">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        });
        html += '</div>';

        html += `
            <div style="display:flex; gap:10px; margin-top:15px; flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" onclick="addRuta('procedencia')"><i class="fa-solid fa-plus"></i> Agregar Procedencia</button>
                <button class="btn btn-primary btn-sm" onclick="addRuta('destino')"><i class="fa-solid fa-plus"></i> Agregar Destino</button>
            </div>
        `;

        container.innerHTML = html;
    }

    // ---------- LLENAR SELECTS (FORMULARIO DE VIAJES) ----------

    llenarSelects() {
        // 1. Select de choferes en el formulario de viajes
        const driverSelect = document.getElementById('trip-driver');
        if (driverSelect) {
            const currentVal = driverSelect.value;
            const choferes = this.getChoferes();
            driverSelect.innerHTML = '<option value="">-- Seleccionar --</option>';
            choferes.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.textContent = (c.nombres || '') + ' ' + (c.apellidos || '');
                driverSelect.appendChild(opt);
            });
            if (currentVal) driverSelect.value = currentVal;
        } else {
            console.warn('[Transporte] No se encontró el select "trip-driver" en el DOM.');
        }

        // 2. Select de vehículos en el formulario de viajes
        const vehicleSelect = document.getElementById('trip-vehicle');
        if (vehicleSelect) {
            const currentVal = vehicleSelect.value;
            const vehiculos = this.getVehiculos();
            vehicleSelect.innerHTML = '<option value="">-- Seleccionar --</option>';
            vehiculos.forEach(v => {
                const opt = document.createElement('option');
                opt.value = v.id;
                opt.textContent = `${v.name} [${v.placa}]`;
                vehicleSelect.appendChild(opt);
            });
            if (currentVal) vehicleSelect.value = currentVal;
        } else {
            console.warn('[Transporte] No se encontró el select "trip-vehicle" en el DOM.');
        }

        // 3. Actualizar ubicaciones según el tipo seleccionado
        this.updateTripDestinations();

        // 4. Select de choferes en filtros de viajes
        const filterDriver = document.getElementById('viajes-filter-driver');
        if (filterDriver) {
            const currentVal = filterDriver.value;
            const choferes = this.getChoferes();
            filterDriver.innerHTML = '<option value="all">Todos los Choferes</option>';
            choferes.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.textContent = (c.nombres || '') + ' ' + (c.apellidos || '');
                filterDriver.appendChild(opt);
            });
            if (currentVal) filterDriver.value = currentVal;
        }

        // 5. Select de choferes en filtros de nómina
        const filterChoferNomina = document.getElementById('transporte-filtro-chofer');
        if (filterChoferNomina) {
            const currentVal = filterChoferNomina.value;
            const choferes = this.getChoferes();
            filterChoferNomina.innerHTML = '<option value="all">Todos</option>';
            choferes.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.textContent = (c.nombres || '') + ' ' + (c.apellidos || '');
                filterChoferNomina.appendChild(opt);
            });
            if (currentVal) filterChoferNomina.value = currentVal;
        }
    }

    updateTripDestinations() {
        const type = document.getElementById('trip-type')?.value || 'procedencia';
        const locationSelect = document.getElementById('trip-location');
        const label = document.getElementById('trip-location-label');
        if (!locationSelect) return;

        if (type === 'procedencia') {
            if (label) label.textContent = 'Procedencia';
            const procedencias = this.getProcedencias();
            locationSelect.innerHTML = '<option value="">-- Seleccionar --</option>';
            procedencias.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = `${sanitizar(p.name)} ($${p.price})`;
                locationSelect.appendChild(opt);
            });
        } else {
            if (label) label.textContent = 'Destino';
            const destinos = this.getDestinos();
            locationSelect.innerHTML = '<option value="">-- Seleccionar --</option>';
            destinos.forEach(d => {
                const opt = document.createElement('option');
                opt.value = d.id;
                opt.textContent = `${sanitizar(d.name)} ($${d.price})`;
                locationSelect.appendChild(opt);
            });
        }
    }

    // ---------- AGREGAR VIAJE DESDE FORMULARIO ----------

    addTripFromForm() {
        const date = document.getElementById('trip-date')?.value || getCurrentDate();
        const driverId = document.getElementById('trip-driver')?.value;
        const vehicleId = document.getElementById('trip-vehicle')?.value;
        const type = document.getElementById('trip-type')?.value || 'procedencia';
        const locationId = document.getElementById('trip-location')?.value;

        // Validaciones
        if (!driverId) { mostrarNotificacion('⚠️ Seleccione un chofer', 'warning'); return; }
        if (!vehicleId) { mostrarNotificacion('⚠️ Seleccione un vehículo', 'warning'); return; }
        if (!locationId) { mostrarNotificacion('⚠️ Seleccione una ubicación', 'warning'); return; }

        // Obtener la ruta seleccionada
        const rutas = type === 'procedencia' ? this.getProcedencias() : this.getDestinos();
        const ruta = rutas.find(r => r.id === locationId);
        if (!ruta) { mostrarNotificacion('⚠️ Ubicación no encontrada', 'danger'); return; }

        // Obtener el nombre del chofer
        const chofer = this.getChoferes().find(c => c.id === driverId);
        const driverName = chofer ? (chofer.nombres + ' ' + chofer.apellidos) : '';

        // Crear el viaje
        const trip = this.addTrip({
            date: date,
            driverId: driverId,
            driverName: driverName,
            vehicleId: vehicleId,
            type: type,
            locationId: locationId,
            locationName: ruta.name,
            price: ruta.price,
            commission: ruta.commission
        });

        // Refrescar vistas
        this.renderViajes();
        this.renderNominaTransporte();
        mostrarNotificacion(`✅ Viaje a ${ruta.name} registrado (${formatMoney(ruta.price)})`, 'success');
    }

    // ---------- RENDERIZADO COMPLETO ----------

    renderAll() {
        this.llenarSelects();
        this.renderViajes();
        this.renderNominaTransporte();
        // Configuración de rutas se renderiza desde system.js al abrir la pestaña de configuración
        if (document.getElementById('routes-config-container')) {
            this.renderConfigRutas();
        }
    }
}

// ============================================================
// 3. INSTANCIA ÚNICA Y FUNCIONES GLOBALES (Wrappers)
// ============================================================

let transporteInstance = null;

function getTransporteModule() {
    if (!transporteInstance) {
        transporteInstance = new TransporteModule();
    }
    return transporteInstance;
}

// Funciones para exportar globalmente
function renderTransporte() {
    const mod = getTransporteModule();
    mod.renderNominaTransporte();
}

function renderViajes() {
    const mod = getTransporteModule();
    mod.renderViajes();
}

function addTrip() {
    const mod = getTransporteModule();
    mod.addTripFromForm();
}

function deleteTrip(id) {
    const mod = getTransporteModule();
    mod.deleteTrip(id);
}

function clearAllTrips() {
    const mod = getTransporteModule();
    mod.clearAllTrips();
}

function aplicarFiltrosTransporte() {
    const mod = getTransporteModule();
    mod.renderNominaTransporte();
}

function aplicarFiltrosViajes() {
    const mod = getTransporteModule();
    mod.renderViajes();
}

function exportarPDFTransporte() {
    const mod = getTransporteModule();
    mod.exportarPDFNomina();
}

function guardarNominaTransporte() {
    const mod = getTransporteModule();
    mod.guardarNomina();
}

function exportarExcelViajes() {
    const mod = getTransporteModule();
    mod.exportarExcelViajes();
}

function exportarPDFViajes() {
    const mod = getTransporteModule();
    mod.exportarPDFViajes();
}

function updateTripDestinations() {
    const mod = getTransporteModule();
    mod.updateTripDestinations();
}

function llenarSelectsTransporte() {
    const mod = getTransporteModule();
    mod.llenarSelects();
}

// Funciones para configuración de rutas (desde la pestaña de configuración)
function renderConfigRutasTransporte() {
    const mod = getTransporteModule();
    mod.renderConfigRutas();
}

function updateRuta(id, field, value) {
    const config = getConfig();
    if (!config.rutas) return;
    let ruta = config.rutas.procedencias.find(r => r.id === id);
    if (!ruta) ruta = config.rutas.destinos.find(r => r.id === id);
    if (ruta) {
        ruta[field] = parseNumber(value);
        guardarConfig(config);
        renderConfigRutasTransporte();
        mostrarNotificacion('✅ Ruta actualizada', 'success');
    }
}

function updateRutaKm(name, value) {
    const config = getConfig();
    if (!config.routesKm) config.routesKm = {};
    config.routesKm[name] = parseNumber(value);
    guardarConfig(config);
    renderConfigRutasTransporte();
    mostrarNotificacion('✅ KM actualizado', 'success');
}

function deleteRuta(id) {
    if (!confirm('¿Eliminar esta ruta?')) return;
    const config = getConfig();
    if (!config.rutas) return;
    config.rutas.procedencias = config.rutas.procedencias.filter(r => r.id !== id);
    config.rutas.destinos = config.rutas.destinos.filter(r => r.id !== id);
    guardarConfig(config);
    renderConfigRutasTransporte();
    mostrarNotificacion('✅ Ruta eliminada', 'success');
}

function addRuta(tipo) {
    const name = prompt(`Nombre de la ${tipo === 'procedencia' ? 'Procedencia' : 'Destino'}:`);
    if (!name || !name.trim()) return;
    const config = getConfig();
    if (!config.rutas) config.rutas = { procedencias: [], destinos: [] };
    const nuevaRuta = {
        id: generateId(),
        name: name.trim().toUpperCase(),
        price: 0,
        commission: 0,
        km: 50,
        type: tipo
    };
    if (tipo === 'procedencia') {
        config.rutas.procedencias.push(nuevaRuta);
    } else {
        config.rutas.destinos.push(nuevaRuta);
    }
    guardarConfig(config);
    renderConfigRutasTransporte();
    mostrarNotificacion(`✅ ${tipo} agregada: ${nuevaRuta.name}`, 'success');
}

// ============================================================
// 4. INICIALIZACIÓN AUTOMÁTICA
// ============================================================

function inicializarTransporte() {
    console.log('[Transporte] Inicializando módulo...');
    const mod = getTransporteModule();
    mod.renderAll();

    // Configurar evento para cambio de tipo en el formulario de viajes
    const tripType = document.getElementById('trip-type');
    if (tripType) {
        tripType.addEventListener('change', function() {
            mod.updateTripDestinations();
        });
    }

    // Configurar eventos de filtros de viajes
    const filterPeriod = document.getElementById('viajes-filter-period');
    if (filterPeriod) {
        filterPeriod.addEventListener('change', function() {
            const isCustom = this.value === 'custom';
            const startGroup = document.getElementById('viajes-custom-range-start');
            const endGroup = document.getElementById('viajes-custom-range-end');
            if (startGroup) startGroup.style.display = isCustom ? 'flex' : 'none';
            if (endGroup) endGroup.style.display = isCustom ? 'flex' : 'none';
            mod.renderViajes();
        });
    }

    const filterDriver = document.getElementById('viajes-filter-driver');
    if (filterDriver) {
        filterDriver.addEventListener('change', () => mod.renderViajes());
    }

    const searchInput = document.getElementById('viajes-buscar');
    if (searchInput) {
        searchInput.addEventListener('input', () => mod.renderViajes());
    }

    const startDate = document.getElementById('viajes-start-date');
    const endDate = document.getElementById('viajes-end-date');
    if (startDate) startDate.addEventListener('change', () => mod.renderViajes());
    if (endDate) endDate.addEventListener('change', () => mod.renderViajes());

    // Configurar eventos de filtros de nómina
    const transporteSemana = document.getElementById('transporte-semana');
    if (transporteSemana) {
        transporteSemana.addEventListener('change', () => mod.renderNominaTransporte());
    }

    const filtroTipo = document.getElementById('transporte-filtro-tipo');
    if (filtroTipo) {
        filtroTipo.addEventListener('change', () => mod.renderNominaTransporte());
    }

    const filtroChofer = document.getElementById('transporte-filtro-chofer');
    if (filtroChofer) {
        filtroChofer.addEventListener('change', () => mod.renderNominaTransporte());
    }

    const buscarInput = document.getElementById('transporte-buscar');
    if (buscarInput) {
        buscarInput.addEventListener('input', () => mod.renderNominaTransporte());
    }

    console.log('[Transporte] Inicialización completada.');
}

// ============================================================
// 5. EXPORTAR FUNCIONES AL ÁMBITO GLOBAL
// ============================================================

window.TransporteModule = TransporteModule;
window.getTransporteModule = getTransporteModule;
window.renderTransporte = renderTransporte;
window.renderViajes = renderViajes;
window.addTrip = addTrip;
window.deleteTrip = deleteTrip;
window.clearAllTrips = clearAllTrips;
window.aplicarFiltrosTransporte = aplicarFiltrosTransporte;
window.aplicarFiltrosViajes = aplicarFiltrosViajes;
window.exportarPDFTransporte = exportarPDFTransporte;
window.guardarNominaTransporte = guardarNominaTransporte;
window.exportarExcelViajes = exportarExcelViajes;
window.exportarPDFViajes = exportarPDFViajes;
window.updateTripDestinations = updateTripDestinations;
window.llenarSelectsTransporte = llenarSelectsTransporte;
window.renderConfigRutasTransporte = renderConfigRutasTransporte;
window.updateRuta = updateRuta;
window.updateRutaKm = updateRutaKm;
window.deleteRuta = deleteRuta;
window.addRuta = addRuta;
window.inicializarTransporte = inicializarTransporte;

// ============================================================
// 6. INICIALIZACIÓN AL CARGAR (desde system.js)
// ============================================================

document.addEventListener('DOMContentLoaded', function() {
    setTimeout(inicializarTransporte, 400);
});

console.log('[Transporte.js] Cargado y listo.');