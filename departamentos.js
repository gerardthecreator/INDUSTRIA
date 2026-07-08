/**
 * ============================================================
 * DEPARTAMENTOS.JS – MÓDULO DE PRODUCCIÓN (CORREGIDO)
 * ============================================================
 * - Gestión de recepción y despacho
 * - Sincronización DOM ↔ datos
 * - Cálculo de totales, stock y balance
 * - Notificaciones solo por consola (sin toast en pantalla para Telegram)
 * - Envío a Telegram manual mediante botón flotante
 * - Manejo de errores y recalculo de pendientes
 * ============================================================
 */

'use strict';

// ============================================================
// 1. CLASE PRODUCCION_MODULE
// ============================================================

class ProduccionModule {
    constructor(departamento) {
        this.departamento = departamento;
        this.tabId = departamento;
        this.camposReception = getCamposReception(departamento);
        this.camposDispatch = getCamposDispatch(departamento);
        this.esCarton = (departamento === 'carton-nacional' || departamento === 'carton-importado');
        this.esPlastico = (departamento === 'plastico');
        this.esPelicula = (departamento === 'pelicula');
        
        // Nombres completos de todos los materiales
        this.nombresMateriales = {
            // Plástico - Recepción
            'gabera': 'Gabera',
            'toboColor': 'Tobo Color',
            'toboBlanco': 'Tobo Blanco',
            'sopBlanco': 'Soplado Blanco',
            'sopMixto': 'Soplado Mixto',
            'pp': 'PP',
            'tanque': 'Tanque',
            'carboya': 'Carboya',
            'basura': 'Basura',
            // Plástico - Despacho (completados)
            'ppColor': 'PP Color',
            'ppNegro': 'PP Negro',
            'sopColor': 'Soplado Color',
            'gavera': 'Gavera',
            'toboBlanco': 'Tobo Blanco',
            // Película - Recepción
            'blanca': 'Película Blanca',
            'color': 'Película Color',
            // Película - Despacho
            'aguaPanela': 'Agua Panela',
            'peletizado': 'Peletizado',
            // Cartón
            'carton': 'Cartón',
            'archivo': 'Archivo',
            'cantidad': 'Cantidad (kg)',
            'cajaGrande': 'Caja Grande',
            'cajaPequena': 'Caja Pequeña'
        };
        
        // Lista de pendientes (filas listas para enviar)
        this._pendientes = [];
    }

    // ---------- GETTERS ----------

    getEmpleados() {
        return getEmpleadosByDepartamento(this.departamento) || [];
    }

    getClientesDelDepartamento() {
        return getClientesByDepartamento(this.departamento) || [];
    }

    getRecepciones() {
        return getRecepciones(this.departamento) || [];
    }

    guardarRecepciones(data) {
        guardarRecepcion(this.departamento, data);
    }

    getDespachos() {
        return getDespachos(this.departamento) || [];
    }

    guardarDespachos(data) {
        guardarDespacho(this.departamento, data);
    }

    getPrecioKgDefecto() {
        const config = getConfig();
        const keyMap = {
            'plastico': 'precioKiloPlastico',
            'pelicula': 'precioKiloPelicula',
            'carton-nacional': 'precioKiloCartonNacional',
            'carton-importado': 'precioKiloCartonImportado'
        };
        return config.precios?.[keyMap[this.departamento]] || 0.50;
    }

    // ---------- VERIFICACIÓN DE DATOS REALES ----------

    _tieneDatosReales(row) {
        if (!row || !row.cliente || row.cliente === 'SIN CLIENTE' || row.cliente === '') {
            return false;
        }
        const campos = this.camposReception;
        for (let campo of campos) {
            if (parseNumber(row[campo] || 0) > 0) {
                return true;
            }
        }
        return false;
    }

    // ---------- GENERACIÓN DE MENSAJES ----------

    generarMensajeRecepcion(row) {
        const deptoLabel = this.departamento.toUpperCase();
        const cliente = row.cliente || 'N/A';
        const fecha = row.fecha || getCurrentDate();
        let choferInfo = '';
        if (this.esPlastico) {
            choferInfo = `🚛 Chofer: ${row.chofer || 'N/A'}\n`;
        }
        const materiales = this.camposReception;
        const detalles = [];
        let totalKg = 0;
        materiales.forEach(campo => {
            const cantidad = parseNumber(row[campo] || 0);
            if (cantidad > 0) {
                const nombre = this.nombresMateriales[campo] || campo;
                detalles.push(`   ${nombre}: ${cantidad.toFixed(2)} kg`);
                totalKg += cantidad;
            }
        });
        let infoAdicional = '';
        if (this.esCarton) {
            const descuento = parseNumber(row.descuento || 0);
            const pesoNeto = calcularPesoNetoCarton(row);
            if (descuento > 0 || pesoNeto > 0) {
                infoAdicional = `\n   Descuento: ${descuento.toFixed(1)}%\n   Peso Neto: ${pesoNeto.toFixed(2)} kg`;
            }
        }
        const totalMoney = calcularTotalMoneyReception(row, this.departamento);
        let mensaje = `📥 *RECEPCIÓN ${deptoLabel}*\n`;
        mensaje += `📅 Fecha: ${fecha}\n`;
        mensaje += `🏢 Cliente: ${cliente}\n`;
        if (choferInfo) mensaje += choferInfo;
        mensaje += `\n`;
        if (detalles.length === 0) {
            mensaje += `⚠️ *No se registraron materiales en esta recepción.*`;
        } else {
            mensaje += `📦 *Materiales Recibidos:*\n`;
            mensaje += detalles.join('\n');
            mensaje += infoAdicional;
            mensaje += `\n\n📊 *Total: ${totalKg.toFixed(2)} kg*`;
            mensaje += `\n💰 *Valor: ${formatMoney(totalMoney)}*`;
        }
        return mensaje;
    }

