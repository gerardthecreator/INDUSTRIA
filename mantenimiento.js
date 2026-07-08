/**
 * ============================================================
 * MANTENIMIENTO.JS – MÓDULO DE CONTROL DE FLOTA Y MANTENIMIENTO
 * ============================================================
 * Responsabilidades:
 *   - Cálculo de kilometraje estimado por vehículo (basado en viajes)
 *   - Semáforo de estado para componentes (Aceite, Frenos, Neumáticos)
 *   - Renderizado de tarjetas de vehículos en el dashboard
 *   - Registro de reparaciones (CRUD)
 *   - Historial de reparaciones con filtros y paginación
 *   - Modal de detalle de vehículo con últimas reparaciones
 *   - Configuración de kilómetros por ruta (integración con routesKm)
 *   - Exportación a PDF del historial de mantenimiento
 *   - Notificaciones a Telegram al registrar una reparación (NUEVO)
 * ============================================================
 */

'use strict';

// ============================================================
// 1. CONSTANTES Y CONFIGURACIÓN
// ============================================================

const THRESHOLDS = {
    Aceite: 5000,
    Frenos: 15000,
    Neumaticos: 30000
};

const DEFAULT_ACTIONS = ['Aceite', 'Frenos', 'Neumáticos', 'Correctivo'];

// SVG inline para "Sin Foto" (reemplaza a via.placeholder.com)
const DEFAULT_PHOTO_SVG = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="140"><rect width="100%" height="100%" fill="#e2e8f0"/><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" fill="#1e293b" font-size="16" font-weight="bold" font-family="sans-serif">SIN FOTO</text></svg>';

// ============================================================
// 2. CLASE MANTENIMIENTO_MODULE
// ============================================================

class MantenimientoModule {
    constructor() {
        this.historyFilteredData = [];
        this.historySortField = 'date';
        this.historySortOrder = 'desc';
        this.historyCurrentPage = 1;
        this.HISTORY_ROWS_PER_PAGE = 20;
        this.vehicleIdEnModal = null;
        this.inicializarConfig();
    }

    // ---------- INICIALIZACIÓN DE CONFIGURACIÓN ----------

    inicializarConfig() {
        const config = getConfig();
        if (!config.mantenimiento) {
            config.mantenimiento = {
                aceiteKm: 5000,
                frenosKm: 15000,
                neumaticosKm: 30000
            };
            guardarConfig(config);
        }
        if (!config.actionTypes) {
            config.actionTypes = [...DEFAULT_ACTIONS];
            guardarConfig(config);
        }
        // Asegurar que routesKm exista
        if (!config.routesKm) {
            config.routesKm = {};
            guardarConfig(config);
        }
    }

    // ---------- GETTERS DE DATOS ----------

    getVehiculos() {
        return getVehiculos() || [];
    }

    getViajes() {
        return getViajes() || [];
    }

    getMantenimientos() {
        return getMantenimientos() || [];
    }

    getRoutesKm() {
        return getConfig().routesKm || {};
    }

    getActionTypes() {
        return getConfig().actionTypes || DEFAULT_ACTIONS;
    }

    // ---------- CÁLCULO DE MÉTRICAS ----------

    /**
     * Calcula el kilometraje total y el desgaste actual de cada componente
     * @param {string} vehicleId
     * @returns {Object} { totalKm, currentAceite, currentFrenos, currentNeumaticos }
     */
    calcularMetricas(vehicleId) {
        const viajes = this.getViajes();
        const mantenimientos = this.getMantenimientos();
        const routesKm = this.getRoutesKm();

        let totalKm = 0;

        // 1. Sumar kilómetros basados en viajes
        viajes.forEach(trip => {
            if (trip.vehicleId === vehicleId) {
                const location = trip.locationName ? trip.locationName.toUpperCase() : '';
                const kmPerTrip = routesKm[location] || 50;
                totalKm += kmPerTrip;
            }
        });

        // 2. Calcular desgaste actual restando los kilómetros en que se hizo mantenimiento
        // Buscar últimos mantenimientos de cada tipo
        const histVehiculo = mantenimientos.filter(h => h.vehicleId === vehicleId);
        histVehiculo.sort((a, b) => b.date.localeCompare(a.date));

        let lastAceiteKm = 0;
        let lastFrenosKm = 0;
        let lastNeumaticosKm = 0;

        // Recorremos los mantenimientos en orden descendente para encontrar el último de cada tipo
        const encontrados = { Aceite: false, Frenos: false, Neumaticos: false };

        for (const h of histVehiculo) {
            if (!encontrados.Aceite && h.type === 'Aceite') {
                const kmHastaFecha = this.getKmHastaFecha(vehicleId, h.date);
                lastAceiteKm = kmHastaFecha;
                encontrados.Aceite = true;
            }
            if (!encontrados.Frenos && h.type === 'Frenos') {
                const kmHastaFecha = this.getKmHastaFecha(vehicleId, h.date);
                lastFrenosKm = kmHastaFecha;
                encontrados.Frenos = true;
            }
            if (!encontrados.Neumaticos && h.type === 'Neumáticos') {
                const kmHastaFecha = this.getKmHastaFecha(vehicleId, h.date);
                lastNeumaticosKm = kmHastaFecha;
                encontrados.Neumaticos = true;
            }
            if (encontrados.Aceite && encontrados.Frenos && encontrados.Neumaticos) break;
        }

        // Si no hay mantenimiento, el desgaste es todo el kilometraje
        const currentAceite = lastAceiteKm > 0 ? totalKm - lastAceiteKm : totalKm;
        const currentFrenos = lastFrenosKm > 0 ? totalKm - lastFrenosKm : totalKm;
        const currentNeumaticos = lastNeumaticosKm > 0 ? totalKm - lastNeumaticosKm : totalKm;

        return {
            totalKm: totalKm,
            currentAceite: Math.max(0, currentAceite),
            currentFrenos: Math.max(0, currentFrenos),
            currentNeumaticos: Math.max(0, currentNeumaticos)
        };
    }

