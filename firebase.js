/**
 * ============================================================
 * FIREBASE.JS – CONFIGURACIÓN Y CONEXIÓN A FIRESTORE
 * ============================================================
 */

'use strict';

// ============================================================
// 1. CONFIGURACIÓN DE FIREBASE
// ============================================================

const firebaseConfig = {
    apiKey: "AIzaSyCv_HPYQWkX4OnjSnOrMkkDPh_qLPaoGMQ",
    authDomain: "sistema-industrial-6a3c7.firebaseapp.com",
    projectId: "sistema-industrial-6a3c7",
    storageBucket: "sistema-industrial-6a3c7.firebasestorage.app",
    messagingSenderId: "691693965328",
    appId: "1:691693965328:web:6dcc7f90bdb0396d4a3a95"
};

// ============================================================
// 2. INICIALIZAR FIREBASE (CON VERIFICACIÓN)
// ============================================================

console.log('[Firebase] 🔧 Inicializando...');

// Verificar que firebase esté disponible
if (typeof firebase === 'undefined') {
    console.error('[Firebase] ❌ firebase NO está definido');
    console.error('[Firebase] ⚠️ Los SDKs no se cargaron correctamente');
    console.error('[Firebase] 📌 Verifica que index.html tenga:');
    console.error('   <script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js"></script>');
    console.error('   <script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore-compat.js"></script>');
}

// Inicializar Firebase
let app = null;
try {
    // Intentar obtener app existente
    app = firebase.app();
    console.log('[Firebase] ✅ App existente encontrada');
} catch(e) {
    try {
        // Crear nueva app
        app = firebase.initializeApp(firebaseConfig);
        console.log('[Firebase] ✅ Nueva app inicializada');
    } catch(e2) {
        console.error('[Firebase] ❌ Error inicializando:', e2.message);
    }
}

// ============================================================
// 3. OBTENER INSTANCIAS
// ============================================================

let db = null;
let auth = null;

if (app) {
    try {
        db = firebase.firestore(app);
        console.log('[Firebase] ✅ Firestore inicializado');
    } catch(e) {
        console.error('[Firebase] ❌ Error en Firestore:', e.message);
    }
    
    try {
        auth = firebase.auth(app);
        console.log('[Firebase] ✅ Auth inicializado');
    } catch(e) {
        console.error('[Firebase] ❌ Error en Auth:', e.message);
    }
}

// ============================================================
// 4. FUNCIONES CRUD
// ============================================================

async function guardar(coleccion, id, datos) {
    if (!db) {
        console.error('[Firebase] ❌ Database no disponible');
        return null;
    }
    try {
        const ref = db.collection(coleccion).doc(id || undefined);
        const cleanData = JSON.parse(JSON.stringify(datos));
        cleanData._updatedAt = new Date().toISOString();
        await ref.set(cleanData, { merge: true });
        console.log(`[Firebase] ✅ Guardado: ${coleccion}/${ref.id}`);
        return ref.id;
    } catch(e) {
        console.error(`[Firebase] ❌ Error guardando ${coleccion}:`, e.message);
        return null;
    }
}

async function obtenerTodos(coleccion) {
    if (!db) return [];
    try {
        const snapshot = await db.collection(coleccion).get();
        const results = [];
        snapshot.forEach(doc => results.push({ id: doc.id, ...doc.data() }));
        return results;
    } catch(e) {
        console.error(`[Firebase] ❌ Error leyendo ${coleccion}:`, e.message);
        return [];
    }
}

async function obtener(coleccion, id) {
    if (!db) return null;
    try {
        const doc = await db.collection(coleccion).doc(id).get();
        return doc.exists ? { id: doc.id, ...doc.data() } : null;
    } catch(e) {
        console.error(`[Firebase] ❌ Error leyendo ${coleccion}/${id}:`, e.message);
        return null;
    }
}

async function eliminar(coleccion, id) {
    if (!db) return false;
    try {
        await db.collection(coleccion).doc(id).delete();
        return true;
    } catch(e) {
        console.error(`[Firebase] ❌ Error eliminando ${coleccion}/${id}:`, e.message);
        return false;
    }
}

// ============================================================
// 5. FUNCIONES ESPECÍFICAS
// ============================================================

const COLECCIONES = {
    CONFIG: 'config',
    EMPLEADOS: 'empleados',
    VEHICULOS: 'vehiculos',
    VIAJES: 'viajes',
    MANTENIMIENTOS: 'mantenimientos',
    CLIENTES: 'clientes',
    NOMINAS: 'nominas',
    KILOS: 'kilos'
};

// Config
async function guardarConfig(config) { return guardar(COLECCIONES.CONFIG, 'main', config); }
async function obtenerConfig() { return await obtener(COLECCIONES.CONFIG, 'main') || {}; }

// Empleados
async function guardarEmpleados(empleados) {
    for (const emp of empleados) {
        await guardar(COLECCIONES.EMPLEADOS, emp.id, emp);
    }
}
async function obtenerEmpleados() { return await obtenerTodos(COLECCIONES.EMPLEADOS); }

// Vehículos
async function guardarVehiculos(vehiculos) {
    for (const v of vehiculos) {
        await guardar(COLECCIONES.VEHICULOS, v.id, v);
    }
}
async function obtenerVehiculos() { return await obtenerTodos(COLECCIONES.VEHICULOS); }

// Viajes
async function guardarViajes(viajes) {
    for (const v of viajes) {
        await guardar(COLECCIONES.VIAJES, v.id, v);
    }
}
async function obtenerViajes() { return await obtenerTodos(COLECCIONES.VIAJES); }