    generarMensajeDespacho(row) {
        const deptoLabel = this.departamento.toUpperCase();
        const cliente = row.cliente || 'N/A';
        const fecha = row.fecha || getCurrentDate();
        const productos = this.camposDispatch;
        const detalles = [];
        let totalKg = 0;
        productos.forEach(campo => {
            const cantidad = parseNumber(row[campo] || 0);
            if (cantidad > 0) {
                const nombre = this.nombresMateriales[campo] || campo;
                const unidad = (this.departamento === 'carton-importado' && (campo === 'cajaGrande' || campo === 'cajaPequena')) 
                    ? ' cajas' 
                    : ' kg';
                detalles.push(`   ${nombre}: ${cantidad.toFixed(2)}${unidad}`);
                totalKg += cantidad;
            }
        });
        let infoAdicional = '';
        if (this.departamento === 'carton-importado') {
            const totalCajas = (parseNumber(row.cajaGrande || 0) + parseNumber(row.cajaPequena || 0));
            if (totalCajas > 0) {
                infoAdicional = `\n📦 Total Cajas: ${totalCajas}`;
            }
        }
        const totalMoney = calcularTotalMoneyDispatch(row, this.departamento);
        const unidadTotal = this.departamento === 'carton-importado' ? ' cajas' : ' kg';
        let mensaje = `📤 *DESPACHO ${deptoLabel}*\n`;
        mensaje += `📅 Fecha: ${fecha}\n`;
        mensaje += `🏢 Cliente: ${cliente}\n\n`;
        if (detalles.length === 0) {
            mensaje += `⚠️ *No se registraron productos en este despacho.*`;
        } else {
            mensaje += `📦 *Productos Despachados:*\n`;
            mensaje += detalles.join('\n');
            mensaje += infoAdicional;
            mensaje += `\n\n📊 *Total: ${totalKg.toFixed(2)}${unidadTotal}*`;
            mensaje += `\n💰 *Valor: ${formatMoney(totalMoney)}*`;
        }
        return mensaje;
    }

    // ---------- GESTIÓN DE PENDIENTES (CON MANEJO DE ERRORES) ----------