    /**
     * Obtiene el kilometraje acumulado hasta una fecha específica para un vehículo
     * @param {string} vehicleId
     * @param {string} dateStr - YYYY-MM-DD
     * @returns {number}
     */
    getKmHastaFecha(vehicleId, dateStr) {
        const viajes = this.getViajes();
        const routesKm = this.getRoutesKm();
        let km = 0;
        const viajesFiltrados = viajes
            .filter(v => v.vehicleId === vehicleId && v.date <= dateStr)
            .sort((a, b) => a.date.localeCompare(b.date));
        viajesFiltrados.forEach(trip => {
            const location = trip.locationName ? trip.locationName.toUpperCase() : '';
            km += routesKm[location] || 50;
        });
        return km;
    }

    // ---------- ESTADO DEL SEMÁFORO ----------

    getStatusClass(current, max) {
        if (current >= max) return 'red';
        if (current >= max * 0.85) return 'yellow';
        return 'green';
    }

    getStatusLabel(current, max) {
        if (current >= max) return 'VENCIDO';
        if (current >= max * 0.85) return 'POR VENCER';
        return 'AL DÍA';
    }

    // ---------- RENDERIZADO DEL DASHBOARD ----------

    renderDashboard() {
        const container = document.getElementById('fleet-container');
        if (!container) return;

        const vehiculos = this.getVehiculos();
        const totalEl = document.getElementById('maint-total-vehiculos');
        const verdeEl = document.getElementById('maint-verde');
        const amarilloEl = document.getElementById('maint-amarillo');
        const rojoEl = document.getElementById('maint-rojo');

        let total = vehiculos.length;
        let verdes = 0,
            amarillos = 0,
            rojos = 0;

        if (total === 0) {
            container.innerHTML = `
                <div style="grid-column: span 3; text-align:center; padding:40px; color:var(--text-muted);">
                    <i class="fa-solid fa-truck" style="font-size:3rem; display:block; margin-bottom:15px;"></i>
                    <p>No hay vehículos registrados en el sistema.</p>
                    <p style="font-size:0.8rem; margin-top:8px;">Agrega vehículos desde la configuración o desde el módulo de fletes.</p>
                </div>
            `;
            if (totalEl) totalEl.textContent = '0';
            if (verdeEl) verdeEl.textContent = '0';
            if (amarilloEl) amarilloEl.textContent = '0';
            if (rojoEl) rojoEl.textContent = '0';
            return;
        }

        const thresholds = getConfig().mantenimiento || { aceiteKm: 5000, frenosKm: 15000, neumaticosKm: 30000 };

        let html = '';
        vehiculos.forEach(v => {
            const metrics = this.calcularMetricas(v.id);
            const sAceite = this.getStatusClass(metrics.currentAceite, thresholds.aceiteKm);
            const sFrenos = this.getStatusClass(metrics.currentFrenos, thresholds.frenosKm);
            const sNeum = this.getStatusClass(metrics.currentNeumaticos, thresholds.neumaticosKm);

            let generalStatus = 'green';
            if (sAceite === 'yellow' || sFrenos === 'yellow' || sNeum === 'yellow') generalStatus = 'yellow';
            if (sAceite === 'red' || sFrenos === 'red' || sNeum === 'red') generalStatus = 'red';

            if (generalStatus === 'green') verdes++;
            else if (generalStatus === 'yellow') amarillos++;
            else rojos++;

            const photoSrc = v.photo || DEFAULT_PHOTO_SVG;
            const maintCount = this.getMantenimientos().filter(h => h.vehicleId === v.id).length;

            html += `
                <div class="vehicle-card card-vehiculo-click" onclick="verDetalleVehiculo('${v.id}')" data-vehicle-id="${v.id}">
                    <div class="vehicle-header bg-${generalStatus}">
                        <strong>${sanitizar(v.name)}</strong>
                        <span style="font-family: monospace; font-weight: bold;">${sanitizar(v.placa)}</span>
                        <span style="font-size:0.7rem; background:rgba(255,255,255,0.2); padding:2px 8px; border-radius:4px;">
                            <i class="fa-solid fa-eye"></i> Detalle
                        </span>
                    </div>
                    <div style="position:relative; height:140px; background:#e2e8f0; overflow:hidden;">
                        <img src="${photoSrc}" style="width:100%; height:100%; object-fit:cover;" 
                             onerror="this.src='${DEFAULT_PHOTO_SVG}'">
                        <label style="position:absolute; bottom:8px; right:8px; background:rgba(15,23,42,0.8); color:white; padding:4px 8px; border-radius:4px; font-size:0.7rem; cursor:pointer; font-family:var(--font-main);">
                            <i class="fa-solid fa-camera"></i> Foto
                            <input type="file" accept="image/*" onchange="uploadVehiclePhoto('${v.id}', this)" style="display:none;">
                        </label>
                    </div>
                    <div class="vehicle-body">
                        <p style="font-size:0.9rem; margin-bottom:10px;">
                            <strong>Odómetro Estimado:</strong> ${metrics.totalKm.toLocaleString()} KM
                            <span style="font-size:0.7rem; color:var(--text-muted); margin-left:10px;">
                                <i class="fa-solid fa-wrench"></i> ${maintCount} reparaciones
                            </span>
                        </p>
                        <div class="component-status">
                            <div class="status-item">
                                <span><i class="fa-solid fa-oil-can"></i> Aceite Motor (${thresholds.aceiteKm}K)</span>
                                <span class="badge ${sAceite}">${metrics.currentAceite.toLocaleString()} / ${thresholds.aceiteKm} KM</span>
                            </div>
                            <div class="status-item">
                                <span><i class="fa-solid fa-circle-dot"></i> Frenos / Aire (${thresholds.frenosKm}K)</span>
                                <span class="badge ${sFrenos}">${metrics.currentFrenos.toLocaleString()} / ${thresholds.frenosKm} KM</span>
                            </div>
                            <div class="status-item">
                                <span><i class="fa-solid fa-truck-monster"></i> Neumáticos (${thresholds.neumaticosKm}K)</span>
                                <span class="badge ${sNeum}">${metrics.currentNeumaticos.toLocaleString()} / ${thresholds.neumaticosKm} KM</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
        if (totalEl) totalEl.textContent = total;
        if (verdeEl) verdeEl.textContent = verdes;
        if (amarilloEl) amarilloEl.textContent = amarillos;
        if (rojoEl) rojoEl.textContent = rojos;
    }

    // ---------- REGISTRO DE MANTENIMIENTO ----------

    addMantenimiento(data) {
        const mantenimientos = this.getMantenimientos();
        const newMaint = {
            id: generateId(),
            vehicleId: data.vehicleId,
            type: data.type,
            date: data.date,
            desc: data.desc.toUpperCase(),
            cost: parseNumber(data.cost)
        };
        mantenimientos.push(newMaint);
        guardarMantenimientos(mantenimientos);
        mostrarNotificacion('✅ Reparación registrada correctamente', 'success');
        this.renderDashboard();
        this.renderHistorial();
        document.dispatchEvent(new CustomEvent('datosActualizados'));

        // 🔥 ENVIAR NOTIFICACIÓN A TELEGRAM
        if (typeof enviarTelegram === 'function') {
            const vehicle = this.getVehiculos().find(v => v.id === data.vehicleId);
            const vehicleName = vehicle ? `${vehicle.name} [${vehicle.placa}]` : 'Vehículo desconocido';
            enviarTelegram(
                `🔧 *MANTENIMIENTO REGISTRADO*\n` +
                `Vehículo: ${vehicleName}\n` +
                `Fecha: ${data.date || getCurrentDate()}\n` +
                `Tipo: ${data.type.toUpperCase()}\n` +
                `Descripción: ${data.desc.toUpperCase()}\n` +
                `Costo: ${formatMoney(data.cost)}`,
                'mantenimiento'
            );
        }

        return newMaint;
    }

    deleteMantenimiento(id) {
        if (!confirm('¿Eliminar esta reparación?')) return;
        let mantenimientos = this.getMantenimientos();
        mantenimientos = mantenimientos.filter(h => h.id !== id);
        guardarMantenimientos(mantenimientos);
        mostrarNotificacion('✅ Reparación eliminada', 'success');
        this.renderDashboard();
        this.renderHistorial();
        document.dispatchEvent(new CustomEvent('datosActualizados'));
    }

    // ---------- HISTORIAL CON FILTROS Y PAGINACIÓN ----------

    getHistorialFiltrado(period, vehicleId, startDate, endDate) {
        let filtered = [...this.getMantenimientos()];

        // Filtro por período
        if (period !== 'all') {
            let range = null;
            if (period === 'this-week') {
                const week = getCurrentWeek();
                range = getWeekRange(week);
            } else if (period === 'this-month') {
                const now = new Date();
                const start = new Date(now.getFullYear(), now.getMonth(), 1);
                const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                range = { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] };
            } else if (period === 'custom') {
                if (startDate && endDate) {
                    range = { start: startDate, end: endDate };
                }
            }
            if (range) {
                filtered = filtered.filter(h => h.date >= range.start && h.date <= range.end);
            }
        }

        // Filtro por vehículo
        if (vehicleId && vehicleId !== 'all') {
            filtered = filtered.filter(h => h.vehicleId === vehicleId);
        }

        return filtered;
    }

    renderHistorial() {
        const tbody = document.getElementById('maint-history-body');
        if (!tbody) return;

        const period = document.getElementById('maint-filter-period')?.value || 'all';
        const vehicleId = document.getElementById('maint-filter-vehicle')?.value || 'all';
        const startDate = document.getElementById('maint-start-date')?.value || null;
        const endDate = document.getElementById('maint-end-date')?.value || null;

        // Mostrar/ocultar rango personalizado
        const isCustom = period === 'custom';
        const startGroup = document.getElementById('maint-custom-range-start');
        const endGroup = document.getElementById('maint-custom-range-end');
        if (startGroup) startGroup.style.display = isCustom ? 'flex' : 'none';
        if (endGroup) endGroup.style.display = isCustom ? 'flex' : 'none';

        // Aplicar filtros
        let filtered = this.getHistorialFiltrado(period, vehicleId, startDate, endDate);

        // Ordenar
        filtered.sort((a, b) => {
            let va = a[this.historySortField] || '';
            let vb = b[this.historySortField] || '';

            if (this.historySortField === 'date') {
                va = va.toString();
                vb = vb.toString();
            } else if (this.historySortField === 'cost') {
                va = parseNumber(va);
                vb = parseNumber(vb);
            } else if (this.historySortField === 'vehicle') {
                const vehiculos = this.getVehiculos();
                const vA = vehiculos.find(v => v.id === a.vehicleId);
                const vB = vehiculos.find(v => v.id === b.vehicleId);
                va = vA ? vA.name : 'Desconocido';
                vb = vB ? vB.name : 'Desconocido';
            } else {
                va = va.toString().toLowerCase();
                vb = vb.toString().toLowerCase();
            }

            if (va < vb) return this.historySortOrder === 'asc' ? -1 : 1;
            if (va > vb) return this.historySortOrder === 'asc' ? 1 : -1;
            return 0;
        });

        this.historyFilteredData = filtered;
        this.historyCurrentPage = 1;
        this._renderHistorialPaginado();
    }

    _renderHistorialPaginado() {
        const tbody = document.getElementById('maint-history-body');
        if (!tbody) return;

        const total = this.historyFilteredData.length;
        const countEl = document.getElementById('maint-history-count');
        if (countEl) countEl.textContent = `${total} registros`;

        if (total === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:30px; color: var(--text-muted);">No hay reparaciones que coincidan con los filtros seleccionados.</td></tr>';
            return;
        }

        const totalPages = Math.ceil(total / this.HISTORY_ROWS_PER_PAGE);
        if (this.historyCurrentPage > totalPages) this.historyCurrentPage = totalPages;
        if (this.historyCurrentPage < 1) this.historyCurrentPage = 1;

        const start = (this.historyCurrentPage - 1) * this.HISTORY_ROWS_PER_PAGE;
        const end = Math.min(start + this.HISTORY_ROWS_PER_PAGE, total);
        const pageData = this.historyFilteredData.slice(start, end);

        const vehiculos = this.getVehiculos();

        let html = '';
        pageData.forEach(h => {
            const vehicle = vehiculos.find(v => v.id === h.vehicleId);
            const vName = vehicle ? `${vehicle.name} [${vehicle.placa}]` : 'Desconocido';
            const badgeColor = h.type === 'Correctivo' ? 'danger' : 'green';
            html += `
                <tr>
                    <td>${formatDate(h.date)}</td>
                    <td><strong>${sanitizar(vName)}</strong></td>
                    <td><span class="badge badge-${badgeColor}">${sanitizar(h.type.toUpperCase())}</span></td>
                    <td>${sanitizar(h.desc)}</td>
                    <td style="font-weight:bold; color:var(--danger);">${formatMoney(h.cost)}</td>
                    <td class="no-print">
                        <button class="btn btn-sm btn-danger" onclick="eliminarMantenimiento('${h.id}')" title="Eliminar">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        });

        tbody.innerHTML = html;

        // Actualizar info de página
        this._updateHistoryPageInfo(totalPages);
    }

