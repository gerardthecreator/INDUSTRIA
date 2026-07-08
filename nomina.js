/**
 * ============================================================
 * NOMINA.JS – MÓDULO DE GESTIÓN DE NÓMINA SEMANAL
 * ============================================================
 * ... (comentarios)
 * ============================================================
 */

'use strict';

// ============================================================
// 1. CLASE NOMINA_MODULE
// ============================================================

class NominaModule {
    constructor() {
        this.currentFiltered = [];
        this.currentPeriod = 'current-week';
        this.initialized = false;
    }

    // ---------- OBTENER EMPLEADOS Y DATOS ----------
    getEmpleados() {
        return getEmpleados() || [];
    }

    getConfig() {
        return getConfig() || {};
    }

    getNominas() {
        return getNominas() || [];
    }

    // ---------- UTILIDADES DE PERÍODO ----------
    getPeriodRange(period) {
        if (period === 'all') return null;
        if (period === 'current-week') return getWeekRange(getCurrentWeek());
        if (period === 'last-week') {
            const week = getCurrentWeek();
            const [year, w] = week.split('-W').map(Number);
            const lastWeek = `${year}-W${String(w - 1).padStart(2, '0')}`;
            return getWeekRange(lastWeek);
        }
        if (period === 'current-month') {
            const now = new Date();
            const start = new Date(now.getFullYear(), now.getMonth(), 1);
            const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            return { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] };
        }
        if (period === 'last-month') {
            const now = new Date();
            const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const end = new Date(now.getFullYear(), now.getMonth(), 0);
            return { start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] };
        }
        if (period === 'custom') {
            const s = document.getElementById('nomina-start-date')?.value;
            const e = document.getElementById('nomina-end-date')?.value;
            if (s && e) return { start: s, end: e };
            return null;
        }
        return null;
    }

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
            const s = document.getElementById('nomina-start-date')?.value;
            const e = document.getElementById('nomina-end-date')?.value;
            if (s && e) return `Del ${formatDate(s)} al ${formatDate(e)}`;
            return 'Rango Personalizado';
        }
        return '';
    }

    // ---------- APLICAR FILTROS ----------
    aplicarFiltros() {
        this.actualizarSelectDepartamentos();

        const period = document.getElementById('nomina-filter-period')?.value || 'current-week';
        const dept = document.getElementById('nomina-filter-dept')?.value || 'all';
        const tipo = document.getElementById('nomina-filter-tipo')?.value || 'all';
        const search = document.getElementById('nomina-buscar')?.value?.toLowerCase() || '';

        this.currentPeriod = period;

        const isCustom = period === 'custom';
        const startGroup = document.getElementById('nomina-custom-range-start');
        const endGroup = document.getElementById('nomina-custom-range-end');
        if (startGroup) startGroup.style.display = isCustom ? 'flex' : 'none';
        if (endGroup) endGroup.style.display = isCustom ? 'flex' : 'none';

        let empleados = this.getEmpleados().filter(e => e.estado === 'activo' && e.incluir !== false);

        if (dept !== 'all') {
            empleados = empleados.filter(e => e.departamento === dept);
        }

        if (tipo !== 'all') {
            empleados = empleados.filter(e => e.tipoPago === tipo);
        }

        if (search) {
            empleados = empleados.filter(e => {
                const nombre = (e.nombres || '') + ' ' + (e.apellidos || '');
                return nombre.toLowerCase().includes(search);
            });
        }

        empleados.sort((a, b) => {
            const na = (a.nombres || '') + ' ' + (a.apellidos || '');
            const nb = (b.nombres || '') + ' ' + (b.apellidos || '');
            return na.localeCompare(nb);
        });

        this.currentFiltered = empleados;
        this.renderNomina(empleados);
        this.actualizarContador(empleados.length);
    }

    // ---------- ACTUALIZAR SELECT DE DEPARTAMENTOS ----------
    actualizarSelectDepartamentos() {
        if (typeof actualizarSelectsDepartamentoGlobal === 'function') {
            actualizarSelectsDepartamentoGlobal();
            return;
        }

        const select = document.getElementById('nomina-filter-dept');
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

        const currentVal = select.value;
        select.innerHTML = '';

        const optAll = document.createElement('option');
        optAll.value = 'all';
        optAll.textContent = 'Todos';
        select.appendChild(optAll);

        deptos.forEach(depto => {
            const opt = document.createElement('option');
            opt.value = depto;
            opt.textContent = labels[depto] || depto;
            select.appendChild(opt);
        });

        if (currentVal && (currentVal === 'all' || deptos.includes(currentVal))) {
            select.value = currentVal;
        } else {
            select.value = 'all';
        }
    }

    actualizarContador(count) {
        const el = document.getElementById('nomina-result-count');
        if (el) el.textContent = `${count} empleado(s)`;
    }

    // ---------- RENDERIZADO DE NÓMINA ----------
    renderNomina(empleados) {
        const thead = document.getElementById('nomina-thead');
        const tbody = document.getElementById('nomina-body');
        const tfoot = document.getElementById('nomina-tfoot');

        if (!thead || !tbody || !tfoot) return;

        if (!empleados || empleados.length === 0) {
            thead.innerHTML = '';
            tbody.innerHTML = `<tr><td colspan="13" class="text-center text-muted">No hay empleados con los filtros seleccionados</td></tr>`;
            tfoot.innerHTML = '';
            this.actualizarTotalesGenerales([]);
            return;
        }

        const tiposPresentes = [...new Set(empleados.map(e => e.tipoPago || 'kilo'))];
        const soloKilo = tiposPresentes.length === 1 && tiposPresentes[0] === 'kilo';
        const soloDias = tiposPresentes.length === 1 && tiposPresentes[0] === 'dias';

        // Construir encabezado
        let headerHtml = `<tr>
            <th style="min-width:30px;"><input type="checkbox" id="toggle-all" checked onchange="toggleAllIncluir(this.checked)"></th>
            <th style="min-width:180px;">Empleado / Régimen</th>
        `;

        if (soloKilo) {
            headerHtml += `<th>Kilos</th><th>Precio Kg</th>`;
        } else if (soloDias) {
            headerHtml += `
                <th>Días (L-V)</th>
                <th>Días (S-D)</th>
                <th>Ausencias</th>
                <th>H. Extras</th>
                <th>Comisiones</th>
                <th>Sueldo Diario</th>
                <th>Desc. Ausencia</th>
            `;
        } else {
            headerHtml += `
                <th class="col-kilos">Kilos</th>
                <th class="col-precio-kg">Precio Kg</th>
                <th class="col-dias-lv">Días (L-V)</th>
                <th class="col-dias-sd">Días (S-D)</th>
                <th class="col-ausencias">Ausencias</th>
                <th class="col-horas-extras">H. Extras</th>
                <th class="col-comisiones">Comisiones</th>
                <th class="col-sueldo-diario">Sueldo Diario</th>
                <th class="col-desc-ausencia">Desc. Ausencia</th>
            `;
        }

        headerHtml += `
            <th>Bonos</th>
            <th>Descuento Manual</th>
            <th>Motivo</th>
            <th>Total</th>
        </tr>`;
        thead.innerHTML = headerHtml;

        // Construir filas
        let html = '';

        empleados.forEach(emp => {
            // Asegurar campos
            if (emp.kilos === undefined) emp.kilos = 0;
            if (emp.precioKg === undefined) emp.precioKg = emp.precioKgIndividual || this.getPrecioKgPorDefecto(emp.departamento) || 0;
            if (emp.diasLV === undefined) emp.diasLV = 0;
            if (emp.diasSD === undefined) emp.diasSD = 0;
            if (emp.ausencias === undefined) emp.ausencias = 0;
            if (emp.horasExtras === undefined) emp.horasExtras = 0;
            if (emp.comisiones === undefined) emp.comisiones = 0;
            if (emp.bonos === undefined) emp.bonos = 0;
            if (emp.descuento === undefined) emp.descuento = 0;
            if (emp.motivo === undefined) emp.motivo = '';
            if (emp.incluir === undefined) emp.incluir = true;
            if (!emp.tipoPago) emp.tipoPago = 'kilo';
            if (emp.sueldoBaseDiario === undefined) emp.sueldoBaseDiario = null;
            if (emp.descuentoPorAusencia === undefined) emp.descuentoPorAusencia = null;

            const tipo = emp.tipoPago;

            // Obtener sueldo base diario (personalizado o del departamento)
            const sueldoDiario = (emp.sueldoBaseDiario !== null && emp.sueldoBaseDiario > 0) 
                ? emp.sueldoBaseDiario 
                : this.getSueldoBaseDiario(emp.departamento);

            // Obtener descuento por ausencia (personalizado o global)
            const descuentoAusencia = (emp.descuentoPorAusencia !== null && emp.descuentoPorAusencia > 0)
                ? emp.descuentoPorAusencia
                : this.getDescuentoAusencia();

            // Calcular descuento por ausencias SOLO si hay ausencias > 0
            const ausencias = emp.ausencias || 0;
            const descuentoPorAusencias = ausencias > 0 ? ausencias * descuentoAusencia : 0;
            // Para mostrar en la columna "DESC. AUSENCIA": el valor por día o el total? Mostramos el total calculado (ausencias * valor)
            const descuentoMostrar = ausencias > 0 ? descuentoPorAusencias : 0;

            // Descuento manual (lo que el usuario ingresa en la columna "Descuento Manual")
            const descuentoManual = emp.descuento || 0;

            // Descuento total = manual + ausencias (si las hay)
            const descuentoTotal = descuentoManual + descuentoPorAusencias;

            let bruto = 0;
            if (tipo === 'kilo') {
                bruto = (emp.kilos || 0) * (emp.precioKg || 0);
            } else {
                const diasEfectivos = (emp.diasLV || 0) + (emp.diasSD || 0);
                const pagoDias = diasEfectivos * sueldoDiario;
                const pagoFinSemana = (emp.diasSD || 0) * 2;
                const pagoHorasExtras = (emp.horasExtras || 0) * (sueldoDiario / 8 * 1.5);
                bruto = pagoDias + pagoFinSemana + pagoHorasExtras + (emp.comisiones || 0);
            }

            const total = Math.max(0, bruto + (emp.bonos || 0) - descuentoTotal);

            const nombreCompleto = (emp.nombres || '') + ' ' + (emp.apellidos || '');
            const deptoLabel = emp.departamento ? emp.departamento.toUpperCase() : '';

            html += `<tr data-id="${emp.id}" data-tipo="${tipo}">`;
            html += `<td style="text-align:center;"><input type="checkbox" class="checkbox-incluir" ${emp.incluir ? 'checked' : ''} onchange="toggleIncluir('${emp.id}', this.checked)"></td>`;
            html += `
                <td>
                    <div style="font-weight:bold;">${sanitizar(nombreCompleto)}</div>
                    <div style="font-size:0.75rem; color:#64748b;">${sanitizar(emp.cargo || '')} | ${sanitizar(deptoLabel)}</div>
                    <select onchange="cambiarTipoPagoNomina('${emp.id}', this.value)" style="margin-top:4px; font-size:0.75rem; padding:2px; width:100%;">
                        <option value="kilo" ${tipo==='kilo'?'selected':''}>Por Kilo</option>
                        <option value="dias" ${tipo==='dias'?'selected':''}>Por Días</option>
                    </select>
                </td>
            `;

            if (soloKilo) {
                html += `
                    <td><input type="number" step="0.1" value="${emp.kilos}" onchange="actualizarCampoNomina('${emp.id}','kilos',this.value)" class="form-control-sm" style="width:70px; text-align:center;"></td>
                    <td><input type="number" step="0.01" value="${emp.precioKg}" onchange="actualizarCampoNomina('${emp.id}','precioKg',this.value)" class="form-control-sm" style="width:70px; text-align:center;"></td>
                `;
            } else if (soloDias) {
                html += `
                    <td><input type="number" value="${emp.diasLV}" onchange="actualizarCampoNomina('${emp.id}','diasLV',this.value)" class="form-control-sm" style="width:50px; text-align:center;"></td>
                    <td><input type="number" value="${emp.diasSD}" onchange="actualizarCampoNomina('${emp.id}','diasSD',this.value)" class="form-control-sm" style="width:50px; text-align:center;"></td>
                    <td><input type="number" value="${ausencias}" onchange="actualizarCampoNomina('${emp.id}','ausencias',this.value)" class="form-control-sm" style="width:50px; text-align:center; color:var(--danger);" title="Días de ausencia (se descuentan automáticamente)"></td>
                    <td><input type="number" value="${emp.horasExtras}" onchange="actualizarCampoNomina('${emp.id}','horasExtras',this.value)" class="form-control-sm" style="width:50px; text-align:center;"></td>
                    <td><input type="number" step="0.01" value="${emp.comisiones}" onchange="actualizarCampoNomina('${emp.id}','comisiones',this.value)" class="form-control-sm" style="width:70px; text-align:center;"></td>
                    <td><input type="number" step="0.5" value="${sueldoDiario}" onchange="actualizarCampoNomina('${emp.id}','sueldoBaseDiario',this.value)" class="form-control-sm" style="width:60px; text-align:center;" title="Sueldo diario personalizado (0 = usar el del departamento)"></td>
                    <td><input type="number" step="0.5" value="${descuentoMostrar}" ${ausencias > 0 ? '' : 'readonly'} onchange="actualizarCampoNomina('${emp.id}','descuentoPorAusencia',this.value)" class="form-control-sm" style="width:60px; text-align:center;" title="Descuento por ausencia personalizado (0 = usar el global)"></td>
                `;
            } else {
                if (tipo === 'kilo') {
                    html += `
                        <td><input type="number" step="0.1" value="${emp.kilos}" onchange="actualizarCampoNomina('${emp.id}','kilos',this.value)" class="form-control-sm" style="width:70px; text-align:center;"></td>
                        <td><input type="number" step="0.01" value="${emp.precioKg}" onchange="actualizarCampoNomina('${emp.id}','precioKg',this.value)" class="form-control-sm" style="width:70px; text-align:center;"></td>
                        <td style="background:#f8fafc; text-align:center; color:#cbd5e1;">-</td>
                        <td style="background:#f8fafc; text-align:center; color:#cbd5e1;">-</td>
                        <td style="background:#f8fafc; text-align:center; color:#cbd5e1;">-</td>
                        <td style="background:#f8fafc; text-align:center; color:#cbd5e1;">-</td>
                        <td style="background:#f8fafc; text-align:center; color:#cbd5e1;">-</td>
                        <td style="background:#f8fafc; text-align:center; color:#cbd5e1;">-</td>
                    `;
                } else {
                    html += `
                        <td style="background:#f8fafc; text-align:center; color:#cbd5e1;">-</td>
                        <td style="background:#f8fafc; text-align:center; color:#cbd5e1;">-</td>
                        <td><input type="number" value="${emp.diasLV}" onchange="actualizarCampoNomina('${emp.id}','diasLV',this.value)" class="form-control-sm" style="width:50px; text-align:center;"></td>
                        <td><input type="number" value="${emp.diasSD}" onchange="actualizarCampoNomina('${emp.id}','diasSD',this.value)" class="form-control-sm" style="width:50px; text-align:center;"></td>
                        <td><input type="number" value="${ausencias}" onchange="actualizarCampoNomina('${emp.id}','ausencias',this.value)" class="form-control-sm" style="width:50px; text-align:center; color:var(--danger);" title="Días de ausencia (se descuentan automáticamente)"></td>
                        <td><input type="number" value="${emp.horasExtras}" onchange="actualizarCampoNomina('${emp.id}','horasExtras',this.value)" class="form-control-sm" style="width:50px; text-align:center;"></td>
                        <td><input type="number" step="0.01" value="${emp.comisiones}" onchange="actualizarCampoNomina('${emp.id}','comisiones',this.value)" class="form-control-sm" style="width:70px; text-align:center;"></td>
                        <td><input type="number" step="0.5" value="${sueldoDiario}" onchange="actualizarCampoNomina('${emp.id}','sueldoBaseDiario',this.value)" class="form-control-sm" style="width:60px; text-align:center;" title="Sueldo diario personalizado"></td>
                        <td><input type="number" step="0.5" value="${descuentoMostrar}" ${ausencias > 0 ? '' : 'readonly'} onchange="actualizarCampoNomina('${emp.id}','descuentoPorAusencia',this.value)" class="form-control-sm" style="width:60px; text-align:center;" title="Descuento por ausencia personalizado (0 = usar el global)"></td>
                    `;
                }
            }

            // Mostrar descuento manual (lo que el usuario escribe)
            html += `
                <td><input type="number" step="0.5" value="${emp.bonos}" onchange="actualizarCampoNomina('${emp.id}','bonos',this.value)" class="form-control-sm" style="width:60px; text-align:center;"></td>
                <td><input type="number" step="0.01" value="${descuentoManual}" onchange="actualizarCampoNomina('${emp.id}','descuento',this.value)" class="form-control-sm" style="width:65px; text-align:center;" title="Descuento manual (ej: préstamos, uniformes, etc.)"></td>
                <td><input type="text" value="${sanitizar(emp.motivo || '')}" onchange="actualizarCampoNomina('${emp.id}','motivo',this.value)" class="form-control-sm" style="width:90px;" placeholder="Motivo"></td>
                <td style="font-weight:bold; color:var(--success); text-align:right;" class="nomina-total-cell">${formatMoney(total)}</td>
            `;
            html += '</tr>';
        });

        tbody.innerHTML = html;
        this.actualizarTotalesGenerales(empleados);

        tbody.querySelectorAll('input').forEach(input => {
            input.addEventListener('input', function() {
                const row = this.closest('tr');
                if (row) {
                    recalcularFilaNomina(row);
                }
            });
        });
    }

    // ---------- RECALCULAR FILA Y TOTALES ----------
    recalcularFila(row) {
        const empId = row.dataset.id;
        const emp = getEmpleadoById(empId);
        if (!emp) return;

        // Leer valores actuales de los inputs
        const kilos = parseNumber(row.querySelector('input[onchange*="kilos"]')?.value || 0);
        const precioKg = parseNumber(row.querySelector('input[onchange*="precioKg"]')?.value || 0);
        const diasLV = parseNumber(row.querySelector('input[onchange*="diasLV"]')?.value || 0);
        const diasSD = parseNumber(row.querySelector('input[onchange*="diasSD"]')?.value || 0);
        const ausencias = parseNumber(row.querySelector('input[onchange*="ausencias"]')?.value || 0);
        const horasExtras = parseNumber(row.querySelector('input[onchange*="horasExtras"]')?.value || 0);
        const comisiones = parseNumber(row.querySelector('input[onchange*="comisiones"]')?.value || 0);
        const sueldoDiarioInput = parseNumber(row.querySelector('input[onchange*="sueldoBaseDiario"]')?.value || 0);
        const descAusenciaInput = parseNumber(row.querySelector('input[onchange*="descuentoPorAusencia"]')?.value || 0);
        const bonos = parseNumber(row.querySelector('input[onchange*="bonos"]')?.value || 0);
        const descuentoManual = parseNumber(row.querySelector('input[onchange*="descuento"]')?.value || 0);

        const tipo = emp.tipoPago || 'kilo';

        // Guardar valores personalizados
        emp.sueldoBaseDiario = sueldoDiarioInput > 0 ? sueldoDiarioInput : null;
        // Solo guardar descuentoPorAusencia si el input fue editado (no readonly)
        if (ausencias > 0 && descAusenciaInput > 0) {
            emp.descuentoPorAusencia = descAusenciaInput;
        } else if (ausencias === 0) {
            // Si no hay ausencias, no guardamos el valor (usamos el global)
            emp.descuentoPorAusencia = null;
        }
        emp.ausencias = ausencias;

        // Obtener sueldo diario final
        const sueldoDiario = (emp.sueldoBaseDiario !== null && emp.sueldoBaseDiario > 0) 
            ? emp.sueldoBaseDiario 
            : this.getSueldoBaseDiario(emp.departamento);

        // Obtener descuento por ausencia final
        const descuentoAusencia = (emp.descuentoPorAusencia !== null && emp.descuentoPorAusencia > 0)
            ? emp.descuentoPorAusencia
            : this.getDescuentoAusencia();

        // Calcular descuento por ausencias SOLO si hay ausencias > 0
        const descuentoPorAusencias = ausencias > 0 ? ausencias * descuentoAusencia : 0;

        let bruto = 0;
        if (tipo === 'kilo') {
            bruto = (kilos || 0) * (precioKg || 0);
        } else {
            const diasEfectivos = diasLV + diasSD;
            const pagoDias = diasEfectivos * sueldoDiario;
            const pagoFinSemana = diasSD * 2;
            const pagoHorasExtras = horasExtras * (sueldoDiario / 8 * 1.5);
            bruto = pagoDias + pagoFinSemana + pagoHorasExtras + comisiones;
        }

        // Descuento total = manual + ausencias (si las hay)
        const descuentoTotal = descuentoManual + descuentoPorAusencias;
        
        // IMPORTANTE: Guardar SOLO el descuento manual en el empleado
        emp.descuento = descuentoManual;

        const total = Math.max(0, bruto + bonos - descuentoTotal);

        const totalCell = row.querySelector('.nomina-total-cell');
        if (totalCell) totalCell.textContent = formatMoney(total);

        // Actualizar el campo de descuento por ausencia visualmente
        const descAusenciaInputField = row.querySelector('input[onchange*="descuentoPorAusencia"]');
        if (descAusenciaInputField) {
            const nuevoValor = ausencias > 0 ? descuentoPorAusencias : 0;
            descAusenciaInputField.value = nuevoValor;
            // Si no hay ausencias, hacer readonly
            descAusenciaInputField.readOnly = ausencias === 0;
        }

        this.actualizarTotalesGenerales(this.currentFiltered);
    }

    actualizarTotalesGenerales(empleados) {
        const tfoot = document.getElementById('nomina-tfoot');
        if (!tfoot) return;

        let totalEmpleados = empleados.filter(e => e.incluir !== false).length;
        let totalBruto = 0,
            totalDescuentos = 0,
            totalNeto = 0;

        empleados.forEach(emp => {
            if (emp.incluir === false) return;

            const sueldoDiario = (emp.sueldoBaseDiario !== null && emp.sueldoBaseDiario > 0) 
                ? emp.sueldoBaseDiario 
                : this.getSueldoBaseDiario(emp.departamento);
            const descuentoAusencia = (emp.descuentoPorAusencia !== null && emp.descuentoPorAusencia > 0)
                ? emp.descuentoPorAusencia
                : this.getDescuentoAusencia();
            const ausencias = emp.ausencias || 0;
            const descuentoPorAusencias = ausencias > 0 ? ausencias * descuentoAusencia : 0;

            let bruto = 0;
            if (emp.tipoPago === 'kilo') {
                bruto = (emp.kilos || 0) * (emp.precioKg || 0);
            } else {
                const diasEfectivos = (emp.diasLV || 0) + (emp.diasSD || 0);
                const pagoDias = diasEfectivos * sueldoDiario;
                const pagoFinSemana = (emp.diasSD || 0) * 2;
                const pagoHorasExtras = (emp.horasExtras || 0) * (sueldoDiario / 8 * 1.5);
                bruto = pagoDias + pagoFinSemana + pagoHorasExtras + (emp.comisiones || 0);
            }

            const descuentoManual = emp.descuento || 0;
            const descuentoTotal = descuentoManual + descuentoPorAusencias;
            const total = Math.max(0, bruto + (emp.bonos || 0) - descuentoTotal);
            totalBruto += bruto + (emp.bonos || 0);
            totalDescuentos += descuentoTotal;
            totalNeto += total;
        });

        const resumenEmpleados = document.getElementById('nomina-resumen-empleados');
        const resumenBruto = document.getElementById('nomina-resumen-bruto');
        const resumenDescuentos = document.getElementById('nomina-resumen-descuentos');
        const resumenNetos = document.getElementById('nomina-resumen-netos');

        if (resumenEmpleados) resumenEmpleados.textContent = `${totalEmpleados} empleados`;
        if (resumenBruto) resumenBruto.textContent = `Bruto: ${formatMoney(totalBruto)}`;
        if (resumenDescuentos) resumenDescuentos.textContent = `Descuentos: ${formatMoney(totalDescuentos)}`;
        if (resumenNetos) resumenNetos.textContent = `Neto: ${formatMoney(totalNeto)}`;

        const colspan = document.querySelector('#nomina-thead tr')?.children?.length || 13;
        tfoot.innerHTML = `
            <tr class="totals-row">
                <td colspan="${Math.max(1, colspan - 3)}"><strong>TOTALES</strong></td>
                <td id="nomina-total-bruto" style="font-weight:bold; color:var(--accent-blue);">${formatMoney(totalBruto)}</td>
                <td id="nomina-total-descuentos" style="font-weight:bold; color:var(--danger);">${formatMoney(totalDescuentos)}</td>
                <td id="nomina-total-netos" style="font-weight:bold; color:var(--success);">${formatMoney(totalNeto)}</td>
                <td></td>
            </tr>
        `;
    }

    // ---------- PRECIO KG POR DEFECTO ----------
    getPrecioKgPorDefecto(depto) {
        const config = this.getConfig();
        const keyMap = {
            'plastico': 'precioKiloPlastico',
            'pelicula': 'precioKiloPelicula',
            'carton-nacional': 'precioKiloCartonNacional',
            'carton-importado': 'precioKiloCartonImportado'
        };
        const key = keyMap[depto];
        if (key && config.precios) {
            return config.precios[key] || 0.50;
        }
        return 0.50;
    }

    // ---------- SUELDO BASE DIARIO POR DEPARTAMENTO ----------
    getSueldoBaseDiario(depto) {
        const config = this.getConfig();
        const sueldos = config.sueldosBaseDiarios || {
            'plastico': 10,
            'pelicula': 10,
            'carton-nacional': 10,
            'carton-importado': 10,
            'transporte': 10,
            'administracion': 10
        };
        return sueldos[depto] || 10;
    }

    // ---------- DESCUENTO POR AUSENCIA ----------
    getDescuentoAusencia() {
        const config = this.getConfig();
        return config.descuentoPorAusencia || 10;
    }

    // ---------- GUARDAR NÓMINA ----------
    guardarNomina() {
        const empleados = this.currentFiltered.filter(e => e.incluir !== false);
        if (empleados.length === 0) {
            mostrarNotificacion('No hay empleados para guardar', 'warning');
            return;
        }

        let error = false;
        empleados.forEach(emp => {
            if ((emp.descuento || 0) > 0 && !emp.motivo.trim()) {
                mostrarNotificacion(`⚠️ ${emp.nombres} ${emp.apellidos} tiene descuento sin motivo`, 'warning');
                error = true;
            }
        });
        if (error) return;

        const periodo = this.getPeriodLabel(this.currentPeriod);
        const departamento = document.getElementById('nomina-filter-dept')?.value || 'all';

        const data = empleados.map(emp => {
            const tipo = emp.tipoPago || 'kilo';
            const descuentoAusencia = (emp.descuentoPorAusencia !== null && emp.descuentoPorAusencia > 0)
                ? emp.descuentoPorAusencia
                : this.getDescuentoAusencia();
            const ausencias = emp.ausencias || 0;
            const descuentoPorAusencias = ausencias > 0 ? ausencias * descuentoAusencia : 0;

            return {
                empleadoId: emp.id,
                nombre: (emp.nombres || '') + ' ' + (emp.apellidos || ''),
                tipoPago: tipo,
                kilos: emp.kilos || 0,
                precioKg: emp.precioKg || 0,
                diasLV: emp.diasLV || 0,
                diasSD: emp.diasSD || 0,
                ausencias: ausencias,
                horasExtras: emp.horasExtras || 0,
                comisiones: emp.comisiones || 0,
                sueldoBaseDiario: emp.sueldoBaseDiario || null,
                descuentoPorAusencia: emp.descuentoPorAusencia || null,
                bonos: emp.bonos || 0,
                descuento: (emp.descuento || 0) + descuentoPorAusencias,
                motivo: emp.motivo || '',
                totalBruto: 0,
                totalNeto: 0
            };
        });

        let totalBruto = 0,
            totalDeducciones = 0,
            totalNeto = 0;

        data.forEach(d => {
            let bruto = 0;
            if (d.tipoPago === 'kilo') {
                bruto = d.kilos * d.precioKg;
            } else {
                const sueldoDiario = (d.sueldoBaseDiario !== null && d.sueldoBaseDiario > 0) 
                    ? d.sueldoBaseDiario 
                    : this.getSueldoBaseDiario(departamento);
                const diasEfectivos = d.diasLV + d.diasSD;
                const pagoDias = diasEfectivos * sueldoDiario;
                const pagoFinSemana = d.diasSD * 2;
                const pagoHorasExtras = d.horasExtras * (sueldoDiario / 8 * 1.5);
                bruto = pagoDias + pagoFinSemana + pagoHorasExtras + d.comisiones;
            }
            const neto = Math.max(0, bruto + d.bonos - d.descuento);
            d.totalBruto = bruto + d.bonos;
            d.totalNeto = neto;
            totalBruto += bruto + d.bonos;
            totalDeducciones += d.descuento;
            totalNeto += neto;
        });

        const resultado = {
            empleados: data,
            totalBruto: totalBruto,
            totalDeducciones: totalDeducciones,
            totalNeto: totalNeto,
            semana: this.currentPeriod,
            periodo: periodo,
            departamento: departamento
        };

        if (!confirm(`¿Guardar nómina para ${periodo}?`)) return;

        const payroll = guardarNomina(departamento, resultado, 'semanal');
        mostrarNotificacion(`✅ Nómina guardada. ID: ${payroll.id}`, 'success');
        if (typeof renderDashboard === 'function') renderDashboard();

        if (typeof enviarTelegram === 'function') {
            const deptoLabel = departamento === 'all' ? 'TODOS' : departamento.toUpperCase();
            enviarTelegram(
                `📋 *NÓMINA GUARDADA - ${deptoLabel}*\n` +
                `Período: ${periodo}\n` +
                `Trabajadores: ${data.length}\n` +
                `Total Bruto: ${formatMoney(totalBruto)}\n` +
                `Total Descuentos: ${formatMoney(totalDeducciones)}\n` +
                `Total Neto: ${formatMoney(totalNeto)}`,
                'nomina'
            );
        }
    }

    // ---------- RESET ----------
    resetNomina() {
        if (!confirm('¿Reiniciar todos los valores editados? Se perderán cambios no guardados.')) return;
        const empleados = this.getEmpleados();
        empleados.forEach(e => {
            e.kilos = 0;
            e.diasLV = 0;
            e.diasSD = 0;
            e.ausencias = 0;
            e.horasExtras = 0;
            e.comisiones = 0;
            e.bonos = 0;
            e.descuento = 0;
            e.motivo = '';
            e.incluir = true;
            if (e.tipoPago === 'kilo') {
                e.precioKg = e.precioKgIndividual || this.getPrecioKgPorDefecto(e.departamento) || 0;
            }
        });
        guardarEmpleados(empleados);
        mostrarNotificacion('✅ Valores reiniciados', 'success');
        this.aplicarFiltros();
    }

    // ---------- EXPORTACIÓN A PDF ----------
    exportarPDF() {
        const empleados = this.currentFiltered.filter(e => e.incluir !== false);
        if (empleados.length === 0) {
            mostrarNotificacion('No hay datos para exportar', 'warning');
            return;
        }

        const headers = ['Empleado', 'Depto', 'Cargo', 'Régimen', 'Detalle', 'Bruto', 'Bonos', 'Descuento', 'Motivo', 'Neto'];
        const rows = [];

        empleados.forEach(emp => {
            const descuentoAusencia = (emp.descuentoPorAusencia !== null && emp.descuentoPorAusencia > 0)
                ? emp.descuentoPorAusencia
                : this.getDescuentoAusencia();
            const ausencias = emp.ausencias || 0;
            const descuentoPorAusencias = ausencias > 0 ? ausencias * descuentoAusencia : 0;

            let bruto = 0,
                detalle = '';
            if (emp.tipoPago === 'kilo') {
                bruto = (emp.kilos || 0) * (emp.precioKg || 0);
                detalle = `${emp.kilos} kg × $${(emp.precioKg || 0).toFixed(2)}`;
            } else {
                const sueldoDiario = (emp.sueldoBaseDiario !== null && emp.sueldoBaseDiario > 0) 
                    ? emp.sueldoBaseDiario 
                    : this.getSueldoBaseDiario(emp.departamento);
                const diasEfectivos = (emp.diasLV || 0) + (emp.diasSD || 0);
                const pagoDias = diasEfectivos * sueldoDiario;
                const pagoFinSemana = (emp.diasSD || 0) * 2;
                const pagoHorasExtras = (emp.horasExtras || 0) * (sueldoDiario / 8 * 1.5);
                bruto = pagoDias + pagoFinSemana + pagoHorasExtras + (emp.comisiones || 0);
                detalle = `Días:${diasEfectivos} (L-V:${emp.diasLV}, S-D:${emp.diasSD}) Aus:${ausencias} HE:${emp.horasExtras} Com:$${emp.comisiones} Base:$${sueldoDiario}/día`;
            }

            const descuentoManual = emp.descuento || 0;
            const descuentoTotal = descuentoManual + descuentoPorAusencias;
            const neto = Math.max(0, bruto + (emp.bonos || 0) - descuentoTotal);

            rows.push([
                (emp.nombres || '') + ' ' + (emp.apellidos || ''),
                emp.departamento || '',
                emp.cargo || '',
                emp.tipoPago === 'kilo' ? 'Por Kilo' : 'Por Días',
                detalle,
                formatMoney(bruto),
                formatMoney(emp.bonos || 0),
                formatMoney(descuentoTotal),
                emp.motivo || '-',
                formatMoney(neto)
            ]);
        });

        const totalBruto = rows.reduce((sum, r) => sum + parseNumber(r[5].replace('$', '')), 0);
        const totalBonos = rows.reduce((sum, r) => sum + parseNumber(r[6].replace('$', '')), 0);
        const totalDescuentos = rows.reduce((sum, r) => sum + parseNumber(r[7].replace('$', '')), 0);
        const totalNeto = rows.reduce((sum, r) => sum + parseNumber(r[9].replace('$', '')), 0);

        const totales = [
            { label: 'Total Bruto', value: formatMoney(totalBruto), bold: true },
            { label: 'Total Bonos', value: formatMoney(totalBonos), bold: true },
            { label: 'Total Descuentos', value: formatMoney(totalDescuentos), bold: true },
            { label: 'NETO A PAGAR', value: formatMoney(totalNeto), bold: true }
        ];

        const periodo = this.getPeriodLabel(this.currentPeriod);
        const dept = document.getElementById('nomina-filter-dept')?.value || 'all';
        const deptLabel = dept === 'all' ? 'GENERAL' : dept.toUpperCase();

        const config = this.getConfig();
        generarPDF({
            titulo: `NÓMINA SEMANAL - ${deptLabel}`,
            subtitulo: `Período: ${periodo}`,
            headers: headers,
            rows: rows,
            totales: totales,
            firmas: ['Administración', 'Conformidad'],
            nombreArchivo: `Nomina_${deptLabel}_${getCurrentDate()}.pdf`,
            empresa: config.empresa
        });
    }

    // ---------- EXPORTACIÓN A EXCEL ----------
    exportarExcel() {
        const empleados = this.currentFiltered.filter(e => e.incluir !== false);
        if (empleados.length === 0) {
            mostrarNotificacion('No hay datos para exportar', 'warning');
            return;
        }

        const data = [];

        empleados.forEach(emp => {
            const descuentoAusencia = (emp.descuentoPorAusencia !== null && emp.descuentoPorAusencia > 0)
                ? emp.descuentoPorAusencia
                : this.getDescuentoAusencia();
            const ausencias = emp.ausencias || 0;
            const descuentoPorAusencias = ausencias > 0 ? ausencias * descuentoAusencia : 0;

            let bruto = 0;
            if (emp.tipoPago === 'kilo') {
                bruto = (emp.kilos || 0) * (emp.precioKg || 0);
            } else {
                const sueldoDiario = (emp.sueldoBaseDiario !== null && emp.sueldoBaseDiario > 0) 
                    ? emp.sueldoBaseDiario 
                    : this.getSueldoBaseDiario(emp.departamento);
                const diasEfectivos = (emp.diasLV || 0) + (emp.diasSD || 0);
                const pagoDias = diasEfectivos * sueldoDiario;
                const pagoFinSemana = (emp.diasSD || 0) * 2;
                const pagoHorasExtras = (emp.horasExtras || 0) * (sueldoDiario / 8 * 1.5);
                bruto = pagoDias + pagoFinSemana + pagoHorasExtras + (emp.comisiones || 0);
            }

            const descuentoManual = emp.descuento || 0;
            const descuentoTotal = descuentoManual + descuentoPorAusencias;
            const neto = Math.max(0, bruto + (emp.bonos || 0) - descuentoTotal);

            data.push({
                'Empleado': (emp.nombres || '') + ' ' + (emp.apellidos || ''),
                'Departamento': emp.departamento || '',
                'Cargo': emp.cargo || '',
                'Régimen': emp.tipoPago === 'kilo' ? 'Por Kilo' : 'Por Días',
                'Kilos': emp.kilos || 0,
                'Precio Kg': emp.precioKg || 0,
                'Días L-V': emp.diasLV || 0,
                'Días S-D': emp.diasSD || 0,
                'Ausencias': ausencias,
                'H. Extras': emp.horasExtras || 0,
                'Comisiones': emp.comisiones || 0,
                'Sueldo Diario': (emp.sueldoBaseDiario !== null && emp.sueldoBaseDiario > 0) ? emp.sueldoBaseDiario : this.getSueldoBaseDiario(emp.departamento),
                'Desc. Ausencia': descuentoAusencia,
                'Bonos': emp.bonos || 0,
                'Descuento': descuentoTotal,
                'Motivo': emp.motivo || '',
                'Bruto': bruto,
                'Neto': neto
            });
        });

        const dept = document.getElementById('nomina-filter-dept')?.value || 'all';
        const deptLabel = dept === 'all' ? 'GENERAL' : dept.toUpperCase();
        exportarExcel(data, `Nomina_${deptLabel}_${getCurrentDate()}`, 'Nómina');
    }

    // ---------- LIMPIAR DESCUENTOS ----------
    limpiarDescuentos() {
        if (!confirm('¿Eliminar todos los descuentos manuales y motivos de la nómina actual?')) return;
        const empleados = this.getEmpleados();
        empleados.forEach(e => {
            e.descuento = 0;
            e.motivo = '';
        });
        guardarEmpleados(empleados);
        mostrarNotificacion('✅ Descuentos manuales eliminados', 'success');
        this.aplicarFiltros();
    }

    // ---------- RENDERIZADO DE RESUMEN ----------
    renderResumen() {
        const content = document.getElementById('summary-content');
        if (!content) return;

        const totalEmpleados = this.getEmpleados().filter(e => e.estado === 'activo' && e.incluir !== false).length;
        const deptos = [...new Set(this.getEmpleados().map(e => e.departamento))];
        const nominasGuardadas = this.getNominas().length;

        let html = `
            <div class="summary-cards">
                <div class="summary-card"><h4>Total Empleados</h4><div class="value">${totalEmpleados}</div></div>
                <div class="summary-card green"><h4>Departamentos</h4><div class="value">${deptos.length}</div></div>
                <div class="summary-card yellow"><h4>Nóminas Guardadas</h4><div class="value">${nominasGuardadas}</div></div>
            </div>
            <h3>Distribución por Departamento</h3>
            <table>
                <thead><tr><th>Departamento</th><th>Cantidad</th></tr></thead>
                <tbody>
        `;
        deptos.forEach(d => {
            const count = this.getEmpleados().filter(e => e.departamento === d && e.estado === 'activo' && e.incluir !== false).length;
            html += `<tr><td>${sanitizar(d)}</td><td>${count}</td></tr>`;
        });
        html += `</tbody></table>`;

        const ultimasNominas = this.getNominas().slice(0, 5);
        if (ultimasNominas.length > 0) {
            html += `<h3 style="margin-top:20px;">Últimas Nóminas Guardadas</h3>
                <table>
                    <thead><tr><th>Período</th><th>Departamento</th><th>Neto</th><th>Fecha</th></tr></thead>
                    <tbody>`;
            ultimasNominas.forEach(n => {
                html += `<tr>
                    <td>${sanitizar(n.periodo || '')}</td>
                    <td>${sanitizar(n.departamento || '')}</td>
                    <td>${formatMoney(n.totalNeto || 0)}</td>
                    <td>${formatDate(n.fechaPago || '')}</td>
                </tr>`;
            });
            html += `</tbody></table>`;
        }

        content.innerHTML = html;
    }

    // ---------- RENDERIZADO COMPLETO ----------
    renderAll() {
        this.actualizarSelectDepartamentos();
        this.aplicarFiltros();
        this.renderResumen();
        this.initialized = true;
    }
}