    _recalcularPendientes() {
        // Reconstruir pendientes basado en datos actuales
        const nuevosPendientes = [];
        const recepciones = this.getRecepciones();
        const despachos = this.getDespachos();

        // Recepciones
        recepciones.forEach(row => {
            if (this._tieneDatosReales(row)) {
                nuevosPendientes.push({ row, tipo: 'recepcion', timestamp: Date.now() });
            }
        });

        // Despachos
        despachos.forEach(row => {
            if (this._tieneDatosReales(row)) {
                nuevosPendientes.push({ row, tipo: 'despacho', timestamp: Date.now() });
            }
        });

        // Evitar duplicados por ID y tipo
        const seen = new Set();
        this._pendientes = nuevosPendientes.filter(p => {
            const key = `${p.row.id}_${p.tipo}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });

        this._actualizarContador();
        console.log(`[Telegram] ${this.departamento} pendientes recalculados: ${this._pendientes.length}`);
    }

    _agregarPendiente(row, tipo) {
        if (!this._tieneDatosReales(row)) return;
        // Recalcular para mantener coherencia
        this._recalcularPendientes();
    }

    enviarPendientes() {
        if (this._pendientes.length === 0) return 0;
        
        let enviados = 0;
        const fallidos = [];
        const pendientes = [...this._pendientes];
        
        for (const p of pendientes) {
            const mensaje = p.tipo === 'recepcion' 
                ? this.generarMensajeRecepcion(p.row) 
                : this.generarMensajeDespacho(p.row);
            try {
                enviarTelegram(mensaje, p.tipo);
                enviados++;
                console.log(`[Telegram] ✅ Enviado ${p.tipo} de ${this.departamento}: ${p.row.cliente}`);
            } catch (e) {
                console.error(`[Telegram] ❌ Error enviando ${p.tipo}:`, e);
                fallidos.push(p);
            }
        }

        // Mantener los fallidos para reintento
        this._pendientes = fallidos;
        this._actualizarContador();
        return enviados;
    }

    _actualizarContador() {
        if (typeof actualizarContadorTelegram === 'function') {
            actualizarContadorTelegram();
        }
    }

    // ---------- RECEPCIÓN ----------

    addReceptionRow() {
        const recepciones = this.getRecepciones();
        const nueva = getReceptionRowEmpty(this.departamento);
        const clientes = this.getClientesDelDepartamento();
        if (clientes.length > 0) {
            nueva.cliente = clientes[0].name;
        } else {
            nueva.cliente = 'SIN CLIENTE';
        }
        if (nueva.cliente) nueva.cliente = nueva.cliente.trim().toUpperCase();
        recepciones.unshift(nueva);
        this.guardarRecepciones(recepciones);
        this.renderReception();
        mostrarNotificacion(`✅ Nueva recepción agregada para ${this.departamento}`, 'success');
    }

    deleteReception(id) {
        if (!confirm('¿Eliminar esta recepción?')) return;
        let recepciones = this.getRecepciones();
        recepciones = recepciones.filter(r => r.id !== id);
        this.guardarRecepciones(recepciones);
        this.renderReception();
        mostrarNotificacion('✅ Recepción eliminada', 'success');
        this._recalcularPendientes();
    }

    renderReception() {
        const tbody = document.getElementById(`reception-${this.departamento}-body`);
        if (!tbody) return;

        const recepciones = this.getRecepciones();
        const clientes = this.getClientesDelDepartamento();

        if (recepciones.length === 0) {
            tbody.innerHTML = `<tr><td colspan="20" class="text-center text-muted">No hay recepciones registradas</td></tr>`;
            this.actualizarTotalesReception(recepciones);
            return;
        }

        let html = '';
        const campos = this.camposReception;
        const esCarton = this.esCarton;
        const esPlastico = this.esPlastico;

        recepciones.forEach(row => {
            if (row.cliente) row.cliente = row.cliente.trim().toUpperCase();

            const clienteOptions = clientes.map(c =>
                `<option value="${sanitizar(c.name)}" ${c.name === row.cliente ? 'selected' : ''}>${sanitizar(c.name)}</option>`
            ).join('');

            const totalKg = calcularTotalKgReception(row, this.departamento);
            const totalMoney = calcularTotalMoneyReception(row, this.departamento);

            html += `<tr data-id="${row.id}">`;
            html += `<td><input type="date" class="rec-date" value="${row.fecha || getCurrentDate()}" style="width:100%;"></td>`;
            html += `<td><select class="rec-cliente" style="width:100%;">${clienteOptions}</select></td>`;

            if (esPlastico) {
                html += `<td><input type="text" class="rec-chofer" value="${sanitizar(row.chofer || '')}" placeholder="Chofer" style="width:100%;"></td>`;
            }

            campos.forEach(campo => {
                const valor = row[campo] !== undefined ? row[campo] : 0;
                html += `<td><input type="number" step="0.01" min="0" class="rec-campo" data-campo="${campo}" value="${valor}" placeholder="0" style="width:70px; text-align:center;"></td>`;
            });

            if (esCarton) {
                const descuentoVal = row.descuento !== undefined ? row.descuento : 0;
                html += `<td><input type="number" step="0.1" min="0" max="100" class="rec-descuento" value="${descuentoVal}" placeholder="%" style="width:60px; text-align:center;"></td>`;
                const pesoNeto = calcularPesoNetoCarton(row);
                html += `<td class="rec-peso-net">${pesoNeto.toFixed(2)}</td>`;
            }

            html += `<td class="rec-total-kg">${totalKg.toFixed(2)}</td>`;
            html += `<td class="rec-total-money">${formatMoney(totalMoney)}</td>`;
            html += `<td><button class="btn btn-sm btn-danger" onclick="deleteReceptionRow('${this.departamento}', '${row.id}')"><i class="fa-solid fa-trash"></i></button></td>`;
            html += `</tr>`;
        });

        tbody.innerHTML = html;
        this.actualizarTotalesReception(recepciones);

        tbody.querySelectorAll('input, select').forEach(input => {
            input.addEventListener('input', () => {
                this.syncReceptionFromDOM();
            });
            input.addEventListener('change', () => {
                this.syncReceptionFromDOM();
            });
        });
    }

    syncReceptionFromDOM() {
        const tbody = document.getElementById(`reception-${this.departamento}-body`);
        if (!tbody) return;

        const rows = tbody.querySelectorAll('tr');
        const recepciones = [];
        const campos = this.camposReception;
        const esCarton = this.esCarton;
        const clientesValidos = this.getClientesDelDepartamento().map(c => c.name);

        rows.forEach(row => {
            const id = row.dataset.id;
            if (!id) return;
            const fecha = row.querySelector('.rec-date')?.value || getCurrentDate();
            let cliente = row.querySelector('.rec-cliente')?.value || '';
            cliente = cliente.trim().toUpperCase();

            if (cliente && !clientesValidos.includes(cliente)) {
                cliente = clientesValidos.length > 0 ? clientesValidos[0] : '';
            }

            const chofer = row.querySelector('.rec-chofer')?.value || '';

            const data = { id, fecha, cliente, chofer };

            campos.forEach(campo => {
                const input = row.querySelector(`.rec-campo[data-campo="${campo}"]`);
                data[campo] = parseNumber(input?.value || 0);
            });

            if (esCarton) {
                const descInput = row.querySelector('.rec-descuento');
                data.descuento = parseNumber(descInput?.value || 0);
                data.pesoNeto = calcularPesoNetoCarton(data);
            }

            data.totalKg = calcularTotalKgReception(data, this.departamento);
            data.totalMoney = calcularTotalMoneyReception(data, this.departamento);

            const totalKgCell = row.querySelector('.rec-total-kg');
            const totalMoneyCell = row.querySelector('.rec-total-money');
            if (totalKgCell) totalKgCell.textContent = data.totalKg.toFixed(2);
            if (totalMoneyCell) totalMoneyCell.textContent = formatMoney(data.totalMoney);

            if (esCarton) {
                const pesoNetCell = row.querySelector('.rec-peso-net');
                if (pesoNetCell) {
                    pesoNetCell.textContent = data.pesoNeto.toFixed(2);
                }
            }

            recepciones.push(data);
        });

        this.guardarRecepciones(recepciones);
        this.actualizarTotalesReception(recepciones);
        this.actualizarStockYBalance();
        
        // Recalcular pendientes después de la sincronización
        this._recalcularPendientes();
    }

    actualizarTotalesReception(recepciones) {
        let totalKg = 0, totalMoney = 0;
        recepciones.forEach(r => {
            totalKg += r.totalKg || 0;
            totalMoney += r.totalMoney || 0;
        });

        const deptoId = this.departamento.replace('-', '');
        const totalKgEl = document.getElementById(`rec-${deptoId}-totalKg`);
        const totalMoneyEl = document.getElementById(`rec-${deptoId}-totalMoney`);

        if (totalKgEl) totalKgEl.textContent = totalKg.toFixed(2);
        if (totalMoneyEl) totalMoneyEl.textContent = formatMoney(totalMoney);

        if (this.esPlastico) {
            const materiales = ['gabera', 'toboColor', 'toboBlanco', 'sopBlanco', 'sopMixto', 'pp', 'tanque', 'carboya', 'basura'];
            materiales.forEach(mat => {
                const sum = recepciones.reduce((acc, r) => acc + (parseNumber(r[mat]) || 0), 0);
                const el = document.getElementById(`rec-${deptoId}-${mat}`);
                if (el) el.textContent = sum.toFixed(2);
            });
        } else if (this.esPelicula) {
            const materiales = ['blanca', 'color'];
            materiales.forEach(mat => {
                const sum = recepciones.reduce((acc, r) => acc + (parseNumber(r[mat]) || 0), 0);
                const el = document.getElementById(`rec-${deptoId}-${mat}`);
                if (el) el.textContent = sum.toFixed(2);
            });
        } else if (this.esCarton) {
            const materiales = ['carton', 'archivo'];
            materiales.forEach(mat => {
                const sum = recepciones.reduce((acc, r) => acc + (parseNumber(r[mat]) || 0), 0);
                const el = document.getElementById(`rec-${deptoId}-${mat}`);
                if (el) el.textContent = sum.toFixed(2);
            });
            const descSum = recepciones.reduce((acc, r) => acc + (parseNumber(r.descuento) || 0), 0);
            const descEl = document.getElementById(`rec-${deptoId}-descuento`);
            if (descEl) descEl.textContent = (recepciones.length > 0 ? (descSum / recepciones.length).toFixed(1) : 0) + '%';
            const pesoNetSum = recepciones.reduce((acc, r) => acc + (parseNumber(r.pesoNeto) || 0), 0);
            const pesoNetEl = document.getElementById(`rec-${deptoId}-pesoNeto`);
            if (pesoNetEl) pesoNetEl.textContent = pesoNetSum.toFixed(2);
        }
    }

    // ---------- DESPACHO ----------

    addDispatchRow() {
        const despachos = this.getDespachos();
        const nueva = getDispatchRowEmpty(this.departamento);
        const clientes = this.getClientesDelDepartamento();
        if (clientes.length > 0) {
            nueva.cliente = clientes[0].name;
        } else {
            nueva.cliente = 'SIN CLIENTE';
        }
        if (nueva.cliente) nueva.cliente = nueva.cliente.trim().toUpperCase();
        despachos.unshift(nueva);
        this.guardarDespachos(despachos);
        this.renderDispatch();
        mostrarNotificacion(`✅ Nuevo despacho agregado para ${this.departamento}`, 'success');
    }

    deleteDispatch(id) {
        if (!confirm('¿Eliminar este despacho?')) return;
        let despachos = this.getDespachos();
        despachos = despachos.filter(d => d.id !== id);
        this.guardarDespachos(despachos);
        this.renderDispatch();
        mostrarNotificacion('✅ Despacho eliminado', 'success');
        this._recalcularPendientes();
    }

    renderDispatch() {
        const tbody = document.getElementById(`dispatch-${this.departamento}-body`);
        if (!tbody) return;

        const despachos = this.getDespachos();
        const clientes = this.getClientesDelDepartamento();

        if (despachos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="20" class="text-center text-muted">No hay despachos registrados</td></tr>`;
            this.actualizarTotalesDispatch(despachos);
            return;
        }

        let html = '';
        const campos = this.camposDispatch;
        const esCartonImportado = this.departamento === 'carton-importado';

        despachos.forEach(row => {
            if (row.cliente) row.cliente = row.cliente.trim().toUpperCase();

            const clienteOptions = clientes.map(c =>
                `<option value="${sanitizar(c.name)}" ${c.name === row.cliente ? 'selected' : ''}>${sanitizar(c.name)}</option>`
            ).join('');

            const totalKg = calcularTotalKgDispatch(row, this.departamento);
            const totalMoney = calcularTotalMoneyDispatch(row, this.departamento);

            html += `<tr data-id="${row.id}">`;
            html += `<td><input type="date" class="disp-date" value="${row.fecha || getCurrentDate()}" style="width:100%;"></td>`;
            html += `<td><select class="disp-cliente" style="width:100%;">${clienteOptions}</select></td>`;

            campos.forEach(campo => {
                const valor = row[campo] !== undefined ? row[campo] : 0;
                html += `<td><input type="number" step="0.01" min="0" class="disp-campo" data-campo="${campo}" value="${valor}" placeholder="0" style="width:70px; text-align:center;"></td>`;
            });

            if (esCartonImportado) {
                const totalCajas = (row.cajaGrande || 0) + (row.cajaPequena || 0);
                html += `<td class="disp-total-cajas">${totalCajas}</td>`;
            }

            html += `<td class="disp-total-kg">${totalKg.toFixed(2)}</td>`;
            html += `<td class="disp-total-money">${formatMoney(totalMoney)}</td>`;
            html += `<td><button class="btn btn-sm btn-danger" onclick="deleteDispatchRow('${this.departamento}', '${row.id}')"><i class="fa-solid fa-trash"></i></button></td>`;
            html += `</tr>`;
        });

        tbody.innerHTML = html;
        this.actualizarTotalesDispatch(despachos);

        tbody.querySelectorAll('input, select').forEach(input => {
            input.addEventListener('input', () => {
                this.syncDispatchFromDOM();
            });
            input.addEventListener('change', () => {
                this.syncDispatchFromDOM();
            });
        });
    }

    syncDispatchFromDOM() {
        const tbody = document.getElementById(`dispatch-${this.departamento}-body`);
        if (!tbody) return;

        const rows = tbody.querySelectorAll('tr');
        const despachos = [];
        const campos = this.camposDispatch;
        const esCartonImportado = this.departamento === 'carton-importado';
        const clientesValidos = this.getClientesDelDepartamento().map(c => c.name);

        rows.forEach(row => {
            const id = row.dataset.id;
            if (!id) return;
            const fecha = row.querySelector('.disp-date')?.value || getCurrentDate();
            let cliente = row.querySelector('.disp-cliente')?.value || '';
            cliente = cliente.trim().toUpperCase();

            if (cliente && !clientesValidos.includes(cliente)) {
                cliente = clientesValidos.length > 0 ? clientesValidos[0] : '';
            }

            const data = { id, fecha, cliente };

            campos.forEach(campo => {
                const input = row.querySelector(`.disp-campo[data-campo="${campo}"]`);
                data[campo] = parseNumber(input?.value || 0);
            });

            data.totalKg = calcularTotalKgDispatch(data, this.departamento);
            data.totalMoney = calcularTotalMoneyDispatch(data, this.departamento);

            const totalKgCell = row.querySelector('.disp-total-kg');
            const totalMoneyCell = row.querySelector('.disp-total-money');
            if (totalKgCell) totalKgCell.textContent = data.totalKg.toFixed(2);
            if (totalMoneyCell) totalMoneyCell.textContent = formatMoney(data.totalMoney);

            if (esCartonImportado) {
                const totalCajasCell = row.querySelector('.disp-total-cajas');
                if (totalCajasCell) {
                    totalCajasCell.textContent = (data.cajaGrande || 0) + (data.cajaPequena || 0);
                }
            }

            despachos.push(data);
        });

        this.guardarDespachos(despachos);
        this.actualizarTotalesDispatch(despachos);
        this.actualizarStockYBalance();
        
        // Recalcular pendientes
        this._recalcularPendientes();
    }

    actualizarTotalesDispatch(despachos) {
        let totalKg = 0, totalMoney = 0;
        despachos.forEach(d => {
            totalKg += d.totalKg || 0;
            totalMoney += d.totalMoney || 0;
        });

        const deptoId = this.departamento.replace('-', '');
        const totalKgEl = document.getElementById(`des-${deptoId}-totalKg`);
        const totalMoneyEl = document.getElementById(`des-${deptoId}-totalMoney`);

        if (totalKgEl) totalKgEl.textContent = totalKg.toFixed(2);
        if (totalMoneyEl) totalMoneyEl.textContent = formatMoney(totalMoney);

        if (this.esPlastico) {
            const productos = ['ppColor', 'ppNegro', 'sopColor', 'sopBlanco', 'toboColor', 'gavera', 'toboBlanco'];
            productos.forEach(prod => {
                const sum = despachos.reduce((acc, d) => acc + (parseNumber(d[prod]) || 0), 0);
                const el = document.getElementById(`des-${deptoId}-${prod}`);
                if (el) el.textContent = sum.toFixed(2);
            });
        } else if (this.esPelicula) {
            const productos = ['aguaPanela', 'peletizado'];
            productos.forEach(prod => {
                const sum = despachos.reduce((acc, d) => acc + (parseNumber(d[prod]) || 0), 0);
                const el = document.getElementById(`des-${deptoId}-${prod}`);
                if (el) el.textContent = sum.toFixed(2);
            });
        } else if (this.departamento === 'carton-nacional') {
            const sum = despachos.reduce((acc, d) => acc + (parseNumber(d.cantidad) || 0), 0);
            const el = document.getElementById(`des-${deptoId}-cantidad`);
            if (el) el.textContent = sum.toFixed(2);
        } else if (this.departamento === 'carton-importado') {
            const cajaGrande = despachos.reduce((acc, d) => acc + (parseNumber(d.cajaGrande) || 0), 0);
            const cajaPequena = despachos.reduce((acc, d) => acc + (parseNumber(d.cajaPequena) || 0), 0);
            const totalCajas = cajaGrande + cajaPequena;
            const elGrande = document.getElementById(`des-${deptoId}-cajaGrande`);
            const elPequena = document.getElementById(`des-${deptoId}-cajaPequena`);
            const elTotal = document.getElementById(`des-${deptoId}-totalCajas`);
            if (elGrande) elGrande.textContent = cajaGrande.toFixed(2);
            if (elPequena) elPequena.textContent = cajaPequena.toFixed(2);
            if (elTotal) elTotal.textContent = totalCajas;
        }
    }

    // ---------- STOCK Y BALANCE ----------

    actualizarStockYBalance() {
        const stock = calcularStock(this.departamento);
        const deptoId = this.departamento.replace('-', '');

        const recibidoEl = document.getElementById(`stock-${deptoId}-recibido`);
        const despachadoEl = document.getElementById(`stock-${deptoId}-despachado`);
        const disponibleEl = document.getElementById(`stock-${deptoId}-disponible`);
        const inversionEl = document.getElementById(`money-${deptoId}-inversion`);
        const ventaEl = document.getElementById(`money-${deptoId}-venta`);
        const balanceEl = document.getElementById(`balance-${deptoId}`);

        if (recibidoEl) recibidoEl.textContent = stock.totalRecibido.toFixed(2);
        if (despachadoEl) despachadoEl.textContent = stock.totalDespachado.toFixed(2);
        if (disponibleEl) disponibleEl.textContent = stock.stockDisponible.toFixed(2);
        if (inversionEl) inversionEl.textContent = formatMoney(stock.inversionTotal);
        if (ventaEl) ventaEl.textContent = formatMoney(stock.ventaTotal);
        if (balanceEl) {
            balanceEl.textContent = formatMoney(stock.balance);
            balanceEl.style.color = stock.balance >= 0 ? 'var(--success)' : 'var(--danger)';
        }

        this.actualizarBalanceGeneral();
    }

    actualizarBalanceGeneral() {
        const deptos = ['plastico', 'pelicula', 'carton-nacional', 'carton-importado'];
        let totalInversion = 0, totalVenta = 0;
        deptos.forEach(d => {
            const stock = calcularStock(d);
            totalInversion += stock.inversionTotal;
            totalVenta += stock.ventaTotal;
        });
        const totalPaidEl = document.getElementById('balance-total-paid');
        const totalEarnedEl = document.getElementById('balance-total-earned');
        const balanceNetEl = document.getElementById('balance-net');
        if (totalPaidEl) totalPaidEl.textContent = formatMoney(totalInversion);
        if (totalEarnedEl) totalEarnedEl.textContent = formatMoney(totalVenta);
        if (balanceNetEl) {
            const net = totalVenta - totalInversion;
            balanceNetEl.textContent = formatMoney(net);
            balanceNetEl.style.color = net >= 0 ? 'var(--success)' : 'var(--danger)';
        }
    }

    // ---------- NÓMINA DE PRODUCCIÓN ----------

    calcularProduccion(weekStr, filtroTrabajador = 'all') {
        const empleados = this.getEmpleados().filter(e => e.estado === 'activo');
        const kilosData = getKilosByWeek(weekStr);
        const precioPorDefecto = this.getPrecioKgDefecto();

        let trabajadores = empleados;
        if (filtroTrabajador !== 'all') {
            trabajadores = trabajadores.filter(e => e.id === filtroTrabajador);
        }

        const resultados = [];
        let totalGeneral = 0;
        let totalKilos = 0;

        trabajadores.forEach(emp => {
            const kilos = kilosData[emp.id] || 0;
            totalKilos += kilos;

            const tipoPago = emp.tipoPago || 'kilo';
            let totalBruto = 0;
            let sueldoSemanal = 0;
            let precioKg = 0;

            if (tipoPago === 'kilo') {
                precioKg = (emp.precioKgIndividual !== null && emp.precioKgIndividual > 0) ?
                    emp.precioKgIndividual :
                    precioPorDefecto;
                totalBruto = kilos * precioKg;
            } else {
                sueldoSemanal = emp.sueldoSemanalIndividual || 0;
                totalBruto = sueldoSemanal;
            }

            const bonos = emp.bonos || 0;
            const descuentos = emp.descuentosManuales || 0;
            const totalNeto = Math.max(0, totalBruto + bonos - descuentos);

            resultados.push({
                empleadoId: emp.id,
                nombre: (emp.nombres || '') + ' ' + (emp.apellidos || ''),
                tipoPago: tipoPago,
                kilos: kilos,
                precioKg: precioKg,
                sueldoSemanal: sueldoSemanal,
                bonos: bonos,
                totalBruto: totalBruto,
                descuentos: descuentos,
                totalNeto: totalNeto,
                _emp: emp
            });

            totalGeneral += totalNeto;
        });

        return {
            resultados: resultados,
            totalGeneral: totalGeneral,
            totalKilos: totalKilos,
            semana: weekStr,
            departamento: this.departamento,
            precioPorDefecto: precioPorDefecto
        };
    }

    guardarNomina() {
        const weekStr = document.getElementById(`${this.tabId}-semana`)?.value || getCurrentWeek();
        const resultado = this.calcularProduccion(weekStr, 'all');
        if (resultado.resultados.length === 0) {
            mostrarNotificacion('No hay trabajadores para guardar', 'warning');
            return;
        }

        const labels = {
            'plastico': 'Plástico',
            'pelicula': 'Película',
            'carton-nacional': 'Cartón Nacional',
            'carton-importado': 'Cartón Importado'
        };

        if (!confirm(`¿Guardar nómina de ${labels[this.departamento]} para ${weekStr}?`)) return;

        const payroll = guardarNomina(this.departamento, resultado, 'semanal');
        mostrarNotificacion(`✅ Nómina de ${labels[this.departamento]} guardada. ID: ${payroll.id}`, 'success');
        if (typeof renderDashboard === 'function') renderDashboard();

        // Envío directo a Telegram (sin esperar botón)
        if (typeof enviarTelegram === 'function') {
            const totalNeto = resultado.totalGeneral || 0;
            const totalKilos = resultado.totalKilos || 0;
            enviarTelegram(
                `📋 *NÓMINA GUARDADA - ${labels[this.departamento]}*\n` +
                `📅 Semana: ${weekStr}\n` +
                `👷 Trabajadores: ${resultado.resultados.length}\n` +
                `📦 Total Kilos: ${totalKilos.toFixed(2)} kg\n` +
                `💰 Total a Pagar: ${formatMoney(totalNeto)}`,
                'nomina'
            );
        }
    }

    // ---------- EXPORTACIÓN A PDF ----------

    exportarPDF() {
        const recepciones = this.getRecepciones();
        const despachos = this.getDespachos();
        if (recepciones.length === 0 && despachos.length === 0) {
            mostrarNotificacion('No hay datos para exportar', 'warning');
            return;
        }

        const labels = {
            'plastico': 'PLÁSTICO',
            'pelicula': 'PELÍCULA',
            'carton-nacional': 'CARTÓN NACIONAL',
            'carton-importado': 'CARTÓN IMPORTADO'
        };

        const deptoLabel = labels[this.departamento] || this.departamento.toUpperCase();

        const rowsReception = recepciones.map(r => {
            if (r.cliente) r.cliente = r.cliente.trim().toUpperCase();
            const totalKg = calcularTotalKgReception(r, this.departamento);
            const totalMoney = calcularTotalMoneyReception(r, this.departamento);
            const campos = this.camposReception;
            const fila = [
                r.fecha || '',
                r.cliente || '',
                r.chofer || ''
            ];
            campos.forEach(campo => {
                fila.push((r[campo] || 0).toFixed(2));
            });
            if (this.esCarton) {
                fila.push((r.descuento || 0).toFixed(1) + '%');
                const pesoNeto = calcularPesoNetoCarton(r);
                fila.push(pesoNeto.toFixed(2));
            }
            fila.push(totalKg.toFixed(2), formatMoney(totalMoney));
            return fila;
        });

        const rowsDispatch = despachos.map(d => {
            if (d.cliente) d.cliente = d.cliente.trim().toUpperCase();
            const totalKg = calcularTotalKgDispatch(d, this.departamento);
            const totalMoney = calcularTotalMoneyDispatch(d, this.departamento);
            const campos = this.camposDispatch;
            const fila = [
                d.fecha || '',
                d.cliente || ''
            ];
            campos.forEach(campo => {
                fila.push((d[campo] || 0).toFixed(2));
            });
            if (this.departamento === 'carton-importado') {
                fila.push(((d.cajaGrande || 0) + (d.cajaPequena || 0)).toString());
            }
            fila.push(totalKg.toFixed(2), formatMoney(totalMoney));
            return fila;
        });

        const headersReception = ['Fecha', 'Cliente', 'Chofer', ...this.camposReception.map(c => c.replace(/([A-Z])/g, ' $1').trim())];
        if (this.esCarton) {
            headersReception.push('Descuento (%)', 'Peso Neto');
        }
        headersReception.push('Total Kg', 'Total $');

        const headersDispatch = ['Fecha', 'Cliente', ...this.camposDispatch.map(c => c.replace(/([A-Z])/g, ' $1').trim())];
        if (this.departamento === 'carton-importado') {
            headersDispatch.push('Total Cajas');
        }
        headersDispatch.push('Total Kg', 'Total $');

        if (typeof window.jspdf === 'undefined' || typeof window.jspdf.jsPDF === 'undefined') {
            mostrarNotificacion('⚠️ La librería jspdf no está cargada.', 'danger');
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4');
        const pageWidth = doc.internal.pageSize.getWidth();
        const margin = 14;
        let y = 20;

        const empresa = getConfig().empresa || {};

        if (empresa.logo) {
            try { doc.addImage(empresa.logo, 'PNG', margin, y, 45, 25); } catch (e) {}
        }
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text(empresa.nombre || 'EMPRESA', pageWidth - margin, y + 8, { align: 'right' });
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        if (empresa.rif) doc.text(`RIF: ${empresa.rif}`, pageWidth - margin, y + 14, { align: 'right' });
        if (empresa.direccion) doc.text(empresa.direccion, pageWidth - margin, y + 19, { align: 'right' });
        if (empresa.telefono) doc.text(`Tel: ${empresa.telefono}`, pageWidth - margin, y + 24, { align: 'right' });
        y += 30;
        doc.setLineWidth(0.5);
        doc.line(margin, y, pageWidth - margin, y);
        y += 8;

        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(`REPORTE DE PRODUCCIÓN - ${deptoLabel}`, pageWidth / 2, y, { align: 'center' });
        y += 8;
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Fecha Emisión: ${new Date().toLocaleDateString('es-ES')}`, pageWidth / 2, y, { align: 'center' });
        y += 12;

        if (rowsReception.length > 0) {
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.text('RECEPCIÓN (Entrada)', margin, y);
            y += 4;
            doc.autoTable({
                head: [headersReception],
                body: rowsReception,
                startY: y,
                theme: 'grid',
                headStyles: {
                    fillColor: [30, 41, 59],
                    textColor: 255,
                    fontSize: 7,
                    fontStyle: 'bold'
                },
                bodyStyles: { fontSize: 7, cellPadding: 2 }
            });
            y = doc.lastAutoTable.finalY + 10;
        }

        if (rowsDispatch.length > 0) {
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.text('DESPACHO (Salida)', margin, y);
            y += 4;
            doc.autoTable({
                head: [headersDispatch],
                body: rowsDispatch,
                startY: y,
                theme: 'grid',
                headStyles: {
                    fillColor: [16, 185, 129],
                    textColor: 255,
                    fontSize: 7,
                    fontStyle: 'bold'
                },
                bodyStyles: { fontSize: 7, cellPadding: 2 }
            });
            y = doc.lastAutoTable.finalY + 10;
        }

        const stock = calcularStock(this.departamento);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text('RESUMEN FINANCIERO', margin, y);
        y += 4;
        doc.autoTable({
            startY: y,
            head: [['Concepto', 'Monto (USD)']],
            body: [
                ['Total Invertido', formatMoney(stock.inversionTotal)],
                ['Total Ventas', formatMoney(stock.ventaTotal)],
                ['UTILIDAD NETA', formatMoney(stock.balance)]
            ],
            theme: 'grid',
            headStyles: { fillColor: [44, 62, 80], textColor: 255, fontSize: 8 },
            bodyStyles: { fontSize: 9, cellPadding: 3 }
        });

        doc.save(`Reporte_${deptoLabel}_${getCurrentDate()}.pdf`);
        mostrarNotificacion('✅ PDF generado', 'success');
    }
}

// ============================================================
// 2. FUNCIÓN AUXILIAR PARA CARTÓN
// ============================================================

function calcularPesoNetoCarton(row) {
    const carton = parseNumber(row?.carton || 0);
    const archivo = parseNumber(row?.archivo || 0);
    const descuento = parseNumber(row?.descuento || 0);
    const pesoBruto = carton + archivo;
    const factor = 1 - (descuento / 100);
    return pesoBruto * factor;
}

// ============================================================
// 3. INSTANCIAS POR DEPARTAMENTO
// ============================================================

const PlasticoModule = new ProduccionModule('plastico');
const PeliculaModule = new ProduccionModule('pelicula');
const CartonNacionalModule = new ProduccionModule('carton-nacional');
const CartonImportadoModule = new ProduccionModule('carton-importado');

const MODULES_MAP = {
    'plastico': PlasticoModule,
    'pelicula': PeliculaModule,
    'carton-nacional': CartonNacionalModule,
    'carton-importado': CartonImportadoModule
};

// ============================================================
// 4. FUNCIONES GLOBALES PARA BOTÓN FLOTANTE
// ============================================================

function actualizarContadorTelegram() {
    const badge = document.getElementById('telegram-pending-count');
    const fab = document.getElementById('telegram-fab');
    if (!badge || !fab) return;

    let total = 0;
    Object.keys(MODULES_MAP).forEach(key => {
        const mod = MODULES_MAP[key];
        if (mod && mod._pendientes) {
            total += mod._pendientes.length;
        }
    });

    if (total > 0) {
        badge.textContent = total;
        badge.style.display = 'flex';
        fab.classList.add('has-pending');
        fab.querySelector('.tooltip').textContent = `Enviar ${total} pendiente(s) a Telegram`;
    } else {
        badge.style.display = 'none';
        fab.classList.remove('has-pending');
        fab.querySelector('.tooltip').textContent = 'Enviar pendientes a Telegram';
    }
}

function enviarTodosPendientesTelegram() {
    let totalEnviados = 0;
    const fab = document.getElementById('telegram-fab');
    const btn = fab ? fab.querySelector('i') : null;
    
    if (btn) {
        btn.className = 'fa-solid fa-spinner fa-spin';
        btn.style.fontSize = '1.8rem';
    }

    Object.keys(MODULES_MAP).forEach(key => {
        const mod = MODULES_MAP[key];
        if (mod && mod._pendientes && mod._pendientes.length > 0) {
            const enviados = mod.enviarPendientes();
            totalEnviados += enviados;
        }
    });

    if (btn) {
        btn.className = 'fa-brands fa-telegram';
        btn.style.fontSize = '';
    }

    if (totalEnviados > 0) {
        mostrarNotificacion(`✅ ${totalEnviados} mensaje(s) enviados a Telegram`, 'success');
    } else {
        mostrarNotificacion('ℹ️ No hay pendientes para enviar', 'info');
    }

    actualizarContadorTelegram();
}

// ============================================================
// 5. FUNCIONES DE WRAPPER PARA EXPORTAR
// ============================================================

function renderRecepcion(depto) {
    const mod = MODULES_MAP[depto];
    if (mod) mod.renderReception();
}

function renderDespacho(depto) {
    const mod = MODULES_MAP[depto];
    if (mod) mod.renderDispatch();
}

function addReceptionRow(depto) {
    const mod = MODULES_MAP[depto];
    if (mod) mod.addReceptionRow();
}

function addDispatchRow(depto) {
    const mod = MODULES_MAP[depto];
    if (mod) mod.addDispatchRow();
}

function deleteReceptionRow(depto, id) {
    const mod = MODULES_MAP[depto];
    if (mod) mod.deleteReception(id);
}

function deleteDispatchRow(depto, id) {
    const mod = MODULES_MAP[depto];
    if (mod) mod.deleteDispatch(id);
}

function exportarPDFProduccion(depto) {
    const mod = MODULES_MAP[depto];
    if (mod) mod.exportarPDF();
}

function guardarNominaProduccion(depto) {
    const mod = MODULES_MAP[depto];
    if (mod) mod.guardarNomina();
}

function actualizarPrecioKg(depto) {
    const input = document.getElementById(`${depto}-precio-kg`);
    if (!input) return;
    const valor = parseNumber(input.value);
    const config = getConfig();
    const keyMap = {
        'plastico': 'precioKiloPlastico',
        'pelicula': 'precioKiloPelicula',
        'carton-nacional': 'precioKiloCartonNacional',
        'carton-importado': 'precioKiloCartonImportado'
    };
    const key = keyMap[depto];
    if (key) {
        if (!config.precios) config.precios = {};
        config.precios[key] = valor;
        guardarConfig(config);
        mostrarNotificacion(`✅ Precio de ${depto} actualizado a ${formatMoney(valor)}`, 'success');
    }
}

function llenarSelectTrabajadores(depto) {
    const select = document.getElementById(`${depto}-filtro-trabajador`);
    if (!select) return;
    const empleados = getEmpleadosByDepartamento(depto).filter(e => e.estado === 'activo');
    const currentVal = select.value;
    select.innerHTML = '<option value="all">Todos</option>';
    empleados.forEach(e => {
        const opt = document.createElement('option');
        opt.value = e.id;
        opt.textContent = (e.nombres || '') + ' ' + (e.apellidos || '');
        select.appendChild(opt);
    });
    if (currentVal && empleados.some(e => e.id === currentVal)) {
        select.value = currentVal;
    }
}

// ============================================================
// 6. INICIALIZACIÓN
// ============================================================

function inicializarDepartamentos() {
    console.log('[Departamentos] Inicializando módulos con botón flotante (notificaciones solo en consola)...');
    const deptos = ['plastico', 'pelicula', 'carton-nacional', 'carton-importado'];
    deptos.forEach(d => {
        const input = document.getElementById(`${d}-precio-kg`);
        if (input) {
            const config = getConfig();
            const keyMap = {
                'plastico': 'precioKiloPlastico',
                'pelicula': 'precioKiloPelicula',
                'carton-nacional': 'precioKiloCartonNacional',
                'carton-importado': 'precioKiloCartonImportado'
            };
            const key = keyMap[d];
            if (key && config.precios) {
                input.value = config.precios[key] || 0.50;
            }
        }
        llenarSelectTrabajadores(d);
        renderRecepcion(d);
        renderDespacho(d);
        const mod = MODULES_MAP[d];
        if (mod) mod.actualizarStockYBalance();
    });
    
    const fab = document.getElementById('telegram-fab');
    if (fab) {
        // Eliminar listeners anteriores para evitar duplicados
        const newFab = fab.cloneNode(true);
        fab.parentNode.replaceChild(newFab, fab);
        newFab.addEventListener('click', enviarTodosPendientesTelegram);
        newFab.querySelector('.tooltip').textContent = 'Enviar pendientes a Telegram';
        document.getElementById('telegram-fab') || console.warn('FAB no encontrado');
    }
    
    // Inicializar contador
    setTimeout(actualizarContadorTelegram, 100);
    console.log('[Departamentos] Inicialización completada.');
}

// ============================================================
// 7. EXPORTAR AL ÁMBITO GLOBAL
// ============================================================

window.renderRecepcion = renderRecepcion;
window.renderDespacho = renderDespacho;
window.addReceptionRow = addReceptionRow;
window.addDispatchRow = addDispatchRow;
window.deleteReceptionRow = deleteReceptionRow;
window.deleteDispatchRow = deleteDispatchRow;
window.exportarPDFProduccion = exportarPDFProduccion;
window.guardarNominaProduccion = guardarNominaProduccion;
window.actualizarPrecioKg = actualizarPrecioKg;
window.llenarSelectTrabajadores = llenarSelectTrabajadores;
window.inicializarDepartamentos = inicializarDepartamentos;
window.actualizarContadorTelegram = actualizarContadorTelegram;
window.enviarTodosPendientesTelegram = enviarTodosPendientesTelegram;

window.PlasticoModule = PlasticoModule;
window.PeliculaModule = PeliculaModule;
window.CartonNacionalModule = CartonNacionalModule;
window.CartonImportadoModule = CartonImportadoModule;

// ============================================================
// 8. INICIALIZACIÓN AUTOMÁTICA
// ============================================================

document.addEventListener('DOMContentLoaded', function() {
    setTimeout(inicializarDepartamentos, 300);
});

console.log('[Departamentos.js] Cargado con botón flotante y logs en consola (versión corregida).');