    _updateHistoryPageInfo(totalPages) {
        const el = document.getElementById('history-page-info');
        if (el) {
            el.textContent = `Página ${this.historyCurrentPage} de ${totalPages || 1}`;
        }
    }

    historyPrevPage() {
        if (this.historyCurrentPage > 1) {
            this.historyCurrentPage--;
            this._renderHistorialPaginado();
        }
    }

    historyNextPage() {
        const total = this.historyFilteredData.length;
        const totalPages = Math.ceil(total / this.HISTORY_ROWS_PER_PAGE);
        if (this.historyCurrentPage < totalPages) {
            this.historyCurrentPage++;
            this._renderHistorialPaginado();
        }
    }

    sortHistory(field) {
        if (this.historySortField === field) {
            this.historySortOrder = this.historySortOrder === 'asc' ? 'desc' : 'asc';
        } else {
            this.historySortField = field;
            this.historySortOrder = 'asc';
        }
        this.renderHistorial();
    }

    // ---------- EXPORTAR PDF DE MANTENIMIENTO ----------

    exportarPDFMantenimiento() {
        const filtered = this.historyFilteredData;
        if (!filtered || filtered.length === 0) {
            mostrarNotificacion('⚠️ No hay datos para exportar', 'warning');
            return;
        }

        const vehiculos = this.getVehiculos();
        const headers = ['Fecha', 'Vehículo', 'Tipo', 'Descripción', 'Costo'];
        const rows = filtered.map(h => {
            const vehicle = vehiculos.find(v => v.id === h.vehicleId);
            const vName = vehicle ? `${vehicle.name} [${vehicle.placa}]` : 'Desconocido';
            return [
                formatDate(h.date),
                vName,
                h.type.toUpperCase(),
                h.desc,
                formatMoney(h.cost)
            ];
        });

        const totalCost = filtered.reduce((sum, h) => sum + h.cost, 0);
        const totales = [
            { label: 'Total Reparaciones', value: filtered.length.toString(), bold: true },
            { label: 'Costo Total', value: formatMoney(totalCost), bold: true }
        ];

        const config = getConfig();
        generarPDF({
            titulo: 'HISTORIAL DE MANTENIMIENTO',
            subtitulo: `Reporte generado el ${new Date().toLocaleDateString('es-ES')}`,
            headers: headers,
            rows: rows,
            totales: totales,
            firmas: ['Administración', 'Mecánico'],
            nombreArchivo: `Mantenimiento_${getCurrentDate()}.pdf`,
            empresa: config.empresa
        });
    }