// ============================================================
// 2. FUNCIONES GLOBALES (Wrappers)
// ============================================================

let nominaInstance = null;

function getNominaModule() {
    if (!nominaInstance) {
        nominaInstance = new NominaModule();
    }
    return nominaInstance;
}

function renderNomina() {
    const mod = getNominaModule();
    mod.renderAll();
}

function aplicarFiltrosNomina() {
    const mod = getNominaModule();
    mod.aplicarFiltros();
}

function guardarNominaGlobal() {
    const mod = getNominaModule();
    mod.guardarNomina();
}

function exportarPDFNomina() {
    const mod = getNominaModule();
    mod.exportarPDF();
}

function exportarExcelNomina() {
    const mod = getNominaModule();
    mod.exportarExcel();
}

function resetNomina() {
    const mod = getNominaModule();
    mod.resetNomina();
}

function limpiarDescuentosNomina() {
    const mod = getNominaModule();
    mod.limpiarDescuentos();
}

function recalcularNomina() {
    const mod = getNominaModule();
    mod.aplicarFiltros();
    mostrarNotificacion('✅ Nómina recalculada', 'success');
}

function toggleIncluir(empId, checked) {
    const emp = getEmpleadoById(empId);
    if (emp) {
        emp.incluir = checked;
        guardarEmpleados(getEmpleados());
        const mod = getNominaModule();
        mod.aplicarFiltros();
    }
}