// Mantenimientos
async function guardarMantenimientos(mantenimientos) {
    for (const m of mantenimientos) {
        await guardar(COLECCIONES.MANTENIMIENTOS, m.id, m);
    }
}
async function obtenerMantenimientos() { return await obtenerTodos(COLECCIONES.MANTENIMIENTOS); }

// Clientes
async function guardarClientes(clientes) {
    for (const c of clientes) {
        await guardar(COLECCIONES.CLIENTES, c.id, c);
    }
}
async function obtenerClientes() { return await obtenerTodos(COLECCIONES.CLIENTES); }

// Nóminas
async function guardarNominas(nominas) {
    for (const n of nominas) {
        await guardar(COLECCIONES.NOMINAS, n.id, n);
    }
}
async function obtenerNominas() { return await obtenerTodos(COLECCIONES.NOMINAS); }

// Producción - Recepción
async function guardarRecepcion(departamento, datos) {
    const coleccion = `produccion_recepcion_${departamento}`;
    if (Array.isArray(datos)) {
        for (const item of datos) {
            await guardar(coleccion, item.id, item);
        }
    } else {
        await guardar(coleccion, datos.id, datos);
    }
}
async function obtenerRecepcion(departamento) {
    return await obtenerTodos(`produccion_recepcion_${departamento}`);
}

// Producción - Despacho
async function guardarDespacho(departamento, datos) {
    const coleccion = `produccion_despacho_${departamento}`;
    if (Array.isArray(datos)) {
        for (const item of datos) {
            await guardar(coleccion, item.id, item);
        }
    } else {
        await guardar(coleccion, datos.id, datos);
    }
}
async function obtenerDespacho(departamento) {
    return await obtenerTodos(`produccion_despacho_${departamento}`);
}

// Kilos
async function guardarKilos(kilosData) {
    for (const [key, value] of Object.entries(kilosData)) {
        await guardar(COLECCIONES.KILOS, key, { key, value });
    }
}
async function obtenerKilos() {
    const data = await obtenerTodos(COLECCIONES.KILOS);
    const result = {};
    data.forEach(item => {
        if (item.key && item.value !== undefined) {
            result[item.key] = item.value;
        }
    });
    return result;
}

// ============================================================
// 6. SINCRONIZACIÓN
// ============================================================

let sincronizando = false;

async function sincronizarTodo() {
    if (sincronizando) {
        console.log('[Firebase] ⏳ Sincronización en curso...');
        return;
    }
    
    if (!db) {
        console.error('[Firebase] ❌ Database no disponible');
        return;
    }
    
    sincronizando = true;
    console.log('[Firebase] 🔄 Sincronizando datos...');
    
    try {
        const appData = window.appData || {};
        let contador = 0;
        
        if (appData.config) {
            await guardarConfig(appData.config);
            contador++;
        }
        
        if (appData.empleados?.length) {
            await guardarEmpleados(appData.empleados);
            contador++;
        }
        
        if (appData.vehiculos?.length) {
            await guardarVehiculos(appData.vehiculos);
            contador++;
        }
        
        if (appData.viajes?.length) {
            await guardarViajes(appData.viajes);
            contador++;
        }
        
        if (appData.mantenimientos?.length) {
            await guardarMantenimientos(appData.mantenimientos);
            contador++;
        }
        
        if (appData.clientes?.length) {
            await guardarClientes(appData.clientes);
            contador++;
        }
        
        if (appData.nominas?.length) {
            await guardarNominas(appData.nominas);
            contador++;
        }
        
        const deptos = ['plastico', 'pelicula', 'carton-nacional', 'carton-importado'];
        for (const depto of deptos) {
            if (appData.produccion?.reception?.[depto]?.length) {
                await guardarRecepcion(depto, appData.produccion.reception[depto]);
                contador++;
            }
            if (appData.produccion?.dispatch?.[depto]?.length) {
                await guardarDespacho(depto, appData.produccion.dispatch[depto]);
                contador++;
            }
        }
        
        console.log(`[Firebase] ✅ Sincronización completada (${contador} colecciones)`);
        if (typeof mostrarNotificacion === 'function') {
            mostrarNotificacion('✅ Datos sincronizados con Firebase', 'success');
        }
    } catch(e) {
        console.error('[Firebase] ❌ Error en sincronización:', e);
        if (typeof mostrarNotificacion === 'function') {
            mostrarNotificacion('❌ Error al sincronizar con Firebase', 'danger');
        }
    } finally {
        sincronizando = false;
    }
}

// ============================================================
// 7. EXPORTAR
// ============================================================

window.firebase = {
    guardarConfig,
    obtenerConfig,
    guardarEmpleados,
    obtenerEmpleados,
    guardarVehiculos,
    obtenerVehiculos,
    guardarViajes,
    obtenerViajes,
    guardarMantenimientos,
    obtenerMantenimientos,
    guardarClientes,
    obtenerClientes,
    guardarNominas,
    obtenerNominas,
    guardarRecepcion,
    obtenerRecepcion,
    guardarDespacho,
    obtenerDespacho,
    guardarKilos,
    obtenerKilos,
    sincronizarTodo,
    db: () => db,
    auth: () => auth,
    app: () => app
};

// ============================================================
// 8. VERIFICACIÓN FINAL
// ============================================================

console.log('[Firebase.js] ✅ Cargado');
console.log(`[Firebase] 📌 Firestore: ${db ? '✅ Disponible' : '❌ No disponible'}`);
console.log(`[Firebase] 📌 Auth: ${auth ? '✅ Disponible' : '❌ No disponible'}`);

// Intentar sincronizar automáticamente después de 3 segundos
setTimeout(() => {
    if (db && typeof window.firebase !== 'undefined') {
        console.log('[Firebase] 🔄 Sincronizando automáticamente...');
        sincronizarTodo();
    }
}, 3000);