    // ---------- MODAL DE DETALLE DE VEHÍCULO ----------

    verDetalleVehiculo(vehicleId) {
        const modal = document.getElementById('modal-vehiculo');
        const body = document.getElementById('modal-vehiculo-body');
        const titulo = document.getElementById('modal-vehiculo-titulo');

        if (!modal || !body) return;

        const vehicle = this.getVehiculos().find(v => v.id === vehicleId);
        if (!vehicle) {
            body.innerHTML = '<p class="text-muted text-center">Vehículo no encontrado</p>';
            modal.classList.add('show');
            return;
        }

        this.vehicleIdEnModal = vehicleId;
        modal.dataset.vehicleId = vehicleId;

        const metrics = this.calcularMetricas(vehicleId);
        const thresholds = getConfig().mantenimiento || { aceiteKm: 5000, frenosKm: 15000, neumaticosKm: 30000 };
        const sAceite = this.getStatusClass(metrics.currentAceite, thresholds.aceiteKm);
        const sFrenos = this.getStatusClass(metrics.currentFrenos, thresholds.frenosKm);
        const sNeum = this.getStatusClass(metrics.currentNeumaticos, thresholds.neumaticosKm);

        const historial = this.getMantenimientos()
            .filter(h => h.vehicleId === vehicleId)
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 10);

        const nombreVehiculo = `${vehicle.name} [${vehicle.placa}]`;