function toggleAllIncluir(checked) {
    const empleados = getEmpleados();
    empleados.forEach(e => { e.incluir = checked; });
    guardarEmpleados(empleados);
    const mod = getNominaModule();
    mod.aplicarFiltros();
}

function actualizarCampoNomina(empId, campo, valor) {
    const emp = getEmpleadoById(empId);
    if (!emp) return;
    const numericFields = ['kilos', 'precioKg', 'diasLV', 'diasSD', 'ausencias', 'horasExtras', 'comisiones', 'bonos', 'descuento', 'sueldoBaseDiario', 'descuentoPorAusencia'];
    if (numericFields.includes(campo)) {
        emp[campo] = parseNumber(valor);
        if (campo === 'sueldoBaseDiario' && parseNumber(valor) <= 0) {
            emp.sueldoBaseDiario = null;
        }
        if (campo === 'descuentoPorAusencia' && parseNumber(valor) <= 0) {
            emp.descuentoPorAusencia = null;
        }
    } else if (campo === 'motivo') {
        emp[campo] = valor;
    }
    guardarEmpleados(getEmpleados());
    const mod = getNominaModule();
    const rows = document.querySelectorAll('#nomina-body tr');
    rows.forEach(row => {
        if (row.dataset.id === empId) {
            mod.recalcularFila(row);
        }
    });
    mod.actualizarTotalesGenerales(mod.currentFiltered);
}