        let html = `
            <div class="detalle-grid">
                <div class="detalle-card">
                    <h4><i class="fa-solid fa-gauge-high"></i> Odómetro Estimado</h4>
                    <div class="valor">${metrics.totalKm.toLocaleString()} KM</div>
                </div>
                <div class="detalle-card">
                    <h4><i class="fa-solid fa-oil-can"></i> Aceite Motor</h4>
                    <div class="valor ${sAceite}">${metrics.currentAceite.toLocaleString()} / ${thresholds.aceiteKm} KM</div>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${this.getStatusLabel(metrics.currentAceite, thresholds.aceiteKm)}</div>
                </div>
                <div class="detalle-card">
                    <h4><i class="fa-solid fa-circle-dot"></i> Frenos / Aire</h4>
                    <div class="valor ${sFrenos}">${metrics.currentFrenos.toLocaleString()} / ${thresholds.frenosKm} KM</div>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${this.getStatusLabel(metrics.currentFrenos, thresholds.frenosKm)}</div>
                </div>
                <div class="detalle-card">
                    <h4><i class="fa-solid fa-truck-monster"></i> Neumáticos</h4>
                    <div class="valor ${sNeum}">${metrics.currentNeumaticos.toLocaleString()} / ${thresholds.neumaticosKm} KM</div>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${this.getStatusLabel(metrics.currentNeumaticos, thresholds.neumaticosKm)}</div>
                </div>
            </div>

            <div class="historial-mantenimiento">
                <h4><i class="fa-solid fa-clock-rotate-left"></i> Últimas Reparaciones</h4>
        `;

        if (historial.length === 0) {
            html += `<div class="empty">No hay reparaciones registradas para este vehículo.</div>`;
        } else {
            html += `
                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Tipo</th>
                                <th>Descripción</th>
                                <th>Costo</th>
                            </tr>
                        </thead>
                        <tbody>
            `;
            historial.forEach(h => {
                const badgeColor = h.type === 'Correctivo' ? 'red' : 'green';
                html += `
                    <tr>
                        <td>${formatDate(h.date)}</td>
                        <td><span class="badge badge-${badgeColor}">${sanitizar(h.type.toUpperCase())}</span></td>
                        <td>${sanitizar(h.desc)}</td>
                        <td style="font-weight:bold; color:var(--danger);">${formatMoney(h.cost)}</td>
                    </tr>
                `;
            });
            html += `
                        </tbody>
                    </table>
                </div>
            `;
        }

        html += `
            </div>
            <div style="margin-top:15px; padding-top:15px; border-top:1px solid var(--border); display:flex; gap:10px; flex-wrap:wrap;">
                <span style="font-size:0.8rem; color:var(--text-muted);">
                    <i class="fa-solid fa-${vehicle.photo ? 'check-circle' : 'camera'}"></i>
                    ${vehicle.photo ? 'Con foto' : 'Sin foto'}
                </span>
                <span style="font-size:0.8rem; color:var(--text-muted);">
                    <i class="fa-solid fa-wrench"></i>
                    ${this.getMantenimientos().filter(h => h.vehicleId === vehicleId).length} reparaciones
                </span>
            </div>
        `;

        titulo.innerHTML = `<i class="fa-solid fa-truck"></i> ${sanitizar(nombreVehiculo)}`;
        body.innerHTML = html;
        modal.classList.add('show');
    }

    cerrarModalVehiculo() {
        const modal = document.getElementById('modal-vehiculo');
        if (modal) modal.classList.remove('show');
        this.vehicleIdEnModal = null;
    }

    abrirRegistroMantenimiento() {
        const vehicleId = this.vehicleIdEnModal;
        if (vehicleId) {
            this.cerrarModalVehiculo();
            // Cambiar a la pestaña de registro y seleccionar el vehículo
            if (typeof cambiarTab === 'function') {
                cambiarTab('mantenimiento');
            }
            const select = document.getElementById('maint-vehiculo');
            if (select) select.value = vehicleId;
            const panel = document.querySelector('#tab-mantenimiento .panel');
            if (panel) panel.scrollIntoView({ behavior: 'smooth' });
        }
    }

    // ---------- CONFIGURACIÓN DE RUTAS (para editar KM) ----------

    renderRoutesConfig() {
        const container = document.getElementById('routes-config-container');
        if (!container) return;

        const routesKm = this.getRoutesKm();
        const config = getConfig();
        const todasLasRutas = [];
        if (config.rutas) {
            if (config.rutas.procedencias) {
                config.rutas.procedencias.forEach(r => todasLasRutas.push(r.name));
            }
            if (config.rutas.destinos) {
                config.rutas.destinos.forEach(r => todasLasRutas.push(r.name));
            }
        }
        if (todasLasRutas.length === 0) {
            Object.keys(routesKm).forEach(k => todasLasRutas.push(k));
        }

        if (todasLasRutas.length === 0) {
            container.innerHTML = '<p class="text-muted text-center">No hay rutas configuradas. Agrega rutas desde el módulo de Transporte.</p>';
            return;
        }

        let html = '<div class="form-row" style="grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px;">';
        todasLasRutas.sort().forEach(routeName => {
            const km = routesKm[routeName] || 50;
            html += `
                <div style="background:#f8fafc; padding:10px; border-radius:6px; border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px;">
                    <label style="font-size:0.85rem; font-weight:600; flex:1;"><i class="fa-solid fa-location-dot" style="color:var(--accent-blue);"></i> ${sanitizar(routeName)}</label>
                    <input type="number" value="${km}" style="width:90px; padding:5px; text-align:center; border:1px solid var(--border); border-radius:4px;" onchange="updateRutaKm('${routeName}', this.value)">
                    <span style="font-size:0.75rem; font-weight:bold; color:var(--text-muted);">KM</span>
                </div>
            `;
        });
        html += '</div>';

        container.innerHTML = html;
    }

    // ---------- LLENAR SELECTS ----------

    llenarSelects() {
        // Select de vehículos en el formulario de mantenimiento
        const vehicleSelect = document.getElementById('maint-vehiculo');
        if (vehicleSelect) {
            const currentVal = vehicleSelect.value;
            const vehiculos = this.getVehiculos();
            vehicleSelect.innerHTML = '';
            
            const optEmpty = document.createElement('option');
            optEmpty.value = '';
            optEmpty.textContent = '-- Seleccionar --';
            vehicleSelect.appendChild(optEmpty);
            
            if (vehiculos.length === 0) {
                const optMsg = document.createElement('option');
                optMsg.value = '';
                optMsg.textContent = '⚠️ No hay vehículos registrados';
                optMsg.disabled = true;
                vehicleSelect.appendChild(optMsg);
            } else {
                vehiculos.forEach(v => {
                    const opt = document.createElement('option');
                    opt.value = v.id;
                    opt.textContent = `${v.name} [${v.placa}]`;
                    vehicleSelect.appendChild(opt);
                });
            }
            
            if (currentVal && vehiculos.some(v => v.id === currentVal)) {
                vehicleSelect.value = currentVal;
            }
        }

        // Select de tipos de acción
        const typeSelect = document.getElementById('maint-tipo');
        if (typeSelect) {
            const currentVal = typeSelect.value;
            const tipos = this.getActionTypes();
            typeSelect.innerHTML = '';
            tipos.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t;
                opt.textContent = t.toUpperCase();
                typeSelect.appendChild(opt);
            });
            if (currentVal && tipos.includes(currentVal)) {
                typeSelect.value = currentVal;
            }
        }

        // Select de vehículos en el filtro de historial
        const filterVehicle = document.getElementById('maint-filter-vehicle');
        if (filterVehicle) {
            const currentVal = filterVehicle.value;
            const vehiculos = this.getVehiculos();
            filterVehicle.innerHTML = '<option value="all">Todos los Vehículos</option>';
            vehiculos.forEach(v => {
                const opt = document.createElement('option');
                opt.value = v.id;
                opt.textContent = `${v.name} [${v.placa}]`;
                filterVehicle.appendChild(opt);
            });
            if (currentVal) filterVehicle.value = currentVal;
        }
    }

    // ---------- GESTIÓN DE TIPOS DE ACCIÓN ----------

    manageActionTypes() {
        const actionList = this.getActionTypes().join(', ');
        const newAction = prompt(`📋 TIPOS DE REPARACIÓN ACTUALES:\n${actionList}\n\n✏️ Escribe el NOMBRE del nuevo tipo de reparación que deseas agregar (o deja en blanco para cancelar):`);

        if (newAction && newAction.trim()) {
            const cleanAction = newAction.trim();
            const config = getConfig();
            if (!config.actionTypes) config.actionTypes = [...DEFAULT_ACTIONS];

            if (config.actionTypes.map(a => a.toUpperCase()).includes(cleanAction.toUpperCase())) {
                mostrarNotificacion(`⚠️ El tipo de acción "${cleanAction}" ya existe.`, 'warning');
                return;
            }

            config.actionTypes.push(cleanAction);
            guardarConfig(config);
            this.llenarSelects();
            mostrarNotificacion(`✅ Tipo de reparación "${cleanAction}" agregado.`, 'success');
        }
    }

    // ---------- RENDERIZADO COMPLETO ----------

    renderAll() {
        this.llenarSelects();
        this.renderDashboard();
        this.renderHistorial();
        if (document.getElementById('routes-config-container')) {
            this.renderRoutesConfig();
        }
    }
}

// ============================================================
// 3. INSTANCIA ÚNICA Y FUNCIONES GLOBALES (Wrappers)
// ============================================================

let mantenimientoInstance = null;

function getMantenimientoModule() {
    if (!mantenimientoInstance) {
        mantenimientoInstance = new MantenimientoModule();
    }
    return mantenimientoInstance;
}

// Funciones para exportar globalmente
function renderDashboardMantenimiento() {
    const mod = getMantenimientoModule();
    mod.renderDashboard();
}

function renderHistorialMantenimiento() {
    const mod = getMantenimientoModule();
    mod.renderHistorial();
}

function aplicarFiltrosMantenimiento() {
    const mod = getMantenimientoModule();
    mod.renderHistorial();
}

function exportarPDFMantenimiento() {
    const mod = getMantenimientoModule();
    mod.exportarPDFMantenimiento();
}

/**
 * ABRE el modal de mantenimiento y llena los selects (CORREGIDO)
 */
function abrirModalMantenimiento() {
    console.log('[Mantenimiento] Abriendo modal...');
    const modal = document.getElementById('modal-mantenimiento');
    if (!modal) {
        console.error('[Mantenimiento] Modal no encontrado');
        mostrarNotificacion('⚠️ Modal de mantenimiento no encontrado', 'danger');
        return;
    }

    // Llenar selects usando el módulo
    const mod = getMantenimientoModule();
    if (mod && typeof mod.llenarSelects === 'function') {
        mod.llenarSelects();
        console.log('[Mantenimiento] Selects llenados correctamente');
    } else {
        // Fallback: llenar manualmente
        console.warn('[Mantenimiento] llenarSelects no disponible, usando fallback');
        llenarSelectVehiculosMantenimiento();
        llenarSelectTiposMantenimiento();
    }

    // Establecer fecha actual
    const fechaInput = document.getElementById('maint-fecha');
    if (fechaInput && !fechaInput.value) {
        fechaInput.value = getCurrentDate();
    }

    // Limpiar campos anteriores
    const descInput = document.getElementById('maint-descripcion');
    if (descInput) descInput.value = '';
    const costInput = document.getElementById('maint-costo');
    if (costInput) costInput.value = '';

    // Mostrar modal
    modal.classList.add('show');
    console.log('[Mantenimiento] Modal abierto');
}