function cambiarTipoPagoNomina(empId, nuevoTipo) {
    const emp = getEmpleadoById(empId);
    if (!emp) return;
    emp.tipoPago = nuevoTipo;
    if (nuevoTipo === 'kilo') {
        emp.diasLV = 0;
        emp.diasSD = 0;
        emp.ausencias = 0;
        emp.horasExtras = 0;
        emp.comisiones = 0;
        if (!emp.precioKg || emp.precioKg === 0) {
            const mod = getNominaModule();
            emp.precioKg = emp.precioKgIndividual || mod.getPrecioKgPorDefecto(emp.departamento) || 0;
        }
    } else {
        emp.kilos = 0;
        emp.precioKg = 0;
    }
    guardarEmpleados(getEmpleados());
    const mod = getNominaModule();
    mod.aplicarFiltros();
    mostrarNotificacion(`✅ Tipo de pago cambiado a ${nuevoTipo === 'kilo' ? 'Por Kilo' : 'Por Días'}`, 'success');
}

function recalcularFilaNomina(row) {
    const mod = getNominaModule();
    mod.recalcularFila(row);
}

// ============================================================
// 3. INICIALIZACIÓN AUTOMÁTICA
// ============================================================

function inicializarNomina() {
    console.log('[Nomina] Inicializando módulo...');
    const mod = getNominaModule();
    mod.renderAll();

    const filterPeriod = document.getElementById('nomina-filter-period');
    if (filterPeriod) {
        filterPeriod.addEventListener('change', function() {
            const isCustom = this.value === 'custom';
            document.getElementById('nomina-custom-range-start').style.display = isCustom ? 'flex' : 'none';
            document.getElementById('nomina-custom-range-end').style.display = isCustom ? 'flex' : 'none';
            mod.aplicarFiltros();
        });
    }

    const filterDept = document.getElementById('nomina-filter-dept');
    if (filterDept) {
        filterDept.addEventListener('change', () => mod.aplicarFiltros());
        filterDept.addEventListener('focus', () => mod.actualizarSelectDepartamentos());
    }

    const filterTipo = document.getElementById('nomina-filter-tipo');
    if (filterTipo) filterTipo.addEventListener('change', () => mod.aplicarFiltros());

    const searchInput = document.getElementById('nomina-buscar');
    if (searchInput) searchInput.addEventListener('input', () => mod.aplicarFiltros());

    const startDate = document.getElementById('nomina-start-date');
    const endDate = document.getElementById('nomina-end-date');
    if (startDate) startDate.addEventListener('change', () => mod.aplicarFiltros());
    if (endDate) endDate.addEventListener('change', () => mod.aplicarFiltros());

    console.log('[Nomina] Inicialización completada.');
}

// ============================================================
// 4. EXPORTAR FUNCIONES AL ÁMBITO GLOBAL
// ============================================================

window.NominaModule = NominaModule;
window.getNominaModule = getNominaModule;
window.renderNomina = renderNomina;
window.aplicarFiltrosNomina = aplicarFiltrosNomina;
window.guardarNominaGlobal = guardarNominaGlobal;
window.exportarPDFNomina = exportarPDFNomina;
window.exportarExcelNomina = exportarExcelNomina;
window.resetNomina = resetNomina;
window.limpiarDescuentosNomina = limpiarDescuentosNomina;
window.recalcularNomina = recalcularNomina;
window.toggleIncluir = toggleIncluir;
window.toggleAllIncluir = toggleAllIncluir;
window.actualizarCampoNomina = actualizarCampoNomina;
window.cambiarTipoPagoNomina = cambiarTipoPagoNomina;
window.recalcularFilaNomina = recalcularFilaNomina;
window.inicializarNomina = inicializarNomina;

// ============================================================
// 5. INICIALIZACIÓN AL CARGAR (desde system.js)
// ============================================================

document.addEventListener('DOMContentLoaded', function() {
    setTimeout(inicializarNomina, 500);
});

console.log('[Nomina.js] Cargado y listo.');