/**
 * CIERRA el modal de mantenimiento
 */
function cerrarModalMantenimiento() {
    const modal = document.getElementById('modal-mantenimiento');
    if (modal) modal.classList.remove('show');
}

/**
 * GUARDA una reparación (CORREGIDO)
 */
function guardarMantenimiento() {
    console.log('[Mantenimiento] Intentando guardar reparación...');
    
    // Obtener referencias de los campos
    const vehicleSelect = document.getElementById('maint-vehiculo');
    const typeSelect = document.getElementById('maint-tipo');
    const fechaInput = document.getElementById('maint-fecha');
    const costInput = document.getElementById('maint-costo');
    const descInput = document.getElementById('maint-descripcion');

    // Validar que todos los campos existan
    if (!vehicleSelect || !typeSelect || !fechaInput || !costInput || !descInput) {
        console.error('[Mantenimiento] Campos del formulario no encontrados');
        mostrarNotificacion('⚠️ Error: Campos del formulario no encontrados', 'danger');
        return;
    }

    // Obtener valores
    const vehicleId = vehicleSelect.value;
    const type = typeSelect.value;
    const date = fechaInput.value;
    const cost = costInput.value;
    const desc = descInput.value.trim();

    // Validaciones
    if (!vehicleId) {
        console.warn('[Mantenimiento] Vehículo no seleccionado');
        mostrarNotificacion('⚠️ Seleccione un vehículo', 'warning');
        vehicleSelect.focus();
        return;
    }

    if (!type) {
        console.warn('[Mantenimiento] Tipo no seleccionado');
        mostrarNotificacion('⚠️ Seleccione un tipo de acción', 'warning');
        typeSelect.focus();
        return;
    }

    if (!date) {
        console.warn('[Mantenimiento] Fecha no seleccionada');
        mostrarNotificacion('⚠️ Seleccione una fecha', 'warning');
        fechaInput.focus();
        return;
    }

    if (!desc) {
        console.warn('[Mantenimiento] Descripción vacía');
        mostrarNotificacion('⚠️ Ingrese una descripción', 'warning');
        descInput.focus();
        return;
    }

    const costNum = parseNumber(cost);
    if (!cost || costNum <= 0) {
        console.warn('[Mantenimiento] Costo inválido:', cost);
        mostrarNotificacion('⚠️ Ingrese un costo válido (mayor a 0)', 'warning');
        costInput.focus();
        return;
    }

    // Verificar que el vehículo existe
    const vehiculos = getVehiculos();
    const vehicleExists = vehiculos.some(v => v.id === vehicleId);
    if (!vehicleExists) {
        console.warn('[Mantenimiento] Vehículo no encontrado:', vehicleId);
        mostrarNotificacion('⚠️ El vehículo seleccionado no existe', 'danger');
        return;
    }

    // Crear el mantenimiento
    console.log('[Mantenimiento] Datos válidos, guardando...', {
        vehicleId,
        type,
        date,
        desc,
        cost: costNum
    });

    // Usar el módulo de mantenimiento
    const mod = getMantenimientoModule();
    if (!mod) {
        console.error('[Mantenimiento] Módulo no disponible');
        mostrarNotificacion('⚠️ Error: Módulo de mantenimiento no disponible', 'danger');
        return;
    }

    try {
        mod.addMantenimiento({ 
            vehicleId, 
            type, 
            date, 
            desc, 
            cost: costNum 
        });

        // Limpiar campos
        descInput.value = '';
        costInput.value = '';
        
        // Cerrar modal
        cerrarModalMantenimiento();
        
        // Actualizar dashboards
        if (typeof renderDashboardMantenimiento === 'function') {
            renderDashboardMantenimiento();
        }
        if (typeof renderHistorialMantenimiento === 'function') {
            renderHistorialMantenimiento();
        }
        if (typeof renderDashboard === 'function') {
            renderDashboard();
        }
        
        console.log('[Mantenimiento] Reparación guardada exitosamente');
    } catch (e) {
        console.error('[Mantenimiento] Error al guardar:', e);
        mostrarNotificacion('⚠️ Error al guardar: ' + e.message, 'danger');
    }
}

/**
 * ELIMINA una reparación
 */
function eliminarMantenimiento(id) {
    const mod = getMantenimientoModule();
    mod.deleteMantenimiento(id);
}

/**
 * LLENA el select de vehículos en el modal de mantenimiento (NUEVA FUNCIÓN)
 */
function llenarSelectVehiculosMantenimiento() {
    const select = document.getElementById('maint-vehiculo');
    if (!select) {
        console.warn('[Mantenimiento] Select maint-vehiculo no encontrado');
        return;
    }
    
    const vehiculos = getVehiculos();
    const currentVal = select.value;
    
    // Limpiar y llenar
    select.innerHTML = '';
    const optEmpty = document.createElement('option');
    optEmpty.value = '';
    optEmpty.textContent = '-- Seleccionar --';
    select.appendChild(optEmpty);
    
    if (vehiculos.length === 0) {
        const optMsg = document.createElement('option');
        optMsg.value = '';
        optMsg.textContent = '⚠️ No hay vehículos registrados';
        optMsg.disabled = true;
        select.appendChild(optMsg);
    } else {
        vehiculos.forEach(v => {
            const opt = document.createElement('option');
            opt.value = v.id;
            opt.textContent = `${v.name} [${v.placa}]`;
            select.appendChild(opt);
        });
    }
    
    // Restaurar valor si existe
    if (currentVal && vehiculos.some(v => v.id === currentVal)) {
        select.value = currentVal;
    }
    
    console.log('[Mantenimiento] Select de vehículos llenado:', vehiculos.length, 'vehículos');
}

/**
 * LLENA el select de tipos de acción en el modal de mantenimiento (NUEVA FUNCIÓN)
 */
function llenarSelectTiposMantenimiento() {
    const select = document.getElementById('maint-tipo');
    if (!select) {
        console.warn('[Mantenimiento] Select maint-tipo no encontrado');
        return;
    }
    
    const config = getConfig();
    const actionTypes = config.actionTypes || ['Aceite', 'Frenos', 'Neumáticos', 'Correctivo'];
    const currentVal = select.value;
    
    select.innerHTML = '';
    actionTypes.forEach(tipo => {
        const opt = document.createElement('option');
        opt.value = tipo;
        opt.textContent = tipo.toUpperCase();
        select.appendChild(opt);
    });
    
    if (currentVal && actionTypes.includes(currentVal)) {
        select.value = currentVal;
    }
    
    console.log('[Mantenimiento] Select de tipos llenado:', actionTypes.length, 'tipos');
}

function verDetalleVehiculo(vehicleId) {
    const mod = getMantenimientoModule();
    mod.verDetalleVehiculo(vehicleId);
}

function cerrarModalVehiculo() {
    const mod = getMantenimientoModule();
    mod.cerrarModalVehiculo();
}

function abrirRegistroMantenimiento() {
    const mod = getMantenimientoModule();
    mod.abrirRegistroMantenimiento();
}

function uploadVehiclePhoto(vehicleId, input) {
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const maxWidth = 400;
            const scale = Math.min(1, maxWidth / img.width);
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.7);

            const vehiculos = getVehiculos();
            const vehicle = vehiculos.find(v => v.id === vehicleId);
            if (vehicle) {
                vehicle.photo = dataUrl;
                guardarVehiculos(vehiculos);
                mostrarNotificacion('✅ Foto actualizada', 'success');
                renderDashboardMantenimiento();
            }
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function manageActionTypes() {
    const mod = getMantenimientoModule();
    mod.manageActionTypes();
}

function updateRutaKm(name, value) {
    const config = getConfig();
    if (!config.routesKm) config.routesKm = {};
    config.routesKm[name] = parseNumber(value);
    guardarConfig(config);
    const mod = getMantenimientoModule();
    mod.renderRoutesConfig();
    mostrarNotificacion('✅ KM actualizado', 'success');
}

// Funciones de paginación
function historyPrevPage() {
    const mod = getMantenimientoModule();
    mod.historyPrevPage();
}

function historyNextPage() {
    const mod = getMantenimientoModule();
    mod.historyNextPage();
}

function sortHistory(field) {
    const mod = getMantenimientoModule();
    mod.sortHistory(field);
}

// ============================================================
// 4. INICIALIZACIÓN AUTOMÁTICA
// ============================================================

function inicializarMantenimiento() {
    console.log('[Mantenimiento] Inicializando módulo...');
    const mod = getMantenimientoModule();
    mod.renderAll();

    // Configurar eventos de filtros
    const filterPeriod = document.getElementById('maint-filter-period');
    if (filterPeriod) {
        filterPeriod.addEventListener('change', function() {
            const isCustom = this.value === 'custom';
            document.getElementById('maint-custom-range-start').style.display = isCustom ? 'flex' : 'none';
            document.getElementById('maint-custom-range-end').style.display = isCustom ? 'flex' : 'none';
            mod.renderHistorial();
        });
    }

    const filterVehicle = document.getElementById('maint-filter-vehicle');
    if (filterVehicle) {
        filterVehicle.addEventListener('change', () => mod.renderHistorial());
    }

    const startDate = document.getElementById('maint-start-date');
    const endDate = document.getElementById('maint-end-date');
    if (startDate) startDate.addEventListener('change', () => mod.renderHistorial());
    if (endDate) endDate.addEventListener('change', () => mod.renderHistorial());

    // Cerrar modal de detalle con ESC
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            cerrarModalVehiculo();
        }
    });

    // Cerrar modal al hacer clic fuera
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal-bg') && e.target.id === 'modal-vehiculo') {
            cerrarModalVehiculo();
        }
    });

    console.log('[Mantenimiento] Inicialización completada.');
}

// ============================================================
// 5. EXPORTAR FUNCIONES AL ÁMBITO GLOBAL
// ============================================================

window.MantenimientoModule = MantenimientoModule;
window.getMantenimientoModule = getMantenimientoModule;
window.renderDashboardMantenimiento = renderDashboardMantenimiento;
window.renderHistorialMantenimiento = renderHistorialMantenimiento;
window.aplicarFiltrosMantenimiento = aplicarFiltrosMantenimiento;
window.exportarPDFMantenimiento = exportarPDFMantenimiento;
window.guardarMantenimiento = guardarMantenimiento;
window.eliminarMantenimiento = eliminarMantenimiento;
window.abrirModalMantenimiento = abrirModalMantenimiento;
window.cerrarModalMantenimiento = cerrarModalMantenimiento;
window.llenarSelectVehiculosMantenimiento = llenarSelectVehiculosMantenimiento;
window.llenarSelectTiposMantenimiento = llenarSelectTiposMantenimiento;
window.verDetalleVehiculo = verDetalleVehiculo;
window.cerrarModalVehiculo = cerrarModalVehiculo;
window.abrirRegistroMantenimiento = abrirRegistroMantenimiento;
window.uploadVehiclePhoto = uploadVehiclePhoto;
window.manageActionTypes = manageActionTypes;
window.updateRutaKm = updateRutaKm;
window.historyPrevPage = historyPrevPage;
window.historyNextPage = historyNextPage;
window.sortHistory = sortHistory;
window.inicializarMantenimiento = inicializarMantenimiento;

// ============================================================
// 6. INICIALIZACIÓN AL CARGAR (desde system.js)
// ============================================================

document.addEventListener('DOMContentLoaded', function() {
    // Esperar a que system.js y core.js estén listos
    setTimeout(inicializarMantenimiento, 500);
});

console.log('[Mantenimiento.js] Cargado y listo.');