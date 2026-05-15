// =============================================
// CAPA DE DATOS — API MySQL (reemplaza localStorage)
// =============================================
// Ruta de la API (misma carpeta que index.html)
const API = 'api.php';

// Variables globales — se cargan desde el servidor al iniciar
let alumnos = [];
let instructores = [];
let fotoBase64 = "";
let fotoInstructorBase64 = "";
let filtroActual = "Todos"; 
let filtroAsistencia = "Todos";
let busquedaAlumnos = "";
let busquedaExamenes = "";
let busquedaAsistencia = "";

// Indicador visual de carga/guardado
function mostrarGuardando(msg) {
    let el = document.getElementById('_guardando_indicator');
    if (!el) {
        el = document.createElement('div');
        el.id = '_guardando_indicator';
        el.style.cssText = 'position:fixed;bottom:14px;right:14px;background:#1a3a1a;color:#2ecc71;border:1px solid #2ecc71;border-radius:8px;padding:8px 16px;font-size:12px;font-weight:bold;z-index:9999;transition:opacity 0.4s;';
        document.body.appendChild(el);
    }
    el.textContent = msg || '💾 Guardando...';
    el.style.opacity = '1';
}
function ocultarGuardando(msg) {
    const el = document.getElementById('_guardando_indicator');
    if (!el) return;
    if (msg) { el.textContent = msg; el.style.background = '#1a2a3a'; el.style.color = '#7eb8f7'; el.style.borderColor = '#7eb8f7'; }
    setTimeout(() => { el.style.opacity = '0'; }, msg ? 1800 : 800);
}

// ---- Funciones base de la API ----

async function apiGet(recurso, params) {
    const url = API + '?recurso=' + recurso + (params ? '&' + params : '');
    const resp = await fetch(url);
    if (!resp.ok) throw new Error('Error HTTP ' + resp.status);
    return resp.json();
}

async function apiPost(recurso, datos) {
    const resp = await fetch(API + '?recurso=' + recurso, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
    });
    if (!resp.ok) throw new Error('Error HTTP ' + resp.status);
    return resp.json();
}

async function apiPut(recurso, datos) {
    const resp = await fetch(API + '?recurso=' + recurso, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
    });
    if (!resp.ok) throw new Error('Error HTTP ' + resp.status);
    return resp.json();
}

async function apiDelete(recurso, id) {
    const resp = await fetch(API + '?recurso=' + recurso + '&id=' + id, {
        method: 'DELETE'
    });
    if (!resp.ok) throw new Error('Error HTTP ' + resp.status);
    return resp.json();
}

// ---- Guardar alumno (crear o actualizar) ----
async function guardarAlumnoEnBD(alumno) {
    // Siempre actualizar localStorage como respaldo instantáneo
    const idx = alumnos.findIndex(a => a.id === alumno.id);
    if (idx !== -1) alumnos[idx] = alumno;
    localStorage.setItem('DolloProData', JSON.stringify(alumnos));

    mostrarGuardando();
    try {
        await apiPost('alumnos', alumno);
        ocultarGuardando('✅ Guardado');
    } catch(e) {
        ocultarGuardando('💾 Guardado local');
        console.warn('BD no disponible, datos guardados en localStorage:', e);
    }
}

// ---- Eliminar alumno de BD ----
async function eliminarAlumnoDeBD(id) {
    localStorage.setItem('DolloProData', JSON.stringify(alumnos));
    try {
        await apiDelete('alumnos', id);
    } catch(e) {
        console.warn('Eliminado localmente:', e);
    }
}

// ---- Guardar instructor ----
async function guardarInstructorEnBD(instructor) {
    localStorage.setItem('DolloInstructores', JSON.stringify(instructores));
    mostrarGuardando();
    try {
        await apiPost('instructores', instructor);
        ocultarGuardando('✅ Guardado');
    } catch(e) {
        ocultarGuardando('💾 Guardado local');
        console.warn('BD no disponible, instructor guardado localmente:', e);
    }
}

// ---- Eliminar instructor ----
async function eliminarInstructorDeBD(id) {
    localStorage.setItem('DolloInstructores', JSON.stringify(instructores));
    try {
        await apiDelete('instructores', id);
    } catch(e) {
        console.warn('Eliminado localmente:', e);
    }
}

// ---- Guardar config dojo ----
async function guardarConfigDojoEnBD(config) {
    localStorage.setItem('DolloDojoConfig', JSON.stringify(config));
    try {
        await apiPost('config_dojo', config);
    } catch(e) {
        console.warn('Config guardada localmente:', e);
    }
}

// ---- Cargar todos los datos al iniciar ----
async function cargarDatosIniciales() {
    const loader = document.getElementById('_loader_inicial');
    try {
        // Cargar en paralelo desde la BD
        const [alumnosData, instructoresData, configData] = await Promise.all([
            apiGet('alumnos'),
            apiGet('instructores'),
            apiGet('config_dojo')
        ]);
        alumnos      = Array.isArray(alumnosData)      ? alumnosData      : [];
        instructores = Array.isArray(instructoresData) ? instructoresData : [];

        // Aplicar config dojo si existe
        if (configData && (configData.nombreDojo || configData.logoDojo)) {
            renderizarSidebarDojo(
                configData.nombreDojo || 'DOJO SAMURAI OLMUÉ JKA',
                configData.logoDojo  || 'DOJO SAMURAI OLMUE.png'
            );
            sincronizarTopbarMobil(configData.nombreDojo, configData.logoDojo);
        }

        if (loader) loader.remove();
        mostrar('dashboard');

    } catch(e) {
        // ── Fallback: si la BD no responde, usar localStorage ──────────────
        console.warn('BD no disponible, usando localStorage como respaldo:', e);
        alumnos      = JSON.parse(localStorage.getItem('DolloProData')    || '[]');
        instructores = JSON.parse(localStorage.getItem('DolloInstructores')|| '[]');
        const cfgLocal = JSON.parse(localStorage.getItem('DolloDojoConfig') || '{}');
        if (cfgLocal.nombreDojo || cfgLocal.logoDojo) {
            renderizarSidebarDojo(
                cfgLocal.nombreDojo || 'DOJO SAMURAI OLMUÉ JKA',
                cfgLocal.logoDojo   || 'DOJO SAMURAI OLMUE.png'
            );
            sincronizarTopbarMobil(cfgLocal.nombreDojo, cfgLocal.logoDojo);
        }
        if (loader) {
            // Mostrar aviso no bloqueante y continuar
            const aviso = document.createElement('div');
            aviso.style.cssText = 'position:fixed;top:0;left:0;right:0;background:#5c3000;color:#f0a050;font-size:12px;text-align:center;padding:8px;z-index:9999;';
            aviso.innerHTML = '⚠️ Modo sin conexión — configura config.php para sincronizar datos entre dispositivos. <button onclick="this.parentNode.remove()" style="background:none;border:none;color:#f0a050;cursor:pointer;font-weight:bold;">✕</button>';
            document.body.appendChild(aviso);
            loader.remove();
        }
        mostrar('dashboard');
    }
}

// ---- Herramienta de migración desde localStorage ----
// Si el usuario tenía datos en localStorage, los migra a la BD una sola vez.
async function migrarDesdeLocalStorage() {
    const datosLocales   = localStorage.getItem('DolloProData');
    const instLocales    = localStorage.getItem('DolloInstructores');
    const configLocal    = localStorage.getItem('DolloDojoConfig');
    const yaMigrado      = localStorage.getItem('_dollo_migrado_v1');

    if (yaMigrado || (!datosLocales && !instLocales)) return; // Nada que migrar

    const aLS  = datosLocales ? JSON.parse(datosLocales) : [];
    const iLS  = instLocales  ? JSON.parse(instLocales)  : [];
    const cLS  = configLocal  ? JSON.parse(configLocal)  : {};

    if (aLS.length === 0 && iLS.length === 0) {
        localStorage.setItem('_dollo_migrado_v1', '1');
        return;
    }

    mostrarGuardando('🔄 Migrando datos locales al servidor...');
    try {
        await fetch(API + '?recurso=sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ alumnos: aLS, instructores: iLS, config: cLS })
        });
        localStorage.setItem('_dollo_migrado_v1', '1');
        ocultarGuardando('✅ Datos migrados al servidor');
        // Recargar desde BD
        await cargarDatosIniciales();
    } catch(e) {
        console.error('Error en migración:', e);
        ocultarGuardando('⚠️ Error en migración');
    }
}

// 1. TABLA DE PROGRESIÓN MATEMÁTICA (Basada en meses de 30 días)
const tablaClasesPorMes = {
    1: 8,   // 30 días
    2: 16,  // 60 días
    3: 26,  // 90 días
    4: 34,  // 120 días
    5: 42,  // 150 días
    6: 50,  // 180 días
    7: 60,  // 210 días
    8: 68,  // 240 días
    9: 76,  // 270 días
    10: 86, // 300 días
    11: 94, // 330 días
    12: 104 // 360 días
};

// 2. ESCALA DE PRIORIDAD PARA ORDENAR (Del más bajo al más alto)
const prioridadGrados = {
    "10° Kyu": 1,
    "9° Kuy": 2,
    "8° Kyu": 3,
    "7° Kyu": 4,
    "6° Kyu": 5,
    "5° Kyu": 6,
    "4° Kyu": 7,
    "3° Kyu": 8,
    "2° Kyu": 9,
    "1° Kyu": 10,
    "1° Dan": 11,
    "2° Dan": 12,
    "3° Dan": 13,
    "4° Dan": 14,
    "5° Dan": 15
};

// =============================================
// HELPER: MARCADO HOY (verde hasta las 00:00)
// =============================================

function claveHoyLocal() {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth()+1).padStart(2,'0')}-${String(hoy.getDate()).padStart(2,'0')}`;
}

function contarMarcadosHoy(alumnoId) {
    const clave = `marcadoHoy_${alumnoId}`;
    const datos = JSON.parse(localStorage.getItem(clave) || 'null');
    if (!datos || datos.fecha !== claveHoyLocal()) return 0;
    return datos.count || 0;
}

function registrarMarcadoHoy(alumnoId) {
    const clave = `marcadoHoy_${alumnoId}`;
    const hoyStr = claveHoyLocal();
    const datos = JSON.parse(localStorage.getItem(clave) || 'null');
    let count = 0;
    if (datos && datos.fecha === hoyStr) {
        count = datos.count || 0;
    }
    count++;
    localStorage.setItem(clave, JSON.stringify({ fecha: hoyStr, count }));
    return count;
}

function aplicarEstadoBotonHoy(btn, alumnoId) {
    const count = contarMarcadosHoy(alumnoId);
    if (count > 0) {
        btn.classList.add('btn-marcado-hoy');
        btn.title = `Marcado ${count} vez${count > 1 ? 'es' : ''} hoy`;
    } else {
        btn.classList.remove('btn-marcado-hoy');
        btn.title = '';
    }
}

// =============================================

function obtenerColorCinturon(grado) {
    if (!grado) return "#555";
    const g = grado.toLowerCase();
    if (g.includes("dan") || g.includes("negro")) return "#000000"; 
    if (g.includes("10° kyu") || (g.includes("blanco") && !g.includes("amarillo"))) return "#ffffff";
    if (g.includes("9° kuy") || g.includes("blanco/amarillo")) return "linear-gradient(180deg, #ffffff 50%, #ffff00 50%)";
    if (g.includes("8° kyu") || g.includes("amarillo")) return "#fff700"; 
    if (g.includes("7° kyu") || g.includes("naranjo") || g.includes("naranja")) return "#ff7700"; 
    if (g.includes("6° kyu") || g.includes("verde")) return "#008000"; 
    if (g.includes("5° kyu") || g.includes("azul")) return "#0000ff"; 
    if (g.includes("4° kyu") || g.includes("purpura") || g.includes("púrpura")) return "#800080"; 
    if (g.includes("3° kyu") || g.includes("2° kyu") || g.includes("1° kyu") || g.includes("café") || g.includes("kafé")) return "#8b4513"; 
    return "#555";
}

function obtenerClasesSugeridas(grado) {
    if (!grado) return null;
    const g = grado.toLowerCase();
    if (g.includes("dan") || g.includes("negro")) return "CONSULTAR CON INSTRUCTOR A CARGO";

    const tiemposKyu = {
        "10°": 2, "9°": 2, "8°": 3, "7°": 4, "6°": 4,
        "5°": 7, "4°": 7, "3°": 8, "2°": 8, "1°": 12
    };

    let mesesNecesarios = -1;
    for (let num in tiemposKyu) {
        if (g.includes(num)) {
            mesesNecesarios = tiemposKyu[num];
            break;
        }
    }
    if (mesesNecesarios === -1) return "SIN DATOS REGISTRADOS";
    const clasesRequeridas = tablaClasesPorMes[mesesNecesarios];
    return `Sugerido: ${clasesRequeridas} clases (${mesesNecesarios * 30} días)`;
}

// Devuelve el color CSS legible para mostrar texto del grado (nunca blanco puro)
function obtenerColorTextoGrado(grado) {
    if (!grado) return "#aaa";
    const g = grado.toLowerCase();
    if (g.includes("dan") || g.includes("negro")) return "#c8c8c8";
    if (g.includes("10° kyu") || (g.includes("blanco") && !g.includes("amarillo"))) return "#cccccc";
    if (g.includes("9° kuy") || g.includes("blanco/amarillo")) return "#ffd700";
    if (g.includes("8° kyu") || g.includes("amarillo")) return "#f1c40f";
    if (g.includes("7° kyu") || g.includes("naranjo") || g.includes("naranja")) return "#e67e22";
    if (g.includes("6° kyu") || g.includes("verde")) return "#27ae60";
    if (g.includes("5° kyu") || g.includes("azul")) return "#3498db";
    if (g.includes("4° kyu") || g.includes("purpura") || g.includes("púrpura")) return "#9b59b6";
    if (g.includes("3° kyu") || g.includes("2° kyu") || g.includes("1° kyu") || g.includes("café") || g.includes("kafé")) return "#c0782a";
    return "#aaa";
}

// Renderiza grado con un punto de color del cinturón al lado del color entre paréntesis
function renderGradoConIndicador(grado) {
    if (!grado) return grado;
    const colorCinto = obtenerColorCinturon(grado);
    const colorTexto = obtenerColorTextoGrado(grado);
    // El punto puede ser un gradiente lineal sólo para blanco/amarillo
    let puntoStyle = '';
    if (colorCinto.includes('linear-gradient')) {
        puntoStyle = `background:${colorCinto}; width:10px; height:10px; border-radius:50%; display:inline-block; border:1px solid #666; vertical-align:middle; margin-right:4px; flex-shrink:0;`;
    } else if (colorCinto === '#000000') {
        // Negro: mostrar punto negro con borde para que sea visible
        puntoStyle = `background:#111; width:10px; height:10px; border-radius:50%; display:inline-block; border:2px solid #888; vertical-align:middle; margin-right:4px; flex-shrink:0;`;
    } else {
        puntoStyle = `background:${colorCinto}; width:10px; height:10px; border-radius:50%; display:inline-block; border:1px solid #666; vertical-align:middle; margin-right:4px; flex-shrink:0;`;
    }
    return grado.replace(/\(([^)]+)\)/, `(<span style="display:inline-flex; align-items:center; vertical-align:middle;"><span style="${puntoStyle}"></span><span style="color:${colorTexto}; font-weight:bold;">$1</span></span>)`);
}

// Devuelve los meses mínimos requeridos en el grado actual
function obtenerMesesMinimoGrado(grado) {
    if (!grado) return 0;
    const g = grado.toLowerCase();
    if (g.includes("dan") || g.includes("negro")) return 0; // consultar instructor
    const tiemposKyu = {
        "10°": 2, "9°": 2, "8°": 3, "7°": 4, "6°": 4,
        "5°": 7, "4°": 7, "3°": 8, "2°": 8, "1°": 12
    };
    for (let num in tiemposKyu) {
        if (g.includes(num)) return tiemposKyu[num];
    }
    return 0;
}

// Calcula cuántos meses lleva el alumno en su grado actual (desde el último examen)
function mesesEnGradoActual(alumno) {
    const fechaBase = alumno.fechaExamen || alumno.fechaIngreso || new Date(alumno.id).toISOString();
    const inicio = new Date(fechaBase);
    const hoy = new Date();
    if (isNaN(inicio.getTime())) return 0;
    const meses = (hoy.getFullYear() - inicio.getFullYear()) * 12 + (hoy.getMonth() - inicio.getMonth());
    return Math.max(0, meses);
}

// Calcula el porcentaje de progreso considerando AMBAS condiciones: clases y tiempo mínimo
function calcularProgresoExamen(alumno) {
    const sugerenciaTexto = obtenerClasesSugeridas(alumno.grado);
    let clasesSugeridas = 0;
    if (sugerenciaTexto && sugerenciaTexto !== 'CONSULTAR CON INSTRUCTOR A CARGO' && sugerenciaTexto !== 'SIN DATOS REGISTRADOS') {
        const match = sugerenciaTexto.match(/\d+/);
        if (match) clasesSugeridas = parseInt(match[0]);
    }
    const mesesMinimos = obtenerMesesMinimoGrado(alumno.grado);
    const clasesRealizadas = alumno.clasesDesdeExamen || 0;
    const mesesActuales = mesesEnGradoActual(alumno);

    // Porcentaje de clases
    const pctClases = clasesSugeridas > 0 ? Math.min(100, Math.round((clasesRealizadas / clasesSugeridas) * 100)) : 0;
    // Porcentaje de tiempo
    const pctTiempo = mesesMinimos > 0 ? Math.min(100, Math.round((mesesActuales / mesesMinimos) * 100)) : 100;
    // El progreso real es el mínimo de ambos (el factor más restrictivo)
    const pctReal = Math.min(pctClases, pctTiempo);

    const listo = pctClases >= 100 && pctTiempo >= 100;
    const colorBarra = listo ? '#2ecc71' : (pctReal >= 50 ? '#f1c40f' : '#e74c3c');

    return { clasesSugeridas, clasesRealizadas, mesesMinimos, mesesActuales, pctClases, pctTiempo, pctReal, colorBarra, listo };
}


function generarOpcionesGrados(gradoActual) {
    const grados = [
        "10° Kyu (Blanco)", "9° Kuy (Blanco/Amarillo)", "8° Kyu (Amarillo)", 
        "7° Kyu (Naranjo)", "6° Kyu (Verde)", "5° Kyu (Azul)", 
        "4° Kyu (Purpura)", "3° Kyu (Café)", "2° Kyu (Café)", "1° Kyu (Café)",
        "1° Dan (Negro)", "2° Dan (Negro)", "3° Dan (Negro)", "4° Dan (Negro)", 
        "5° Dan (Negro)", "6° Dan (Negro)", "7° Dan (Negro)", "8° Dan (Negro)", 
        "9° Dan (Negro)", "10° Dan (Negro)"
    ];
    return grados.map(g => `<option value="${g}" ${gradoActual === g ? 'selected' : ''}>${g}</option>`).join('');
}

function calcularEstadoPago(alumno) {
    const inicio = new Date(alumno.fechaIngreso || alumno.id);
    const hoy = new Date();
    const mesesTranscurridos = (hoy.getFullYear() - inicio.getFullYear()) * 12 + (hoy.getMonth() - inicio.getMonth()) + 1;
    // Solo contar pagos de mensualidad (tipo 'mensualidad' o sin tipo, por compatibilidad histórica)
    const pagosMensualidad = (alumno.pagos && Array.isArray(alumno.pagos))
        ? alumno.pagos.filter(p => !p.tipo || p.tipo === 'mensualidad')
        : [];
    const totalPagos = pagosMensualidad.length;

    if (totalPagos > mesesTranscurridos) {
        // Pagos adelantados
        const diasAFavor = (totalPagos - mesesTranscurridos) * 30;
        return { color: "#1565c0", texto: "Adelantado", alDia: true, diasAtraso: 0, diasAFavor: diasAFavor, adelantado: true };
    } else if (totalPagos === mesesTranscurridos) {
        return { color: "#2ecc71", texto: "Al día", alDia: true, diasAtraso: 0, diasAFavor: 0, adelantado: false };
    } else {
        const mesesAtraso = mesesTranscurridos - totalPagos;
        const fechaDebioPagar = new Date(inicio);
        fechaDebioPagar.setMonth(inicio.getMonth() + totalPagos);
        const diferenciaMilisegundos = hoy - fechaDebioPagar;
        const diasAtraso = Math.floor(diferenciaMilisegundos / (1000 * 60 * 60 * 24));
        const dias = diasAtraso > 0 ? diasAtraso : 0;
        // Amarillo: 1 mes de atraso; Rojo: más de 1 mes
        const colorAtraso = mesesAtraso > 1 ? "#e74c3c" : "#f1c40f";
        return { color: colorAtraso, texto: "Pendiente", alDia: false, diasAtraso: dias, diasAFavor: 0, adelantado: false, mesesAtraso: mesesAtraso };
    }
}

function mostrar(id) {
    // Recargar datos frescos del servidor al cambiar de sección
    const seccionesConDatos = ['alumnos','historicos','pagos','examenes','asistencia','dashboard','instructores'];
    if (seccionesConDatos.includes(id)) {
        cargarDatosIniciales().catch(() => {});
    }
    document.querySelectorAll('.seccion').forEach(s => s.style.display = 'none');
    document.querySelectorAll('.sidebar button').forEach(btn => btn.classList.remove('btn-active'));
    const sec = document.getElementById('sec-' + id);
    if(sec) {
        sec.style.display = 'block';
        const btns = document.querySelectorAll('.sidebar button');
        btns.forEach(btn => {
            if(btn.getAttribute('onclick') === `mostrar('${id}')`) {
                btn.classList.add('btn-active');
            }
        });
    }
    if(id === 'alumnos') pintarAlumnos();
    if(id === 'historicos') pintarHistoricos();
    if(id === 'pagos') pintarPagos();
    if(id === 'examenes') pintarListaExamenes();
    if(id === 'asistencia') pintarControlAsistencia();
    if(id === 'dashboard') pintarDashboard();
    if(id === 'instructores') pintarInstructores();
}

function filtrarAlumnos(categoria) {
    filtroActual = categoria;
    document.querySelectorAll('.btn-filtro').forEach(btn => btn.classList.remove('active'));
    if(categoria === 'Todos') document.getElementById('btn-f-todos').classList.add('active');
    if(categoria === 'Adulto') document.getElementById('btn-f-adulto').classList.add('active');
    if(categoria === 'Juvenil') document.getElementById('btn-f-juvenil').classList.add('active');
    if(categoria === 'Niño') document.getElementById('btn-f-nino').classList.add('active');
    pintarAlumnos();
}

function filtrarAsistencia(categoria) {
    filtroAsistencia = categoria;

    document.querySelectorAll('.btn-filtro-asistencia').forEach(btn => {
        btn.classList.remove('active');
    });

    if(categoria === 'Todos') document.getElementById('btn-fa-todos').classList.add('active');
    if(categoria === 'Adulto') document.getElementById('btn-fa-adulto').classList.add('active');
    if(categoria === 'Juvenil') document.getElementById('btn-fa-juvenil').classList.add('active');
    if(categoria === 'Niño') document.getElementById('btn-fa-nino').classList.add('active');

    pintarControlAsistencia();
}

function abrirModal() { 
    document.getElementById('modal').style.display = 'block'; 
    document.getElementById('n-grado').innerHTML = generarOpcionesGrados("");
    // Cargar instructores en el select
    const selInst = document.getElementById('n-instructor');
    if (selInst) {
        selInst.innerHTML = '<option value="">— Sin asignar —</option>' + 
            instructores.map(i => `<option value="${i.titulo} ${i.nombre}">${i.titulo} ${i.nombre} (${i.grado})</option>`).join('');
    }
}

function cerrarModal() { document.getElementById('modal').style.display = 'none'; fotoBase64 = ""; }

function procesarFoto(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = (e) => fotoBase64 = e.target.result;
        reader.readAsDataURL(input.files[0]);
    }
}

// PROCESAR FOTO EN EDICIÓN DE PERFIL
function procesarFotoEdicion(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = (e) => {
            fotoBase64 = e.target.result;
            // Actualizar preview en tiempo real
            const preview = document.getElementById('preview-foto-edicion');
            if (preview) preview.src = e.target.result;
        };
        reader.readAsDataURL(input.files[0]);
    }
}

function guardar() {
    const nombre = document.getElementById('n-nombre').value;
    if(!nombre) { alert("¡Papasito, ponle un nombre al menos!"); return; }
    const nuevo = {
        id: Date.now(),
        fechaIngreso: new Date().toISOString(),
        nombre: nombre,
        correo: document.getElementById('n-correo').value,
        fono: document.getElementById('n-fono').value,
        direccion: document.getElementById('n-direccion').value,
        apoderado: document.getElementById('n-apoderado').value,
        fonoApo: document.getElementById('n-fono-apo').value,
        instructor: document.getElementById('n-instructor') ? document.getElementById('n-instructor').value : '',
        salud: document.getElementById('n-salud').value,
        emergenciaNombre: document.getElementById('n-emergencia-nombre') ? document.getElementById('n-emergencia-nombre').value : '',
        emergenciaFono: document.getElementById('n-emergencia-fono') ? document.getElementById('n-emergencia-fono').value : '',
        cat: document.getElementById('n-cat').value,
        grado: document.getElementById('n-grado').value,
        fechaExamen: "",
        foto: fotoBase64,
        asistencias: 0,
        fechasAsistencia: [],
        clasesDesdeExamen: 0,
        pagos: [],
        historialExamenes: [],
        archivado: false
    };
    alumnos.push(nuevo);
    cerrarModal();
    pintarAlumnos();
    guardarAlumnoEnBD(nuevo);
}

// 3. FUNCIÓN DE ORDENAMIENTO (Lógica central del cambio)
function ordenarPorGrado(lista) {
    return lista.sort((a, b) => {
        let pesoA = 99;
        let pesoB = 99;

        for (let clave in prioridadGrados) {
            if (a.grado && a.grado.includes(clave)) {
                pesoA = prioridadGrados[clave];
            }

            if (b.grado && b.grado.includes(clave)) {
                pesoB = prioridadGrados[clave];
            }
        }

        // Primero ordenar por grado
        if (pesoA !== pesoB) {
            return pesoA - pesoB;
        }

        // Si tienen el mismo grado ordenar alfabéticamente
        return a.nombre.localeCompare(b.nombre, 'es', {
            sensitivity: 'base'
        });
    });
}

function pintarAlumnos() {
    const lista = document.getElementById('lista-alumnos');
    if(!lista) return;
    let activos = alumnos.filter(a => !a.archivado);
    if(filtroActual !== "Todos") {
        activos = activos.filter(a => a.cat === filtroActual);
    }
    if(busquedaAlumnos) {
        const q = busquedaAlumnos.toLowerCase();
        activos = activos.filter(a => a.nombre.toLowerCase().includes(q));
    }
    
    activos = ordenarPorGrado(activos);

    lista.innerHTML = activos.map(a => {
        const colorCinto = obtenerColorCinturon(a.grado);
        const estado = calcularEstadoPago(a);
        const fechaEx = a.fechaExamen ? a.fechaExamen.split('-').reverse().join('/') : "---";
        const countHoy = contarMarcadosHoy(a.id);
        const esMarcadoHoy = countHoy > 0;
        return `
        <tr>
            <td><img src="${a.foto || 'https://via.placeholder.com/50'}" class="foto-mini"></td>
            <td><div class="cinturon-cuadro" style="background:${colorCinto}; border: 1px solid #555;"></div></td>
            <td onclick="verFicha(${a.id})" class="nombre-clickable" title="Ver ficha del alumno">${a.nombre}</td>
            <td>${a.cat}</td>
            <td>${a.grado}</td>
            <td>
                <div class="contador-asistencia">
                    <button class="btn-menos" onclick="restarAsistencia(${a.id})">−</button>
                    <div style="text-align:center;">
                        <span class="num-clases" onclick="verDetalleAsistencia(${a.id})">${a.clasesDesdeExamen || 0}</span>
                        ${esMarcadoHoy ? `<div class="etiqueta-marcado-hoy">Asistió a ${countHoy} clase${countHoy > 1 ? 's' : ''} hoy</div>` : ''}
                    </div>
                    <button id="btn-plus-${a.id}" class="btn-mas${esMarcadoHoy ? ' btn-marcado-hoy' : ''}" onclick="sumarAsistencia(${a.id})" title="${esMarcadoHoy ? `Marcado ${countHoy} vez${countHoy > 1 ? 'es' : ''} hoy` : ''}">+</button>
                </div>
            </td>
            <td style="font-size: 13px; color: #aaa;">${fechaEx}</td>
            <td>
                <div style="display:flex; align-items:center; gap:6px;">
                    <div style="width:38px; height:38px; border-radius:50%; background:${estado.color}; display:flex; align-items:center; justify-content:center; box-shadow:0 0 6px ${estado.color}55; flex-shrink:0;" title="${estado.texto}">
                        <span style="font-size:10px; font-weight:bold; color:${estado.adelantado ? '#ffffff' : (estado.alDia ? '#fff' : '#111')};">${estado.adelantado ? '+' + estado.diasAFavor + 'd' : (estado.alDia ? '✓' : estado.diasAtraso + 'd')}</span>
                    </div>
                </div>
            </td>
        </tr>`;
    }).join('');
}

function sumarAsistencia(id) {
    const btn = document.getElementById(`btn-plus-${id}`);
    if (btn.disabled) return;

    const countHoy = contarMarcadosHoy(id);

    // Si ya fue marcado hoy, pedir confirmación
    if (countHoy > 0) {
        const confirmar = confirm(`Este alumno ya asistió a ${countHoy} clase${countHoy > 1 ? 's' : ''} hoy. ¿Deseas registrar una nueva?`);
        if (!confirmar) return;
    }

    btn.disabled = true;
    btn.classList.add('btn-bloqueado');
    btn.innerText = "⏳";

    const a = alumnos.find(al => al.id === id);
    const ahora = new Date();
    const fecha = ahora.toLocaleDateString() + " " + ahora.getHours() + ":" + ahora.getMinutes();
    if (!a.fechasAsistencia) a.fechasAsistencia = [];
    a.fechasAsistencia.push(fecha);
    a.asistencias = a.fechasAsistencia.length;
    a.clasesDesdeExamen = (a.clasesDesdeExamen || 0) + 1; 
    guardarAlumnoEnBD(a);

    // Registrar marcado hoy
    const nuevoCount = registrarMarcadoHoy(id);

    // Actualizar número en pantalla
    const contadorDiv = btn.previousElementSibling;
    if (contadorDiv) {
        const spanNum = contadorDiv.querySelector('.num-clases');
        if (spanNum) spanNum.innerText = a.clasesDesdeExamen;
        // Actualizar o crear etiqueta
        let etiqueta = contadorDiv.querySelector('.etiqueta-marcado-hoy');
        if (!etiqueta) {
            etiqueta = document.createElement('div');
            etiqueta.className = 'etiqueta-marcado-hoy';
            contadorDiv.appendChild(etiqueta);
        }
        etiqueta.textContent = `Asistió a ${nuevoCount} clase${nuevoCount > 1 ? 's' : ''} hoy`;
    }

    setTimeout(() => {
        btn.disabled = false;
        btn.classList.remove('btn-bloqueado');
        btn.classList.add('btn-marcado-hoy'); // mantener verde
        btn.innerText = "+";
        btn.title = `Marcado ${nuevoCount} vez${nuevoCount > 1 ? 'es' : ''} hoy`;
    }, 3000);
}

function verFicha(id) {
    const a = alumnos.find(al => al.id === id);
    if (!a) return;
    fotoBase64 = ""; // limpiar foto en edición
    mostrar('ficha');
    const colorCinto = obtenerColorCinturon(a.grado);
    const detalle = document.getElementById('detalle-ficha');
    const fechaMostrar = a.fechaExamen ? a.fechaExamen.split('-').reverse().join('/') : 'No registrado';
    const sugerenciaTexto = obtenerClasesSugeridas(a.grado);

    detalle.innerHTML = `
        <div class="ficha-contenedor" style="position:relative;">
            <div class="cinturon-esquina" style="background:${colorCinto}; border-bottom: 2px solid #000; border-left: 2px solid #000;"></div>

            <!-- TÍTULO FICHA -->
            <h2 style="color:#eee; font-size:16px; text-transform:uppercase; letter-spacing:2px; margin:0 0 20px 0; padding-bottom:10px; border-bottom:1px solid #333;">📋 Ficha Personal del Alumno</h2>

            <!-- HEADER: FOTO + NOMBRE + GRADO -->
            <div class="ficha-header">
                <div style="position:relative; display:inline-block;">
                    <img id="foto-ficha-img" src="${a.foto || 'https://via.placeholder.com/150'}" class="foto-ficha">
                </div>
                <div class="ficha-info-principal">
                    <h2 id="f-nombre-ver" style="color:var(--rojo); margin:0 0 6px 0; font-size:26px;">${a.nombre}</h2>
                    <p id="f-meta-ver" style="margin:0 0 8px 0;"><strong>Grado:</strong> <span style="color:${colorCinto === '#ffffff' ? '#aaa' : (colorCinto.includes('linear') ? '#ffa500' : colorCinto)}; font-weight:bold;">${a.grado}</span> &nbsp;|&nbsp; <strong>Categoría:</strong> ${a.cat}</p>
                    <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:6px;">
                        <span style="background:#1a1a1a; border:1px solid #333; border-radius:6px; padding:4px 10px; font-size:12px; color:#aaa;">📅 Último examen: <strong style="color:#ddd;">${fechaMostrar}</strong></span>
                        <span style="background:#1a1a1a; border:1px solid #333; border-radius:6px; padding:4px 10px; font-size:12px; color:#aaa;">✅ Asistencias totales: <strong style="color:#2ecc71;">${a.asistencias || 0}</strong></span>
                    </div>
                </div>
            </div>

            <!-- PANELES DE DATOS -->
            <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:14px; margin-top:20px;">

                <!-- PANEL: DATOS DEL ALUMNO -->
                <div class="ficha-panel">
                    <div class="ficha-panel-titulo">👤 Datos del Alumno</div>
                    <div class="dato-item"><strong>Correo:</strong> <span id="f-correo">${a.correo || 'N/A'}</span></div>
                    <div class="dato-item"><strong>Teléfono:</strong> <span id="f-fono">${a.fono || 'N/A'}</span></div>
                    <div class="dato-item"><strong>Dirección:</strong> <span id="f-direccion">${a.direccion || 'No registrada'}</span></div>
                    <div class="dato-item"><strong>Instructor:</strong> <span id="f-instructor">${a.instructor || 'No asignado'}</span></div>
                    <div class="dato-item" style="grid-column:span 1;"><strong>Salud:</strong> <span id="f-salud">${a.salud || 'Sin observaciones'}</span></div>
                </div>

                <!-- PANEL: DATOS DEL APODERADO -->
                <div class="ficha-panel">
                    <div class="ficha-panel-titulo">🛡️ Datos del Apoderado</div>
                    <div class="dato-item"><strong>Nombre:</strong> <span id="f-apoderado">${a.apoderado || 'N/A'}</span></div>
                    <div class="dato-item"><strong>Teléfono:</strong> <span id="f-fono-apo">${a.fonoApo || 'N/A'}</span></div>
                </div>

                <!-- PANEL: CONTACTO DE EMERGENCIA -->
                <div class="ficha-panel ficha-panel-emergencia">
                    <div class="ficha-panel-titulo">🚨 Contacto de Emergencia</div>
                    <div class="dato-item"><strong>Nombre:</strong> <span id="f-emergencia-nombre">${a.emergenciaNombre || 'No registrado'}</span></div>
                    <div class="dato-item"><strong>Teléfono:</strong> <span id="f-emergencia-fono">${a.emergenciaFono || 'No registrado'}</span></div>
                </div>

            </div>

            <!-- PANEL PROGRESO EXAMEN -->
            <div style="margin-top:14px; background:rgba(204,0,0,0.08); border:1px solid #5a1a1a; border-radius:10px; padding:14px 18px; display:flex; align-items:center; gap:20px; flex-wrap:wrap;">
                <div>
                    <span style="font-size:11px; color:#888; text-transform:uppercase; letter-spacing:1px;">Clases desde último examen</span>
                    <div style="font-size:2em; font-weight:900; color:var(--rojo); line-height:1;">${a.clasesDesdeExamen || 0}</div>
                </div>
                <div style="flex:1; min-width:150px;">
                    <span style="font-size:10px; color:#ff4d4d; font-weight:bold; text-transform:uppercase; display:block;">${sugerenciaTexto}</span>
                </div>
            </div>

            <!-- BOTONES ACCIÓN -->
            <div style="margin-top:20px; display:flex; gap:10px; align-items:center; flex-wrap:wrap; justify-content:space-between;">
                <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                    <button onclick="habilitarEdicion(${a.id})" class="btn-editar">✏️ Editar Datos</button>
                    <div id="controles-edicion" style="display:none; gap:10px;">
                        <button onclick="actualizarAlumno(${a.id})" class="btn-reintegrar">💾 Guardar Cambios</button>
                        <button onclick="verFicha(${a.id})" class="btn-volver" style="margin:0;">❌ Cancelar</button>
                    </div>
                </div>
                <button onclick="archivarAlumno(${a.id})" style="background:#7a4400; color:white; border:1px solid #b36200; padding:10px 15px; border-radius:5px; cursor:pointer; font-weight:bold;">📁 Archivar Alumno</button>
            </div>
        </div>
    `;
}

function habilitarEdicion(id) {
    const a = alumnos.find(al => al.id === id);
    const fechaMostrar = a.fechaExamen ? a.fechaExamen.split('-').reverse().join('/') : 'No registrado';
    fotoBase64 = ""; // limpiar para que no pise foto anterior si no se cambia

    document.getElementById('f-nombre-ver').innerHTML = `<input type="text" id="e-nombre" value="${a.nombre}" style="width:100%; font-size:24px;">`;
    document.getElementById('f-meta-ver').innerHTML = `
        <strong>Grado:</strong> <select id="e-grado">${generarOpcionesGrados(a.grado)}</select> | 
        <strong>Categoría:</strong> 
        <select id="e-cat">
            <option value="Niño" ${a.cat === 'Niño' ? 'selected' : ''}>Niño</option>
            <option value="Juvenil" ${a.cat === 'Juvenil' ? 'selected' : ''}>Juvenil</option>
            <option value="Adulto" ${a.cat === 'Adulto' ? 'selected' : ''}>Adulto</option>
        </select>`;
    document.getElementById('f-correo').innerHTML = `<input type="text" id="e-correo" value="${a.correo || ''}">`;
    document.getElementById('f-fono').innerHTML = `<input type="text" id="e-fono" value="${a.fono || ''}">`;
    document.getElementById('f-direccion').innerHTML = `<input type="text" id="e-direccion" value="${a.direccion || ''}">`;
    document.getElementById('f-apoderado').innerHTML = `<input type="text" id="e-apoderado" value="${a.apoderado || ''}">`;
    document.getElementById('f-fono-apo').innerHTML = `<input type="text" id="e-fono-apo" value="${a.fonoApo || ''}">`;
    document.getElementById('f-instructor').innerHTML = `<select id="e-instructor" style="width:100%;">
        <option value="">— Sin asignar —</option>
        ${instructores.map(i => `<option value="${i.titulo} ${i.nombre}" ${(a.instructor === i.titulo + ' ' + i.nombre) ? 'selected' : ''}>${i.titulo} ${i.nombre} (${i.grado})</option>`).join('')}
        ${a.instructor && !instructores.find(i => i.titulo + ' ' + i.nombre === a.instructor) ? `<option value="${a.instructor}" selected>${a.instructor}</option>` : ''}
    </select>`;
    document.getElementById('f-salud').innerHTML = `<input type="text" id="e-salud" value="${a.salud || ''}" style="width:100%;">`;
    document.getElementById('f-emergencia-nombre').innerHTML = `<input type="text" id="e-emergencia-nombre" value="${a.emergenciaNombre || ''}" placeholder="Nombre contacto emergencia">`;
    document.getElementById('f-emergencia-fono').innerHTML = `<input type="text" id="e-emergencia-fono" value="${a.emergenciaFono || ''}" placeholder="Teléfono emergencia">`;

    // CAMBIO DE FOTO EN EDICIÓN
    const imgEl = document.getElementById('foto-ficha-img');
    if (imgEl) {
        imgEl.insertAdjacentHTML('afterend', `
            <div style="margin-top:8px;">
                <label style="font-size:12px; color:#aaa; display:block; margin-bottom:4px;">📷 Cambiar foto:</label>
                <input type="file" id="e-foto" accept="image/*" onchange="procesarFotoEdicion(this)" style="font-size:12px;">
                <img id="preview-foto-edicion" src="${a.foto || ''}" style="display:${a.foto ? 'block' : 'none'}; width:60px; height:60px; border-radius:50%; object-fit:cover; border:2px solid var(--rojo); margin-top:6px;">
            </div>
        `);
    }

    document.querySelector('.btn-editar').style.display = 'none';
    document.getElementById('controles-edicion').style.display = 'flex';
}

function actualizarAlumno(id) {
    const index = alumnos.findIndex(a => a.id === id);
    alumnos[index].nombre = document.getElementById('e-nombre').value;
    alumnos[index].grado = document.getElementById('e-grado').value;
    alumnos[index].cat = document.getElementById('e-cat').value;
    alumnos[index].correo = document.getElementById('e-correo').value;
    alumnos[index].fono = document.getElementById('e-fono').value;
    alumnos[index].direccion = document.getElementById('e-direccion').value;
    alumnos[index].apoderado = document.getElementById('e-apoderado').value;
    alumnos[index].fonoApo = document.getElementById('e-fono-apo').value;
    alumnos[index].instructor = document.getElementById('e-instructor').value;
    alumnos[index].salud = document.getElementById('e-salud').value;
    alumnos[index].emergenciaNombre = document.getElementById('e-emergencia-nombre') ? document.getElementById('e-emergencia-nombre').value : (alumnos[index].emergenciaNombre || '');
    alumnos[index].emergenciaFono = document.getElementById('e-emergencia-fono') ? document.getElementById('e-emergencia-fono').value : (alumnos[index].emergenciaFono || '');
    // Actualizar foto si se seleccionó una nueva
    if (fotoBase64) {
        alumnos[index].foto = fotoBase64;
    }
    fotoBase64 = "";
    guardarAlumnoEnBD(alumnos[index]).then(() => { alert("¡Datos actualizados!"); });
    verFicha(id);
}

function archivarAlumno(id) {
    if(confirm("¿Quieres archivar a este alumno?")) {
        const index = alumnos.findIndex(a => a.id === id);
        alumnos[index].archivado = true;
        guardarAlumnoEnBD(alumnos[index]);
        mostrar('alumnos');
    }
}

function pintarHistoricos() {
    const lista = document.getElementById('lista-historicos');
    if(!lista) return;
    const historicos = alumnos.filter(a => a.archivado);
    lista.innerHTML = historicos.map(a => {
        const ultima = a.fechasAsistencia && a.fechasAsistencia.length > 0 ? a.fechasAsistencia[a.fechasAsistencia.length - 1] : "Sin registros";
        const colorCinto = obtenerColorCinturon(a.grado);
        return `
        <tr>
            <td><img src="${a.foto || 'https://via.placeholder.com/50'}" class="foto-mini"></td>
            <td><div class="cinturon-cuadro" style="background:${colorCinto}; border: 1px solid #555;"></div></td>
            <td style="font-weight:bold;">${a.nombre}</td>
            <td>${ultima}</td>
            <td>
                <div style="display:flex; gap:10px; justify-content:center;">
                    <button onclick="reintegrar(${a.id})" class="btn-reintegrar">🔄 Reintegrar</button>
                    <button onclick="eliminarPermanente(${a.id})" class="btn-nuevo" style="padding: 10px 15px; font-size: 13px;">🗑️ Eliminar</button>
                </div>
            </td>
        </tr>`;
    }).join('');
}

function eliminarPermanente(id) {
    const a = alumnos.find(al => al.id === id);
    if(confirm(`¿Estás SEGURO de eliminar a ${a.nombre} permanentemente?`)) {
        alumnos = alumnos.filter(al => al.id !== id);
        eliminarAlumnoDeBD(id);
        pintarHistoricos();
    }
}

function reintegrar(id) {
    const index = alumnos.findIndex(a => a.id === id);
    alumnos[index].archivado = false;
    guardarAlumnoEnBD(alumnos[index]);
    pintarHistoricos();
}

function restarAsistencia(id) {
    const a = alumnos.find(al => al.id === id);
    if (a.asistencias > 0) {
        if (confirm("¿Quieres quitar la última clase?")) {
            // Antes de eliminar, verificar si la última clase fue hoy
            const hoyStr = claveHoyLocal();
            const ultimaFecha = a.fechasAsistencia[a.fechasAsistencia.length - 1] || '';
            const soloFechaUltima = ultimaFecha.split(' ')[0].trim();
            // Normalizar la fecha de la última clase para comparar con hoyStr (YYYY-MM-DD)
            let eraHoy = false;
            try {
                const partes = soloFechaUltima.includes('/') ? soloFechaUltima.split('/') : soloFechaUltima.split('-');
                let fechaNorm;
                if (partes[0].length === 4) {
                    fechaNorm = soloFechaUltima; // ya es YYYY-MM-DD
                } else {
                    fechaNorm = `${partes[2]}-${partes[1].padStart(2,'0')}-${partes[0].padStart(2,'0')}`;
                }
                eraHoy = (fechaNorm === hoyStr);
            } catch(e) {}

            a.fechasAsistencia.pop();
            a.asistencias = a.fechasAsistencia.length;
            a.clasesDesdeExamen = Math.max(0, (a.clasesDesdeExamen || 0) - 1);

            // Si la clase eliminada era de hoy, actualizar el contador de hoy
            if (eraHoy) {
                const clave = `marcadoHoy_${id}`;
                const datos = JSON.parse(localStorage.getItem(clave) || 'null');
                if (datos && datos.fecha === hoyStr && datos.count > 0) {
                    const nuevoCount = datos.count - 1;
                    if (nuevoCount <= 0) {
                        localStorage.removeItem(clave);
                    } else {
                        localStorage.setItem(clave, JSON.stringify({ fecha: hoyStr, count: nuevoCount }));
                    }
                }
            }

            guardarAlumnoEnBD(a);
            pintarAlumnos();
        }
    }
}

function registrarPago(id) {
    const a = alumnos.find(al => al.id === id);
    // Modal de tipo de pago
    const overlay = document.createElement('div');
    overlay.id = 'modal-tipo-pago';
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.9);z-index:2000;display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
    <div style="background:#1e1e1e;border-radius:14px;border-top:4px solid #cc0000;padding:28px 32px;min-width:340px;max-width:420px;width:90%;">
        <h3 style="color:#cc0000;margin:0 0 6px;">Registrar Pago</h3>
        <p style="color:#aaa;margin:0 0 18px;font-size:13px;">${a.nombre}</p>
        <label style="color:#bbb;font-size:13px;display:block;margin-bottom:6px;">Tipo de Pago:</label>
        <select id="tipo-pago-sel" style="width:100%;background:#111;border:1px solid #444;color:#eee;padding:10px;border-radius:6px;margin-bottom:14px;font-size:14px;">
            <option value="mensualidad">💳 Mensualidad</option>
            <option value="examen">🥋 Examen de Grado</option>
            <option value="seminario">📋 Seminario</option>
            <option value="clase_especial">⭐ Clase Especial</option>
            <option value="clase_particular">👤 Clase Particular</option>
        </select>
        <label style="color:#bbb;font-size:13px;display:block;margin-bottom:6px;">Monto ($):</label>
        <input type="text" id="monto-pago-inp" placeholder="Ej: 25000" style="width:100%;background:#111;border:1px solid #444;color:#eee;padding:10px;border-radius:6px;margin-bottom:18px;font-size:14px;box-sizing:border-box;"
            oninput="this.value=this.value.replace(/[^0-9]/g,'').replace(/\\B(?=(\\d{3})+(?!\\d))/g,'.')">
        <div style="display:flex;gap:10px;">
            <button onclick="confirmarRegistroPago(${id})" style="flex:1;background:#cc0000;color:#fff;border:none;padding:11px;border-radius:6px;cursor:pointer;font-weight:bold;font-size:14px;">✔ Confirmar Pago</button>
            <button onclick="document.getElementById('modal-tipo-pago').remove()" style="flex:1;background:#333;color:#ccc;border:none;padding:11px;border-radius:6px;cursor:pointer;font-size:14px;">Cancelar</button>
        </div>
    </div>`;
    document.body.appendChild(overlay);
    setTimeout(() => { const inp = document.getElementById('monto-pago-inp'); if(inp) inp.focus(); }, 100);
}

function confirmarRegistroPago(id) {
    const tipo = document.getElementById('tipo-pago-sel').value;
    const montoRaw = document.getElementById('monto-pago-inp').value.replace(/\./g,'');
    if (!montoRaw) { alert('Ingresa el monto'); return; }
    const monto = parseInt(montoRaw);
    const overlay = document.getElementById('modal-tipo-pago');
    if (overlay) overlay.remove();

    const a = alumnos.find(al => al.id === id);
    if (!a.pagos) a.pagos = [];
    const nuevoPago = { id: Date.now(), fecha: new Date().toLocaleDateString(), monto: monto, tipo: tipo };
    a.pagos.push(nuevoPago);

    // Si el tipo es 'examen', sincronizar notificación en exámenes → 'pagado'
    if (tipo === 'examen') {
        a.notificacionExamen = 'pagado';
    }

    guardarAlumnoEnBD(a);
    pintarPagos();
}

function verHistorialPagos(id) {
    const a = alumnos.find(al => al.id === id);
    if (!a) return;
    document.getElementById('hp-nombre-alumno').innerText = "Alumno: " + a.nombre;
    const contenedor = document.getElementById('contenedor-tabla-historial');
    if (!a.pagos || a.pagos.length === 0) {
        contenedor.innerHTML = "<p>No hay pagos registrados para este alumno.</p>";
    } else {
        const tipoLabels = { mensualidad: '💳 Mensualidad', examen: '🥋 Examen', seminario: '📋 Seminario', clase_especial: '⭐ Cl. Especial', clase_particular: '👤 Cl. Particular' };
        let tabla = `<table style="width:100%;"><thead><tr><th>Fecha</th><th>Tipo</th><th>Monto</th><th>Acción</th></tr></thead><tbody>`;
        a.pagos.forEach((p, index) => {
            const montoNumerico = parseInt(String(p.monto).replace(/\D/g, '')) || 0;
            const tipoLabel = tipoLabels[p.tipo] || (p.tipo ? p.tipo : '💳 Mensualidad');
            tabla += `
                <tr>
                    <td>${p.fecha}</td>
                    <td style="font-size:12px; color:#aaa;">${tipoLabel}</td>
                    <td id="celda-monto-${index}"><span style="color: #2ecc71; font-weight: bold;">$${montoNumerico.toLocaleString('es-CL')}</span></td>
                    <td>
                        <div style="display:flex; gap:12px; justify-content: center;" id="controles-pago-${index}">
                            <button onclick="activarEdicionPago(${a.id}, ${index}, ${montoNumerico})" style="background:none; border:none; cursor:pointer; font-size:18px;">✏️</button>
                            <button onclick="eliminarPago(${a.id}, ${index})" style="background:none; border:none; cursor:pointer; font-size:18px;">🗑️</button>
                        </div>
                    </td>
                </tr>`;
        });
        tabla += `</tbody></table>`;
        contenedor.innerHTML = tabla;
    }
    document.getElementById('modal-historial-pagos').style.display = 'block';
}

function activarEdicionPago(alumnoId, index, montoActual) {
    const celda = document.getElementById(`celda-monto-${index}`);
    celda.innerHTML = `<input type="text" id="edit-monto-${index}" value="${montoActual.toLocaleString('es-CL')}" style="width: 100px; background: #333; color: #2ecc71; border: 1px solid var(--rojo); text-align: center;" oninput="this.value = this.value.replace(/\\D/g, '').replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.')">`;
    const controles = document.getElementById(`controles-pago-${index}`);
    controles.innerHTML = `<button onclick="guardarEdicionPago(${alumnoId}, ${index})" style="background:none; border:none; cursor:pointer; font-size:18px;">💾</button><button onclick="verHistorialPagos(${alumnoId})" style="background:none; border:none; cursor:pointer; font-size:18px;">❌</button>`;
}

function guardarEdicionPago(alumnoId, pagoIndex) {
    const valorInput = document.getElementById(`edit-monto-${pagoIndex}`).value;
    const nuevoMonto = valorInput.replace(/\./g, '');
    const idx = alumnos.findIndex(a => a.id === alumnoId);
    if (idx !== -1) {
        alumnos[idx].pagos[pagoIndex].monto = nuevoMonto;
        guardarAlumnoEnBD(alumnos[idx]);
        verHistorialPagos(alumnoId);
        pintarPagos();
    }
}

function cerrarModalPagos() { document.getElementById('modal-historial-pagos').style.display = 'none'; }

function eliminarPago(alumnoId, pagoIndex) {
    if(confirm("¿Estás seguro?")) {
        const idx = alumnos.findIndex(a => a.id === alumnoId);
        const pagoEliminado = alumnos[idx].pagos[pagoIndex];
        alumnos[idx].pagos.splice(pagoIndex, 1);
        // Si el pago eliminado era de tipo 'examen' y ya no quedan pagos de examen,
        // revertir la notificación de examen de 'pagado' a 'sin-notificar'
        if (pagoEliminado && pagoEliminado.tipo === 'examen') {
            const quedanPagosExamen = alumnos[idx].pagos.some(p => p.tipo === 'examen');
            if (!quedanPagosExamen && alumnos[idx].notificacionExamen === 'pagado') {
                alumnos[idx].notificacionExamen = 'sin-notificar';
            }
        }
        guardarAlumnoEnBD(alumnos[idx]);
        verHistorialPagos(alumnoId);
        pintarPagos();
    }
}

function pintarPagos() {
    const div = document.getElementById('lista-pagos');
    if (!div) return;
    const activos = alumnos.filter(a => !a.archivado);
    const pendientes = activos.filter(a => !calcularEstadoPago(a).alDia);
    const alDia = activos.filter(a => calcularEstadoPago(a).alDia);
    let html = `<div class="contenedor-resumen-pagos">`;
    html += `<h2 style="color:#f1c40f;">⚠️ Pagos Pendientes</h2>` + generarTablaPagos(pendientes);
    html += `<div style="margin-top:40px;"></div><h2 style="color:#2ecc71;">✅ Al Día</h2>` + generarTablaPagos(alDia);
    html += `</div>`;
    div.innerHTML = html;
}

function generarTablaPagos(listaGrupo) {
    if (listaGrupo.length === 0) return "<p>No hay alumnos aquí.</p>";
    let tablaHtml = `<table><thead><tr><th>Estado</th><th>Alumno</th><th>Atraso</th><th>Total Pagado</th><th>Último Pago</th><th>Acción</th></tr></thead><tbody>`;
    listaGrupo.forEach(a => {
        const total = (a.pagos) ? a.pagos.reduce((sum, p) => sum + parseInt(String(p.monto).replace(/\D/g,'') || 0), 0) : 0;
        const ultimoPago = (a.pagos && a.pagos.length > 0) ? a.pagos[a.pagos.length - 1].fecha : "---";
        const estado = calcularEstadoPago(a);
        tablaHtml += `<tr><td><div style="width:12px; height:12px; border-radius:50%; background:${estado.color};"></div></td><td onclick="verHistorialPagos(${a.id})" class="nombre-clickable" title="Ver historial de pagos">${a.nombre}</td><td style="color:${estado.diasAtraso > 0 ? '#ff4d4d' : '#2ecc71'};">${estado.diasAtraso}d</td><td>$${total.toLocaleString('es-CL')}</td><td>${ultimoPago}</td><td><div style="display:flex; gap:5px;"><button onclick="registrarPago(${a.id})" class="btn-reintegrar" style="padding:4px 8px; font-size:11px;">Cobrar</button></div></td></tr>`;
    });
    return tablaHtml + `</tbody></table>`;
}

function pintarListaExamenes() {
    const lista = document.getElementById('lista-examenes-independiente');
    if(!lista) return;
    let activos = alumnos.filter(a => !a.archivado);
    if(busquedaExamenes) {
        const q = busquedaExamenes.toLowerCase();
        activos = activos.filter(a => a.nombre.toLowerCase().includes(q));
    }

    // Orden de prioridad notificación: notificado → confirmado → pagado → sin-notificar
    const prioridadNotif = { 'notificado': 1, 'confirmado': 2, 'pagado': 3, 'sin-notificar': 4 };

    activos.sort((a, b) => {
        const pa = prioridadNotif[a.notificacionExamen || 'sin-notificar'] || 4;
        const pb = prioridadNotif[b.notificacionExamen || 'sin-notificar'] || 4;
        if (pa !== pb) return pa - pb;
        // Dentro del mismo estado, ordenar por grado (blanco primero)
        let pesoA = 99, pesoB = 99;
        for (let clave in prioridadGrados) {
            if (a.grado && a.grado.includes(clave)) pesoA = prioridadGrados[clave];
            if (b.grado && b.grado.includes(clave)) pesoB = prioridadGrados[clave];
        }
        return pesoA - pesoB;
    });

    lista.innerHTML = activos.map(a => {
        const fechaEx = a.fechaExamen ? a.fechaExamen.split('-').reverse().join('/') : "Sin fecha";
        const notif = a.notificacionExamen || 'sin-notificar';
        const notifConfig = {
            'sin-notificar': { label: 'Sin Notificar', color: '#555', text: '#aaa' },
            'notificado':    { label: 'Notificado',    color: '#1a4a8a', text: '#7eb8f7' },
            'confirmado':    { label: '✓ Confirmado',  color: '#1a5c2a', text: '#2ecc71' },
            'pagado':        { label: 'Pagado',         color: '#5c4a00', text: '#f1c40f' }
        };
        const nc = notifConfig[notif] || notifConfig['sin-notificar'];
        return `<tr>
            <td><img src="${a.foto || 'https://via.placeholder.com/50'}" class="foto-mini"></td>
            <td><div class="cinturon-cuadro" style="background:${obtenerColorCinturon(a.grado)}; border: 1px solid #555;"></div></td>
            <td onclick="verHistorialExamenes(${a.id})" class="nombre-clickable" title="Ver historial técnico">${a.nombre}</td>
            <td style="color:#ffffff; font-weight:bold;">${a.grado}</td>
            <td>${fechaEx}</td>
            <td>
                <div class="notif-dropdown" style="position:relative; display:inline-block;">
                    <button onclick="toggleNotifMenu(${a.id})" style="background:${nc.color}; color:${nc.text}; border:1px solid ${nc.text}44; padding:5px 10px; border-radius:5px; cursor:pointer; font-size:11px; font-weight:bold; min-width:110px;">${nc.label} ▾</button>
                    <div id="notif-menu-${a.id}" style="display:none; background:#222; border:1px solid #444; border-radius:6px; overflow:hidden; min-width:130px; box-shadow:0 4px 12px #000a;">
                        <div onclick="setNotifExamen(${a.id},'sin-notificar')" style="padding:8px 12px; cursor:pointer; color:#aaa; font-size:12px; border-bottom:1px solid #333;">Sin Notificar</div>
                        <div onclick="setNotifExamen(${a.id},'notificado')" style="padding:8px 12px; cursor:pointer; color:#7eb8f7; font-size:12px; border-bottom:1px solid #333;">Notificado</div>
                        <div onclick="setNotifExamen(${a.id},'confirmado')" style="padding:8px 12px; cursor:pointer; color:#2ecc71; font-size:12px; border-bottom:1px solid #333;">✓ Confirmado</div>
                        <div onclick="setNotifExamen(${a.id},'pagado')" style="padding:8px 12px; cursor:pointer; color:#f1c40f; font-size:12px;">Pagado</div>
                    </div>
                </div>
            </td>
            <td><button onclick="abrirModalExamen(${a.id})" class="btn-nuevo" style="padding:5px 10px; font-size:11px;">+ Examen</button></td>
        </tr>`;
    }).join('');
}

function toggleNotifMenu(id) {
    document.querySelectorAll('[id^="notif-menu-"]').forEach(m => {
        if (m.id !== `notif-menu-${id}`) m.style.display = 'none';
    });
    const menu = document.getElementById(`notif-menu-${id}`);
    if (!menu) return;
    if (menu.style.display !== 'none' && menu.style.display !== '') {
        menu.style.display = 'none';
        return;
    }
    // Calcular posición con position:fixed para no quedar cortado por la tabla
    const btn = menu.previousElementSibling;
    if (btn) {
        const rect = btn.getBoundingClientRect();
        const menuHeight = 160; // altura aproximada del menú
        const spaceBelow = window.innerHeight - rect.bottom;
        menu.style.position = 'fixed';
        menu.style.left = rect.left + 'px';
        menu.style.minWidth = Math.max(rect.width, 130) + 'px';
        menu.style.zIndex = '9999';
        if (spaceBelow < menuHeight + 10) {
            // Abrir hacia arriba
            menu.style.top = (rect.top - menuHeight) + 'px';
            menu.style.bottom = 'auto';
        } else {
            // Abrir hacia abajo
            menu.style.top = rect.bottom + 'px';
            menu.style.bottom = 'auto';
        }
    }
    menu.style.display = 'block';
}

function setNotifExamen(id, valor) {
    const idx = alumnos.findIndex(a => a.id === id);
    if (idx !== -1) {
        alumnos[idx].notificacionExamen = valor;
        // Sincronización bidireccional: si se marca 'pagado' en exámenes, registrar pago tipo examen si no hay uno reciente
        if (valor === 'pagado') {
            const hoyStr = new Date().toLocaleDateString();
            const yaExistePagoHoy = (alumnos[idx].pagos || []).some(p => p.tipo === 'examen' && p.fecha === hoyStr);
            if (!yaExistePagoHoy) {
                if (!alumnos[idx].pagos) alumnos[idx].pagos = [];
                alumnos[idx].pagos.push({ id: Date.now(), fecha: hoyStr, monto: 0, tipo: 'examen', nota: 'Registrado desde pestaña Exámenes' });
            }
        }
        guardarAlumnoEnBD(alumnos[idx]);
        pintarListaExamenes();
    }
}

// Cerrar menú al hacer clic fuera
document.addEventListener('click', function(e) {
    if (!e.target.closest('.notif-dropdown')) {
        document.querySelectorAll('[id^="notif-menu-"]').forEach(m => m.style.display = 'none');
    }
});

function abrirModalExamen(id) {
    const a = alumnos.find(al => al.id === id);
    document.getElementById('p-nombre-examen').innerText = a.nombre;
    document.getElementById('ex-nuevo-grado').innerHTML = generarOpcionesGrados(a.grado);
    document.getElementById('modal-examen').style.display = 'block';
    document.getElementById('btn-confirmar-examen').onclick = () => registrarNuevoGrado(id);
}

function cerrarModalExamen() { document.getElementById('modal-examen').style.display = 'none'; }

function registrarNuevoGrado(id) {
    const idx = alumnos.findIndex(a => a.id === id);
    const nGrado = document.getElementById('ex-nuevo-grado').value;
    const nFecha = document.getElementById('ex-fecha').value;
    if(!nFecha) { alert("¡Pon la fecha!"); return; }
    if(!alumnos[idx].historialExamenes) alumnos[idx].historialExamenes = [];
    alumnos[idx].historialExamenes.push({ 
        gradoObtenido: nGrado, 
        clasesPrevias: alumnos[idx].clasesDesdeExamen || 0, 
        fecha: nFecha,
        instructor: alumnos[idx].instructor || ''
    });
    alumnos[idx].grado = nGrado;
    alumnos[idx].fechaExamen = nFecha;
    alumnos[idx].clasesDesdeExamen = 0;
    guardarAlumnoEnBD(alumnos[idx]);
    cerrarModalExamen();
    pintarListaExamenes();
}

function verHistorialExamenes(id) {
    const a = alumnos.find(al => al.id === id);
    if (!a) return;
    mostrar('examenes');
    document.querySelectorAll('.seccion').forEach(s => s.style.display = 'none');
    document.getElementById('sec-historial-examenes').style.display = 'block';
    const colorCinto = obtenerColorCinturon(a.grado);
    const detalle = document.getElementById('detalle-historial');
    let tHist = `<p style="color:#888;">No hay historial.</p>`;
    if(a.historialExamenes && a.historialExamenes.length > 0) {
        const histRev = [...a.historialExamenes].reverse();
        tHist = `<table><thead><tr><th>FECHA</th><th>GRADO</th><th>CLASES</th><th>INSTRUCTOR</th><th>ACCIÓN</th></tr></thead><tbody>${histRev.map((h, index) => { const actualIndex = a.historialExamenes.length - 1 - index; return `<tr><td>${h.fecha.split('-').reverse().join('/')}</td><td style="font-weight:bold;">${h.gradoObtenido}</td><td>${h.clasesPrevias} clases</td><td style="font-size:12px; color:#aaa;">${h.instructor || '—'}</td><td><button onclick="eliminarExamenHistorial(${a.id}, ${actualIndex})" style="background:none; border:none; cursor:pointer;">🗑️</button></td></tr>`; }).join('')}</tbody></table>`;
    }
    detalle.innerHTML = `<div class="ficha-contenedor" style="position:relative;"><div class="cinturon-esquina" style="background:${colorCinto}; border-bottom: 2px solid #000; border-left: 2px solid #000;"></div><h2>Historial Técnico: ${a.nombre}</h2>${tHist}</div>`;
}

function eliminarExamenHistorial(alumnoId, examenIndex) {
    if(confirm("¿Quieres borrar este registro?")) {
        const idx = alumnos.findIndex(a => a.id === alumnoId);
        alumnos[idx].historialExamenes.splice(examenIndex, 1);
        guardarAlumnoEnBD(alumnos[idx]);
        verHistorialExamenes(alumnoId);
    }
}

function verDetalleAsistencia(id) {
    const a = alumnos.find(al => al.id === id);
    if (a && a.fechasAsistencia) alert("Historial de clases:\n" + a.fechasAsistencia.join("\n"));
}

// =============================================
// MÓDULO CONTROL DE ASISTENCIA ANUAL
// =============================================

// Devuelve asistencias agrupadas por mes en los últimos 12 meses (para detalle individual y dashboard anual)
function obtenerAsistenciasPorMesAnual(alumno) {
    if (!alumno.fechasAsistencia || alumno.fechasAsistencia.length === 0) {
        return {};
    }

    const hoy = new Date();
    const limiteInferior = new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1);

    const porMes = {};

    alumno.fechasAsistencia.forEach(fechaStr => {
        let fecha = null;

        try {
            const soloFecha = fechaStr.split(' ')[0].trim();
            let separador = '/';
            if (soloFecha.includes('-')) separador = '-';
            const partes = soloFecha.split(separador);

            if (partes.length === 3) {
                let dia, mes, anio;
                if (partes[0].length === 4) {
                    anio = parseInt(partes[0]); mes = parseInt(partes[1]); dia = parseInt(partes[2]);
                } else {
                    dia = parseInt(partes[0]); mes = parseInt(partes[1]); anio = parseInt(partes[2]);
                }
                fecha = new Date(anio, mes - 1, dia);
            }

            if (!fecha || isNaN(fecha.getTime())) fecha = new Date(fechaStr);
        } catch(e) {
            fecha = new Date(fechaStr);
        }

        if (!fecha || isNaN(fecha.getTime())) return;
        if (fecha < limiteInferior) return;

        const clave = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
        if (!porMes[clave]) porMes[clave] = [];
        porMes[clave].push(fechaStr);
    });

    return porMes;
}

function obtenerAsistenciasPorMes(alumno) {
    if (!alumno.fechasAsistencia || alumno.fechasAsistencia.length === 0) {
        return {};
    }

    const hoy = new Date();
    // RANKING TRIMESTRAL: últimos 90 días
    const limiteInferior = new Date(hoy.getTime() - 90 * 24 * 60 * 60 * 1000);

    const porMes = {};

    alumno.fechasAsistencia.forEach(fechaStr => {
        let fecha = null;

        try {
            const soloFecha = fechaStr.split(' ')[0].trim();
            let separador = '/';
            if (soloFecha.includes('-')) separador = '-';
            const partes = soloFecha.split(separador);

            if (partes.length === 3) {
                let dia, mes, anio;
                if (partes[0].length === 4) {
                    anio = parseInt(partes[0]); mes = parseInt(partes[1]); dia = parseInt(partes[2]);
                } else {
                    dia = parseInt(partes[0]); mes = parseInt(partes[1]); anio = parseInt(partes[2]);
                }
                fecha = new Date(anio, mes - 1, dia);
            }

            if (!fecha || isNaN(fecha.getTime())) fecha = new Date(fechaStr);
        } catch(e) {
            fecha = new Date(fechaStr);
        }

        if (!fecha || isNaN(fecha.getTime())) return;
        if (fecha < limiteInferior) return;

        const clave = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
        if (!porMes[clave]) porMes[clave] = [];
        porMes[clave].push(fechaStr);
    });

    return porMes;
}

function limpiarAsistenciasAntiguas(alumno) {
    if (!alumno.fechasAsistencia || alumno.fechasAsistencia.length === 0) return false;
    const hoy = new Date();
    const limiteInferior = new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1);
    const original = alumno.fechasAsistencia.length;

    alumno.fechasAsistencia = alumno.fechasAsistencia.filter(fechaStr => {
        try {
            const partes = fechaStr.split(' ')[0];
            const [dia, mes, anio] = partes.split('/');
            if (dia && mes && anio) {
                const fecha = new Date(parseInt(anio), parseInt(mes) - 1, parseInt(dia));
                return fecha >= limiteInferior;
            }
        } catch(e) {}
        return true;
    });

    return alumno.fechasAsistencia.length !== original;
}

function nombreMes(numeroMes) {
    const meses = ["Enero","Febrero","Marzo","Abril","Mayo","Junio",
                   "Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
    return meses[parseInt(numeroMes) - 1] || numeroMes;
}

function pintarControlAsistencia() {
    const tbody = document.getElementById('lista-asistencia-general');
    if (!tbody) return;

    let huboCambios = false;
    alumnos.filter(a => !a.archivado).forEach(a => {
        if (limpiarAsistenciasAntiguas(a)) huboCambios = true;
    });
    if (huboCambios) {
        alumnos.filter(a => !a.archivado).forEach(a => guardarAlumnoEnBD(a));
    }

    let activos = alumnos.filter(a => !a.archivado);

    if (filtroAsistencia !== 'Todos') {
        activos = activos.filter(a => {
            const categoria = (a.cat || '').toLowerCase();
            if (filtroAsistencia === 'Adulto') return categoria.includes('adult');
            if (filtroAsistencia === 'Juvenil') return categoria.includes('juven');
            if (filtroAsistencia === 'Niño') return (categoria.includes('niñ') || categoria.includes('nin') || categoria.includes('inf'));
            return true;
        });
    }

    if (busquedaAsistencia) {
        const q = busquedaAsistencia.toLowerCase();
        activos = activos.filter(a => a.nombre.toLowerCase().includes(q));
    }

    const hoy = new Date();
    const claveHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;

    // Calcular datos para ordenar por ranking de asistencia anual
    const alumnosConDatos = activos.map(a => {
        const colorCinto = obtenerColorCinturon(a.grado);
        const porMes = obtenerAsistenciasPorMes(a);
        const clasesEsteMes = porMes[claveHoy] ? porMes[claveHoy].length : 0;
        const totalAnio = Object.values(porMes).reduce((sum, arr) => sum + arr.length, 0);
        const sugerenciaTexto = obtenerClasesSugeridas(a.grado);
        let clasesSugeridas = 0;
        let sugerenciaLabel = '—';
        if (sugerenciaTexto === 'CONSULTAR CON INSTRUCTOR A CARGO') {
            sugerenciaLabel = '<span style="color:#f0a050; font-size:11px; font-weight:bold;">Consultar instructor</span>';
        } else if (sugerenciaTexto === 'SIN DATOS REGISTRADOS') {
            sugerenciaLabel = '<span style="color:#cccc33; font-size:11px; font-weight:bold;">Sin datos (grado inicial)</span>';
        } else if (sugerenciaTexto) {
            const match = sugerenciaTexto.match(/\d+/);
            if (match) clasesSugeridas = parseInt(match[0]);
            sugerenciaLabel = `<span style="color:#fff; font-size:15px; font-weight:900; letter-spacing:1px;">${clasesSugeridas}</span><span style="color:#888; font-size:10px; margin-left:3px;">clases</span>`;
        }
        const prog = calcularProgresoExamen(a);
        const clasesRealizadas = prog.clasesRealizadas;
        const pct = prog.pctReal;
        const colorBarra = prog.colorBarra;
        // Tooltip explicativo cuando las clases están completas pero falta tiempo
        let tooltipBarra = '';
        if (!prog.listo && prog.pctClases >= 100 && prog.mesesMinimos > 0 && prog.pctTiempo < 100) {
            const mesesFaltantes = prog.mesesMinimos - prog.mesesActuales;
            tooltipBarra = `Clases completadas · Faltan ~${mesesFaltantes} mes${mesesFaltantes !== 1 ? 'es' : ''} de permanencia en el grado`;
        }
        const gradoConColor = renderGradoConIndicador(a.grado);
        return { a, colorCinto, clasesEsteMes, totalAnio, clasesSugeridas, clasesRealizadas, pct, colorBarra, sugerenciaLabel, gradoConColor, prog, tooltipBarra };
    });

    // Ranking: ordenar por total trimestral (90 días) descendente
    alumnosConDatos.sort((x, y) => y.totalAnio - x.totalAnio);

    tbody.innerHTML = alumnosConDatos.map(({ a, clasesEsteMes, totalAnio, clasesSugeridas, clasesRealizadas, pct, colorBarra, sugerenciaLabel, gradoConColor, prog, tooltipBarra }, rankIdx) => {
        const colorCintoBorde = obtenerColorCinturon(a.grado);
        // Si las clases están completas pero falta tiempo, mostrar icono de reloj en la barra
        const barraExtra = tooltipBarra ? `<span title="${tooltipBarra}" style="font-size:12px; cursor:help;" >⏳</span>` : '';
        const puesto = rankIdx + 1;
        let puestoHtml;
        if (puesto === 1) {
            puestoHtml = `<div class="puesto-celda puesto-1"><span class="puesto-medalla">🥇</span><span class="puesto-label">1° Lugar</span></div>`;
        } else if (puesto === 2) {
            puestoHtml = `<div class="puesto-celda puesto-2"><span class="puesto-medalla">🥈</span><span class="puesto-label">2° Lugar</span></div>`;
        } else if (puesto === 3) {
            puestoHtml = `<div class="puesto-celda puesto-3"><span class="puesto-medalla">🥉</span><span class="puesto-label">3° Lugar</span></div>`;
        } else {
            puestoHtml = `<div class="puesto-celda puesto-normal"><span class="puesto-num">${puesto}°</span></div>`;
        }
        return `<tr>
            <td><img src="${a.foto || 'https://via.placeholder.com/50'}" class="foto-mini"></td>
            <td><div class="cinturon-cuadro" style="background:${colorCintoBorde}; border: 1px solid #555;"></div></td>
            <td style="text-align:center;">${puestoHtml}</td>
            <td onclick="verDetalleAsistenciaAnual(${a.id})" class="nombre-clickable" title="Ver detalle de asistencia">${a.nombre}</td>
            <td style="color:#b0b0b0;">${a.cat}</td>
            <td style="color:#ffffff; font-weight:bold;">${a.grado}</td>
            <td style="text-align:center; min-width:90px;">
                <span style="font-size:1.2em; font-weight:bold; color:#2ecc71;">${clasesEsteMes}</span>
                <span style="color:#555; margin:0 4px;">/</span>
                <span style="font-size:1.2em; font-weight:bold; color:#7eb8f7;">${totalAnio}</span>
            </td>
            <td style="min-width:80px;">${sugerenciaLabel}</td>
            <td style="min-width:180px;">
                ${clasesSugeridas > 0 ? `
                <div style="display:flex; align-items:center; gap:6px;" title="${tooltipBarra || ''}">
                    <span style="color:${colorBarra}; font-weight:bold; font-size:13px; min-width:22px;">${clasesRealizadas}</span>
                    <div style="flex:1; background:#2a2a2a; border-radius:4px; height:8px; min-width:100px;">
                        <div style="width:${pct}%; background:${colorBarra}; height:8px; border-radius:4px;"></div>
                    </div>
                    <span style="font-size:10px; color:#888; min-width:28px;">${pct}%</span>
                    ${barraExtra}
                </div>` : '<span style="color:#555; font-size:11px;">—</span>'}
            </td>
        </tr>`;
    }).join('');

    if (activos.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#555; padding:30px;">No hay alumnos activos registrados.</td></tr>`;
    }
}

function verDetalleAsistenciaAnual(id) {
    const a = alumnos.find(al => al.id === id);
    if (!a) return;

    if (limpiarAsistenciasAntiguas(a)) guardarAlumnoEnBD(a);

    document.querySelectorAll('.seccion').forEach(s => s.style.display = 'none');
    document.getElementById('sec-detalle-asistencia').style.display = 'block';

    const colorCinto = obtenerColorCinturon(a.grado);
    const porMes = obtenerAsistenciasPorMesAnual(a);
    const totalAnio = Object.values(porMes).reduce((sum, arr) => sum + arr.length, 0);
    const mesesConDatos = Object.keys(porMes).length;
    const hoy = new Date();
    const claveHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
    const clasesEsteMes = porMes[claveHoy] ? porMes[claveHoy].length : 0;

    const mesesOrdenados = Object.keys(porMes).sort((a, b) => b.localeCompare(a));

    let mesesHtml = '';
    if (mesesOrdenados.length === 0) {
        mesesHtml = `<div class="sin-clases-msg" style="font-size:15px; padding:20px 0;">No hay clases registradas en los últimos 12 meses.</div>`;
    } else {
        mesesHtml = mesesOrdenados.map(clave => {
            const [anio, mes] = clave.split('-');
            const clases = porMes[clave];
            const esActual = clave === claveHoy;

            const clasesHtml = clases.map(f => `
                <div class="clase-item">
                    <div class="clase-dot"></div>
                    <span>${f}</span>
                </div>`).join('');

            return `
            <div class="mes-card">
                <div class="mes-card-header">
                    <span>${nombreMes(mes)} ${anio}${esActual ? ' <span style="color:#fff; font-size:10px;">(Mes actual)</span>' : ''}</span>
                    <span class="badge-clases">${clases.length} clase${clases.length !== 1 ? 's' : ''}</span>
                </div>
                <div class="mes-card-body-scroll">
                    ${clasesHtml}
                </div>
            </div>`;
        }).join('');
    }

    let avisoHtml = '';
    if (mesesOrdenados.length > 0) {
        const masAntiguo = mesesOrdenados[mesesOrdenados.length - 1];
        const [anioV, mesV] = masAntiguo.split('-');
        const vencimiento = new Date(parseInt(anioV), parseInt(mesV) - 1 + 12, 1);
        const diasRestantes = Math.ceil((vencimiento - hoy) / (1000 * 60 * 60 * 24));
        if (diasRestantes <= 30) {
            avisoHtml = `<div class="aviso-mes-antiguo">⚠️ El registro de <strong>${nombreMes(mesV)} ${anioV}</strong> se eliminará automáticamente en <strong>${diasRestantes} día${diasRestantes !== 1 ? 's' : ''}</strong>.</div>`;
        }
    }

    // PROGRESO PARA EXAMEN
    const prog = calcularProgresoExamen(a);
    const clasesSugeridas = prog.clasesSugeridas;
    const clasesRealizadas = prog.clasesRealizadas;
    const clasesRestantes = Math.max(clasesSugeridas - clasesRealizadas, 0);
    const mesesMinimos = prog.mesesMinimos;
    const mesesActuales = prog.mesesActuales;
    const mesesFaltantes = Math.max(mesesMinimos - mesesActuales, 0);
    let estadoExamen = '✔ Listo para rendir examen';
    if (!prog.listo) {
        if (prog.pctClases >= 100 && mesesFaltantes > 0) {
            estadoExamen = `⏳ Clases completadas · Faltan ~${mesesFaltantes} mes${mesesFaltantes !== 1 ? 'es' : ''} de permanencia en el grado`;
        } else if (prog.pctTiempo >= 100 && clasesRestantes > 0) {
            estadoExamen = `📈 En progreso · Faltan ${clasesRestantes} clase${clasesRestantes !== 1 ? 's' : ''}`;
        } else {
            estadoExamen = `📈 En progreso`;
        }
    }
    const colorEstado = prog.listo ? '#2ecc71' : (prog.pctClases >= 100 ? '#f0a050' : '#f1c40f');

    const progresoExamenHtml = `
    <div class="progreso-examen-box">
        <h3 style="color:#e0e0e0; margin-bottom:18px;">🥋 Progreso para Próximo Examen</h3>
        <div class="resumen-anual">
            <div class="resumen-card">
                <span class="num" style="color:#7eb8f7;">${clasesSugeridas}</span>
                <span class="label">Clases sugeridas</span>
            </div>
            <div class="resumen-card">
                <span class="num" style="color:#2ecc71;">${clasesRealizadas}</span>
                <span class="label">Clases realizadas</span>
            </div>
            <div class="resumen-card">
                <span class="num" style="color:#f0a050;">${clasesRestantes}</span>
                <span class="label">Clases restantes</span>
            </div>
            ${mesesMinimos > 0 ? `
            <div class="resumen-card">
                <span class="num" style="color:${mesesFaltantes === 0 ? '#2ecc71' : '#f0a050'};">${mesesActuales}/${mesesMinimos}</span>
                <span class="label">Meses en grado</span>
            </div>` : ''}
        </div>
        <div style="margin-top:15px; padding:12px; border-radius:10px; background:#111; border:1px solid #333; text-align:center; font-weight:bold; color:${colorEstado};">
            ${estadoExamen}
        </div>
    </div>`;

    const contenido = document.getElementById('contenido-detalle-asistencia');
    contenido.innerHTML = `
        <div class="asistencia-detalle-contenedor" style="position:relative;">
            <div class="cinturon-esquina" style="background:${colorCinto}; border-bottom:2px solid #000; border-left:2px solid #000;"></div>
            <div class="asistencia-alumno-header">
                <img src="${a.foto || 'https://via.placeholder.com/80'}" style="width:80px; height:80px; border-radius:50%; object-fit:cover; border:3px solid var(--rojo);">
                <div>
                    <h2 style="color:#e0e0e0;">${a.nombre}</h2>
                    <p style="color:#aaa;">${a.grado} · ${a.cat}</p>
                </div>
            </div>
            ${avisoHtml}
            <div class="resumen-anual">
                <div class="resumen-card">
                    <span class="num" style="color:#2ecc71;">${clasesEsteMes}</span>
                    <span class="label">Clases este mes</span>
                </div>
                <div class="resumen-card">
                    <span class="num" style="color:#7eb8f7;">${totalAnio}</span>
                    <span class="label">Total últimos 12 meses</span>
                </div>
                <div class="resumen-card">
                    <span class="num" style="color:#f0a050;">${mesesConDatos}</span>
                    <span class="label">Meses con actividad</span>
                </div>
            </div>
            ${progresoExamenHtml}
            <h3 style="color:#c0c0c0; margin-bottom:15px;">Registro por mes (últimos 12 meses)</h3>
            <div class="meses-grid">
                ${mesesHtml}
            </div>
        </div>`;
}

// =============================================
// DASHBOARD GENERAL
// =============================================

function pintarDashboard() {
    const secDash = document.getElementById('sec-dashboard');
    if (!secDash) return;

    const hoy = new Date();
    const activos = alumnos.filter(a => !a.archivado);
    const archivados = alumnos.filter(a => a.archivado);

    // Asistencia hoy
    let asistenciaHoy = 0;
    activos.forEach(a => { if (contarMarcadosHoy(a.id) > 0) asistenciaHoy++; });
    const pctAsistencia = activos.length > 0 ? Math.round((asistenciaHoy / activos.length) * 100) : 0;

    // Pagos del mes
    const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth()+1).padStart(2,'0')}`;
    let totalRecaudadoMes = 0;
    activos.forEach(a => {
        if (a.pagos) a.pagos.forEach(p => {
            const partes = (p.fecha || '').split('/');
            if (partes.length === 3) {
                const clavePago = `${partes[2]}-${partes[1].padStart(2,'0')}`;
                if (clavePago === mesActual) totalRecaudadoMes += parseInt(String(p.monto).replace(/\D/g,'') || 0);
            }
        });
    });
    const pctPagos = activos.length > 0 ? Math.round((activos.filter(a => calcularEstadoPago(a).alDia).length / activos.length) * 100) : 0;
    const conAtraso = activos.filter(a => !calcularEstadoPago(a).alDia);
    const proximosExamenes = activos.filter(a => a.notificacionExamen && a.notificacionExamen !== 'sin-notificar');

    // Asistencia reciente (últimas 8 marcaciones)
    let asistenciasRecientes = [];
    activos.forEach(a => {
        if (a.fechasAsistencia) a.fechasAsistencia.slice(-3).forEach(f => asistenciasRecientes.push({ nombre: a.nombre, fecha: f, foto: a.foto }));
    });
    asistenciasRecientes = asistenciasRecientes.slice(-8).reverse();
    const recientes = [...activos].sort((a, b) => (b.id || 0) - (a.id || 0)).slice(0, 5);
    const catCount = { Adulto: 0, Juvenil: 0, 'Niño': 0 };
    activos.forEach(a => { if (catCount[a.cat] !== undefined) catCount[a.cat]++; });
    const fechaFormateada = hoy.toLocaleDateString('es-CL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    // ── CÁLCULOS PARA LAS 3 CARDS DE RANKING ──────────────────────────────

    // Top 3 Trimestral (últimos 90 días)
    const top3Trim = activos.map(a => {
        const porMesTrim = obtenerAsistenciasPorMes(a);
        const totalTrim = Object.values(porMesTrim).reduce((s, arr) => s + arr.length, 0);
        return { a, totalTrim };
    }).sort((x, y) => y.totalTrim - x.totalTrim).slice(0, 3);

    // Top 3 Anual (últimos 12 meses)
    const top3Anual = activos.map(a => {
        const porMesAnual = obtenerAsistenciasPorMesAnual(a);
        const totalAnio = Object.values(porMesAnual).reduce((s, arr) => s + arr.length, 0);
        return { a, totalAnio };
    }).sort((x, y) => y.totalAnio - x.totalAnio).slice(0, 3);

    // Próximos a Examen: pctReal >= 75
    const proximosAExamen = activos.filter(a => {
        const prog = calcularProgresoExamen(a);
        const sugerencia = obtenerClasesSugeridas(a.grado);
        if (sugerencia === 'CONSULTAR CON INSTRUCTOR A CARGO' || sugerencia === 'SIN DATOS REGISTRADOS') return false;
        return prog.pctReal >= 75;
    }).sort((a, b) => {
        const pA = calcularProgresoExamen(a).pctReal;
        const pB = calcularProgresoExamen(b).pctReal;
        return pB - pA;
    });

    const medallasTrim = ['🥇', '🥈', '🥉'];
    const coloresTrim = ['#f1c40f', '#b0b0b0', '#cd9a4a'];
    const coloresAnual = ['#f1c40f', '#b0b0b0', '#cd9a4a'];

    const rankingCardsHtml = `
    <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:16px; margin-bottom:24px;">

        <!-- CARD 1: TOP 3 TRIMESTRAL -->
        <div class="dash-card" onclick="mostrar('asistencia')" style="cursor:pointer;">
            <div class="dash-card-label">🏆 Top 3 Trimestral (90 días)</div>
            ${top3Trim.length === 0 ? '<p style="color:#555;font-size:13px;margin-top:10px;">Sin registros aún.</p>' :
            top3Trim.map(({a, totalTrim}, i) => `
                <div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #2a2a2a;">
                    <span style="font-size:1.5em;line-height:1;flex-shrink:0;">${medallasTrim[i]}</span>
                    <img src="${a.foto || 'https://via.placeholder.com/30'}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;border:1px solid ${coloresTrim[i]}44;">
                    <div style="flex:1;min-width:0;">
                        <div style="font-size:12px;font-weight:bold;color:#ddd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${a.nombre}</div>
                        <div style="font-size:10px;color:#666;">${a.grado}</div>
                    </div>
                    <span style="font-size:1.2em;font-weight:900;color:${coloresTrim[i]};flex-shrink:0;">${totalTrim}</span>
                </div>`).join('')}
        </div>

        <!-- CARD 2: TOP 3 ANUAL -->
        <div class="dash-card" onclick="mostrar('asistencia')" style="cursor:pointer;">
            <div class="dash-card-label">📆 Top 3 Anual (12 meses)</div>
            ${top3Anual.length === 0 ? '<p style="color:#555;font-size:13px;margin-top:10px;">Sin registros aún.</p>' :
            top3Anual.map(({a, totalAnio}, i) => `
                <div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #2a2a2a;">
                    <span style="font-size:1.5em;line-height:1;flex-shrink:0;">${medallasTrim[i]}</span>
                    <img src="${a.foto || 'https://via.placeholder.com/30'}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;border:1px solid ${coloresAnual[i]}44;">
                    <div style="flex:1;min-width:0;">
                        <div style="font-size:12px;font-weight:bold;color:#ddd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${a.nombre}</div>
                        <div style="font-size:10px;color:#666;">${a.grado}</div>
                    </div>
                    <span style="font-size:1.2em;font-weight:900;color:${coloresAnual[i]};flex-shrink:0;">${totalAnio}</span>
                </div>`).join('')}
        </div>

        <!-- CARD 3: PRÓXIMOS A EXAMEN -->
        <div class="dash-card" onclick="mostrar('examenes')" style="cursor:pointer;">
            <div class="dash-card-label">🥋 Próximos a Rendir Examen</div>
            ${proximosAExamen.length === 0 ? '<p style="color:#555;font-size:13px;margin-top:10px;">Ningún alumno ha alcanzado el 75% de progreso aún.</p>' :
            proximosAExamen.slice(0,5).map(a => {
                const prog = calcularProgresoExamen(a);
                const colorPct = prog.listo ? '#2ecc71' : (prog.pctReal >= 90 ? '#f1c40f' : '#e67e22');
                const estadoLabel = prog.listo ? '✅ Listo' : `${prog.pctReal}%`;
                return `
                <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #2a2a2a;">
                    <img src="${a.foto || 'https://via.placeholder.com/30'}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;border:1px solid var(--rojo)44;">
                    <div style="flex:1;min-width:0;">
                        <div style="font-size:12px;font-weight:bold;color:#ddd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${a.nombre}</div>
                        <div style="height:5px;background:#2a2a2a;border-radius:3px;margin-top:4px;"><div style="width:${prog.pctReal}%;height:5px;background:${colorPct};border-radius:3px;"></div></div>
                    </div>
                    <span style="font-size:11px;font-weight:bold;color:${colorPct};flex-shrink:0;min-width:36px;text-align:right;">${estadoLabel}</span>
                </div>`;
            }).join('')}
            ${proximosAExamen.length > 5 ? `<div style="text-align:center;color:#555;font-size:11px;margin-top:8px;">...y ${proximosAExamen.length-5} más</div>` : ''}
        </div>
    </div>`;

    secDash.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:20px; flex-wrap:wrap; gap:10px;">
        <div>
            <h1 style="margin:0; font-size:1.6em; color:#eee;">PANEL GENERAL</h1>
            <p style="margin:4px 0 0; color:#777; font-size:13px; text-transform:capitalize;">${fechaFormateada}</p>
        </div>
    </div>
    ${rankingCardsHtml}
    <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:16px; margin-bottom:24px;">
        <div class="dash-card" onclick="mostrar('alumnos')" style="cursor:pointer;">
            <div class="dash-card-label">Total Alumnos Activos</div>
            <div class="dash-card-num" style="color:#eee;">${activos.length}</div>
            <div style="margin-top:8px; color:#666; font-size:12px;">👥 ${catCount['Niño']} infantil · ${catCount['Juvenil']} juv. · ${catCount['Adulto']} adultos</div>
            <div style="display:flex;gap:3px;margin-top:12px;align-items:flex-end;height:28px;">
                ${Object.entries(catCount).map(([k,v]) => `<div style="background:var(--rojo);opacity:0.75;flex:1;border-radius:3px 3px 0 0;height:${activos.length>0?Math.max(4,Math.round((v/activos.length)*28)):4}px;" title="${k}: ${v}"></div>`).join('')}
            </div>
        </div>
        <div class="dash-card" onclick="mostrar('historicos')" style="cursor:pointer;">
            <div class="dash-card-label">Alumnos Archivados</div>
            <div class="dash-card-num" style="color:#666;">${archivados.length}</div>
            <div style="margin-top:18px; font-size:30px; text-align:center; color:#333;">🗄️</div>
        </div>
        <div class="dash-card" onclick="mostrar('asistencia')" style="cursor:pointer;">
            <div class="dash-card-label">Asistencia Hoy</div>
            <div class="dash-card-num" style="color:${pctAsistencia>=70?'#2ecc71':(pctAsistencia>=40?'#f1c40f':'#e74c3c')};">${pctAsistencia}%</div>
            <div style="margin-top:6px; color:#666; font-size:12px;">${asistenciaHoy} / ${activos.length} alumnos</div>
            <div style="margin-top:10px; background:#2a2a2a; border-radius:6px; height:8px;"><div style="width:${pctAsistencia}%; height:100%; background:${pctAsistencia>=70?'#2ecc71':(pctAsistencia>=40?'#f1c40f':'#e74c3c')}; border-radius:6px;"></div></div>
        </div>
        <div class="dash-card" onclick="mostrar('pagos')" style="cursor:pointer;">
            <div class="dash-card-label">Pagos al Día</div>
            <div class="dash-card-num" style="color:${pctPagos>=80?'#2ecc71':(pctPagos>=50?'#f1c40f':'#e74c3c')};">${pctPagos}%</div>
            <div style="margin-top:6px; color:#666; font-size:12px;">$${totalRecaudadoMes.toLocaleString('es-CL')} recaudado este mes</div>
            <div style="margin-top:10px; background:#2a2a2a; border-radius:6px; height:8px;"><div style="width:${pctPagos}%; height:100%; background:${pctPagos>=80?'#2ecc71':(pctPagos>=50?'#f1c40f':'#e74c3c')}; border-radius:6px;"></div></div>
        </div>
    </div>
    <div style="display:grid; grid-template-columns:1fr 300px; gap:16px; margin-bottom:20px;">
        <div style="background:var(--gris); border-radius:12px; padding:20px; border:1px solid var(--borde);">
            <h3 style="color:#eee; margin:0 0 14px; font-size:13px; text-transform:uppercase; letter-spacing:1px;">⚠️ Control de Pagos y Morosidad</h3>
            ${conAtraso.length === 0 ? '<p style="color:#555; font-size:13px;">Todos los alumnos están al día ✅</p>' : `
            <table style="margin-top:0;"><thead><tr><th>Alumno</th><th>Estado</th><th>Atraso</th></tr></thead><tbody>
            ${conAtraso.slice(0,6).map(a => { const est=calcularEstadoPago(a); return `<tr><td style="font-weight:bold;font-size:13px;">${a.nombre}</td><td><span style="color:${est.color};font-weight:bold;font-size:12px;">${est.mesesAtraso>1?'Moroso ('+est.mesesAtraso+'m)':'Pendiente'}</span></td><td style="color:${est.color};font-weight:bold;">${est.diasAtraso}d</td></tr>`; }).join('')}
            ${conAtraso.length>6?`<tr><td colspan="3" style="color:#555;font-size:12px;text-align:center;">...y ${conAtraso.length-6} más</td></tr>`:''}
            </tbody></table>`}
        </div>
        <div style="background:var(--gris); border-radius:12px; padding:20px; border:1px solid var(--borde);">
            <h3 style="color:#eee; margin:0 0 14px; font-size:13px; text-transform:uppercase; letter-spacing:1px;">📅 Asistencia Reciente</h3>
            ${asistenciasRecientes.length===0 ? '<p style="color:#555;font-size:13px;">Sin registros recientes.</p>' :
            asistenciasRecientes.map(r=>`<div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid #2a2a2a;"><img src="${r.foto||'https://via.placeholder.com/28'}" style="width:28px;height:28px;border-radius:50%;object-fit:cover;border:1px solid var(--rojo);"><div style="flex:1;min-width:0;"><div style="font-size:12px;font-weight:bold;color:#ddd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.nombre}</div><div style="font-size:10px;color:#666;">${r.fecha}</div></div><span style="background:#1a3a1a;color:#2ecc71;font-size:10px;padding:2px 6px;border-radius:8px;font-weight:bold;">✓</span></div>`).join('')}
        </div>
    </div>
    <div style="display:grid; grid-template-columns:1fr 300px; gap:16px;">
        <div style="background:var(--gris); border-radius:12px; padding:20px; border:1px solid var(--borde);">
            <h3 style="color:#eee; margin:0 0 14px; font-size:13px; text-transform:uppercase; letter-spacing:1px;">🥋 Próximos Exámenes de Grado</h3>
            ${proximosExamenes.length===0 ? '<p style="color:#555;font-size:13px;">No hay exámenes notificados.</p>' : `
            <table style="margin-top:0;"><thead><tr><th>Alumno</th><th>Grado Actual</th><th>Estado</th></tr></thead><tbody>
            ${proximosExamenes.slice(0,5).map(a => {
                const colorTextoGrado = obtenerColorTextoGrado(a.grado);
                const notifConfig={'notificado':{label:'Notificado',color:'#1a4a8a',text:'#7eb8f7'},'confirmado':{label:'✓ Confirmado',color:'#1a5c2a',text:'#2ecc71'},'pagado':{label:'Pagado',color:'#5c4a00',text:'#f1c40f'}};
                const nc=notifConfig[a.notificacionExamen]||notifConfig['notificado'];
                const gradoHtml=a.grado.replace(/\(([^)]+)\)/,`(<span style="color:${colorTextoGrado};font-weight:bold;">$1</span>)`);
                return `<tr><td style="font-weight:bold;font-size:13px;">${a.nombre}</td><td style="font-size:12px;">${gradoHtml}</td><td><span style="background:${nc.color};color:${nc.text};padding:3px 8px;border-radius:5px;font-size:11px;font-weight:bold;">${nc.label}</span></td></tr>`;
            }).join('')}
            </tbody></table>`}
        </div>
        <div style="background:var(--gris); border-radius:12px; padding:20px; border:1px solid var(--borde);">
            <h3 style="color:#eee; margin:0 0 14px; font-size:13px; text-transform:uppercase; letter-spacing:1px;">🆕 Alumnos Recientes</h3>
            ${recientes.map(a=>`<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid #2a2a2a;cursor:pointer;" onclick="verFicha(${a.id})"><img src="${a.foto||'https://via.placeholder.com/30'}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;border:1px solid var(--rojo);"><div><div style="font-size:13px;font-weight:bold;color:#ddd;">${a.nombre}</div><div style="font-size:10px;color:#666;">${a.fechaIngreso?new Date(a.fechaIngreso).toLocaleDateString('es-CL'):'—'}</div></div></div>`).join('')}
        </div>
    </div>`;
}

// =============================================
// MÓDULO: INSTRUCTORES CERTIFICADOS
// =============================================

function pintarInstructores() {
    const tbody = document.getElementById('lista-instructores');
    if (!tbody) return;
    if (instructores.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#555; padding:30px; font-style:italic;">No hay instructores registrados aún.</td></tr>`;
        return;
    }
    tbody.innerHTML = instructores.map(inst => {
        const colorCinto = obtenerColorCinturon(inst.grado);
        return `<tr>
            <td><img src="${inst.foto || 'https://via.placeholder.com/50'}" class="foto-mini"></td>
            <td><div class="cinturon-cuadro" style="background:${colorCinto}; border:1px solid #555;"></div></td>
            <td style="font-weight:bold; color:#eee;">${inst.nombre}</td>
            <td><span style="background:#2a1a00; color:#f1c40f; padding:3px 8px; border-radius:5px; font-size:12px; font-weight:bold;">${inst.titulo}</span></td>
            <td style="font-size:13px;">${inst.grado}</td>
            <td style="font-size:12px; color:#888;">${inst.especialidad || '—'}</td>
            <td style="text-align:center;">
                <button onclick="eliminarInstructor(${inst.id})" style="background:none; border:none; cursor:pointer; font-size:16px;" title="Eliminar instructor">🗑️</button>
            </td>
        </tr>`;
    }).join('');
}

function abrirModalInstructor() {
    document.getElementById('modal-instructor').style.display = 'block';
    document.getElementById('inst-grado').innerHTML = generarOpcionesGrados("1° Dan (Negro)");
    fotoInstructorBase64 = "";
}

function cerrarModalInstructor() {
    document.getElementById('modal-instructor').style.display = 'none';
    fotoInstructorBase64 = "";
}

function procesarFotoInstructor(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = (e) => { fotoInstructorBase64 = e.target.result; };
        reader.readAsDataURL(input.files[0]);
    }
}

function guardarInstructor() {
    const nombre = document.getElementById('inst-nombre').value.trim();
    if (!nombre) { alert('Ingresa el nombre del instructor.'); return; }
    const nuevo = {
        id: Date.now(),
        nombre: nombre,
        titulo: document.getElementById('inst-titulo').value,
        grado: document.getElementById('inst-grado').value,
        especialidad: document.getElementById('inst-especialidad').value,
        foto: fotoInstructorBase64
    };
    instructores.push(nuevo);
    cerrarModalInstructor();
    pintarInstructores();
    guardarInstructorEnBD(nuevo);
    // Limpiar campos
    document.getElementById('inst-nombre').value = '';
    document.getElementById('inst-especialidad').value = '';
}

function eliminarInstructor(id) {
    if (confirm('¿Eliminar este instructor del registro?')) {
        instructores = instructores.filter(i => i.id !== id);
        eliminarInstructorDeBD(id);
        pintarInstructores();
    }
}

// =============================================
// EDICIÓN DE NOMBRE E INSIGNIA DEL DOJO
// =============================================

function activarEdicionDojo() {
    const contenedor = document.getElementById('sidebar-dojo-contenedor');
    const nombreActual = document.getElementById('sidebar-dojo-nombre').innerText;
    const logoActual = document.getElementById('sidebar-dojo-logo').src;

    contenedor.ondblclick = null; // Evitar doble activación

    contenedor.innerHTML = `
        <div style="padding:6px 2px;">
            <label style="font-size:10px; color:#aaa; display:block; margin-bottom:3px;">Nombre del Dojo:</label>
            <input id="edit-dojo-nombre" type="text" value="${nombreActual}" style="width:100%; background:#222; border:1px solid var(--rojo); color:#fff; padding:6px 8px; border-radius:5px; font-size:12px; margin-bottom:8px; box-sizing:border-box; text-align:center;">
            <label style="font-size:10px; color:#aaa; display:block; margin-bottom:3px;">Nueva insignia:</label>
            <input id="edit-dojo-logo" type="file" accept="image/*" style="font-size:11px; color:#aaa; width:100%; margin-bottom:10px;">
            <div style="display:flex; gap:6px;">
                <button onclick="guardarEdicionDojo()" style="flex:1; background:var(--rojo); color:#fff; border:none; padding:7px 4px; border-radius:5px; cursor:pointer; font-size:11px; font-weight:bold;">💾 Guardar</button>
                <button onclick="cancelarEdicionDojo()" style="flex:1; background:#444; color:#ccc; border:none; padding:7px 4px; border-radius:5px; cursor:pointer; font-size:11px;">✕</button>
            </div>
        </div>
    `;
}

function guardarEdicionDojo() {
    const nuevoNombre = document.getElementById('edit-dojo-nombre').value.trim() || 'DOJO SAMURAI OLMUÉ JKA';
    const archivoLogo = document.getElementById('edit-dojo-logo').files[0];

    const configuracion = JSON.parse(localStorage.getItem('DolloDojoConfig') || '{}');
    configuracion.nombreDojo = nuevoNombre;

    if (archivoLogo) {
        const reader = new FileReader();
        reader.onload = (e) => {
            configuracion.logoDojo = e.target.result;
            guardarConfigDojoEnBD(configuracion);
            renderizarSidebarDojo(nuevoNombre, e.target.result);
        };
        reader.readAsDataURL(archivoLogo);
    } else {
        guardarConfigDojoEnBD(configuracion);
        const logoExistente = document.getElementById('sidebar-dojo-logo') ? document.getElementById('sidebar-dojo-logo').src : null;
        renderizarSidebarDojo(nuevoNombre, configuracion.logoDojo || logoExistente);
    }
}

function cancelarEdicionDojo() {
    apiGet('config_dojo').then(cfg => {
        renderizarSidebarDojo(cfg.nombreDojo || 'DOJO SAMURAI OLMUÉ JKA', cfg.logoDojo || 'DOJO SAMURAI OLMUE.png');
    }).catch(() => {
        renderizarSidebarDojo('DOJO SAMURAI OLMUÉ JKA', 'DOJO SAMURAI OLMUE.png');
    });
}

function renderizarSidebarDojo(nombre, logoSrc) {
    const contenedor = document.getElementById('sidebar-dojo-contenedor');
    contenedor.innerHTML = `
        <h2 id="sidebar-dojo-nombre" style="color:#ffffff;">${nombre}</h2>
        <img id="sidebar-dojo-logo" src="${logoSrc}" alt="Escudo Dojo" class="logo-sidebar">
    `;
    contenedor.ondblclick = activarEdicionDojo;
    contenedor.title = 'Doble clic para editar nombre e insignia';
}

function cargarConfigDojo() {
    // La config se carga desde BD en cargarDatosIniciales()
    // Esta función queda como stub para compatibilidad
}

// =============================================
// INICIO — Cargar datos desde la BD
// =============================================
(async function iniciarApp() {
    // Mostrar loader mientras se conecta a la BD
    const main = document.querySelector('.main');
    if (main) {
        const loader = document.createElement('div');
        loader.id = '_loader_inicial';
        loader.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:#121212;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:99999;overflow:hidden;';
        loader.innerHTML = '<div style="font-size:3em;">🥋</div><p style="color:#ccc;margin-top:12px;font-size:15px;">Cargando datos del Dojo...</p><div style="width:120px;height:3px;background:#333;border-radius:3px;margin-top:16px;overflow:hidden;"><div style="width:0%;height:100%;background:var(--rojo);border-radius:3px;animation:loadbar 1.2s infinite ease-in-out;"></div></div><style>@keyframes loadbar{0%{width:0%;margin-left:0}50%{width:80%}100%{width:0%;margin-left:100%}}</style>';
        document.body.appendChild(loader);
    }
    // Intentar migrar datos de localStorage si existen (primera vez)
    await migrarDesdeLocalStorage();
    // Cargar todos los datos desde la BD
    await cargarDatosIniciales();

    // ── Recarga automática cada 30 segundos ─────────────────────────────
    setInterval(async () => {
        try {
            const [alumnosData, instructoresData] = await Promise.all([
                apiGet('alumnos'),
                apiGet('instructores')
            ]);
            if (Array.isArray(alumnosData))      alumnos      = alumnosData;
            if (Array.isArray(instructoresData)) instructores = instructoresData;
            // Refrescar la vista activa silenciosamente
            const secActiva = document.querySelector('.seccion[style*="block"]');
            if (secActiva) {
                const id = secActiva.id.replace('sec-', '');
                if (id === 'alumnos')      pintarAlumnos();
                if (id === 'historicos')   pintarHistoricos();
                if (id === 'pagos')        pintarPagos();
                if (id === 'examenes')     pintarListaExamenes();
                if (id === 'asistencia')   pintarControlAsistencia();
                if (id === 'dashboard')    pintarDashboard();
                if (id === 'instructores') pintarInstructores();
            }
        } catch(e) { /* silencioso si no hay conexión */ }
    }, 30000);
})();

// =============================================
// MENÚ HAMBURGUESA MÓVIL
// =============================================

function toggleMobileMenu() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobile-overlay');
    const isOpen = sidebar.classList.contains('mobile-open');
    if (isOpen) {
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('visible');
    } else {
        sidebar.classList.add('mobile-open');
        overlay.classList.add('visible');
    }
}

function cerrarMobileMenu() {
    document.getElementById('sidebar').classList.remove('mobile-open');
    document.getElementById('mobile-overlay').classList.remove('visible');
}

// Cerrar menú al hacer clic en cualquier botón del sidebar en móvil
document.querySelectorAll('.sidebar button').forEach(btn => {
    btn.addEventListener('click', () => {
        if (window.innerWidth <= 768) cerrarMobileMenu();
    });
});

// =============================================
// CARDS MÓVIL — Renderizado dinámico
// =============================================

function esMobil() { return window.innerWidth <= 768; }

// Inyecta o quita el contenedor de cards según sección
function gestionarCardsMobil(secId) {
    if (!esMobil()) return;
    const sec = document.getElementById('sec-' + secId);
    if (!sec) return;
    if (!sec.querySelector('.mobile-cards-container')) {
        const div = document.createElement('div');
        div.className = 'mobile-cards-container';
        div.id = 'mobile-cards-' + secId;
        sec.appendChild(div);
    }
}

// CARDS DE ALUMNOS
function pintarCardsMobilAlumnos() {
    if (!esMobil()) return;
    gestionarCardsMobil('alumnos');
    const contenedor = document.getElementById('mobile-cards-alumnos');
    if (!contenedor) return;

    let activos = alumnos.filter(a => !a.archivado);
    if (filtroActual !== 'Todos') activos = activos.filter(a => a.cat === filtroActual);
    if (busquedaAlumnos) {
        const q = busquedaAlumnos.toLowerCase();
        activos = activos.filter(a => a.nombre.toLowerCase().includes(q));
    }
    activos = ordenarPorGrado(activos);

    if (activos.length === 0) {
        contenedor.innerHTML = '<p style="color:#555; text-align:center; padding:30px;">No hay alumnos.</p>';
        return;
    }

    contenedor.innerHTML = activos.map(a => {
        const colorCinto = obtenerColorCinturon(a.grado);
        const estado = calcularEstadoPago(a);
        const fechaEx = a.fechaExamen ? a.fechaExamen.split('-').reverse().join('/') : '---';
        const countHoy = contarMarcadosHoy(a.id);
        const esMarcado = countHoy > 0;
        const badgePago = `<div class="m-badge-pago" style="background:${estado.color}; color:${estado.adelantado ? '#fff' : (estado.alDia ? '#fff' : '#111')};" title="${estado.texto}">
            ${estado.adelantado ? '+' + estado.diasAFavor + 'd' : (estado.alDia ? '✓' : estado.diasAtraso + 'd')}
        </div>`;
        return `<div class="m-card">
            <div class="m-card-header">
                <img src="${a.foto || 'https://via.placeholder.com/50'}" class="m-card-foto">
                <div class="m-card-cinto" style="background:${colorCinto};"></div>
                <span class="m-card-nombre" onclick="verFicha(${a.id})">${a.nombre}</span>
                ${badgePago}
            </div>
            <div class="m-card-body">
                <div><div class="m-label">Categoría</div><div class="m-val">${a.cat}</div></div>
                <div><div class="m-label">Grado</div><div class="m-val" style="color:${obtenerColorTextoGrado(a.grado)}; font-weight:bold;">${a.grado}</div></div>
                <div><div class="m-label">Último Examen</div><div class="m-val">${fechaEx}</div></div>
                <div><div class="m-label">Asistencia</div><div class="m-val">${a.clasesDesdeExamen || 0} clases desde examen</div></div>
                ${esMarcado ? `<div style="grid-column:span 2;"><span class="etiqueta-marcado-hoy">✓ Asistió a ${countHoy} clase${countHoy > 1 ? 's' : ''} hoy</span></div>` : ''}
            </div>
            <div class="m-card-actions">
                <button class="btn-menos" onclick="restarAsistencia(${a.id})">−</button>
                <span class="num-clases">${a.clasesDesdeExamen || 0}</span>
                <button id="btn-plus-${a.id}" class="btn-mas${esMarcado ? ' btn-marcado-hoy' : ''}" onclick="sumarAsistencia(${a.id})">+</button>
            </div>
        </div>`;
    }).join('');
}

// CARDS DE EXÁMENES
function pintarCardsMobilExamenes() {
    if (!esMobil()) return;
    gestionarCardsMobil('examenes');
    const contenedor = document.getElementById('mobile-cards-examenes');
    if (!contenedor) return;

    let activos = alumnos.filter(a => !a.archivado);
    if (busquedaExamenes) {
        const q = busquedaExamenes.toLowerCase();
        activos = activos.filter(a => a.nombre.toLowerCase().includes(q));
    }

    const prioridadNotif = { 'notificado': 1, 'confirmado': 2, 'pagado': 3, 'sin-notificar': 4 };
    activos.sort((a, b) => {
        const pa = prioridadNotif[a.notificacionExamen || 'sin-notificar'] || 4;
        const pb = prioridadNotif[b.notificacionExamen || 'sin-notificar'] || 4;
        return pa - pb;
    });

    const notifConfig = {
        'sin-notificar': { label: 'Sin Notificar', color: '#555', text: '#aaa' },
        'notificado':    { label: 'Notificado',    color: '#1a4a8a', text: '#7eb8f7' },
        'confirmado':    { label: '✓ Confirmado',  color: '#1a5c2a', text: '#2ecc71' },
        'pagado':        { label: 'Pagado',         color: '#5c4a00', text: '#f1c40f' }
    };

    if (activos.length === 0) {
        contenedor.innerHTML = '<p style="color:#555; text-align:center; padding:30px;">No hay alumnos.</p>';
        return;
    }

    contenedor.innerHTML = activos.map(a => {
        const colorCinto = obtenerColorCinturon(a.grado);
        const fechaEx = a.fechaExamen ? a.fechaExamen.split('-').reverse().join('/') : 'Sin fecha';
        const notif = a.notificacionExamen || 'sin-notificar';
        const nc = notifConfig[notif] || notifConfig['sin-notificar'];
        return `<div class="m-card">
            <div class="m-card-header">
                <img src="${a.foto || 'https://via.placeholder.com/50'}" class="m-card-foto">
                <div class="m-card-cinto" style="background:${colorCinto};"></div>
                <span class="m-card-nombre" onclick="verHistorialExamenes(${a.id})">${a.nombre}</span>
                <span style="background:${nc.color}; color:${nc.text}; padding:4px 8px; border-radius:5px; font-size:10px; font-weight:bold; flex-shrink:0;">${nc.label}</span>
            </div>
            <div class="m-card-body">
                <div><div class="m-label">Grado Actual</div><div class="m-val" style="font-weight:bold; color:#fff;">${a.grado}</div></div>
                <div><div class="m-label">Último Examen</div><div class="m-val">${fechaEx}</div></div>
            </div>
            <div class="m-card-actions">
                <button onclick="toggleNotifMenu(${a.id})" style="background:${nc.color}; color:${nc.text}; border:1px solid ${nc.text}44; padding:8px 12px; border-radius:5px; cursor:pointer; font-size:12px; font-weight:bold;">
                    ${nc.label} ▾
                </button>
                <div id="notif-menu-${a.id}" style="display:none; background:#222; border:1px solid #444; border-radius:6px; overflow:hidden; min-width:130px; box-shadow:0 4px 12px #000a; position:fixed; z-index:9999;">
                    <div onclick="setNotifExamen(${a.id},'sin-notificar')" style="padding:8px 12px; cursor:pointer; color:#aaa; font-size:12px; border-bottom:1px solid #333;">Sin Notificar</div>
                    <div onclick="setNotifExamen(${a.id},'notificado')" style="padding:8px 12px; cursor:pointer; color:#7eb8f7; font-size:12px; border-bottom:1px solid #333;">Notificado</div>
                    <div onclick="setNotifExamen(${a.id},'confirmado')" style="padding:8px 12px; cursor:pointer; color:#2ecc71; font-size:12px; border-bottom:1px solid #333;">✓ Confirmado</div>
                    <div onclick="setNotifExamen(${a.id},'pagado')" style="padding:8px 12px; cursor:pointer; color:#f1c40f; font-size:12px;">Pagado</div>
                </div>
                <button onclick="abrirModalExamen(${a.id})" class="btn-nuevo" style="padding:8px 12px; font-size:12px;">+ Examen</button>
            </div>
        </div>`;
    }).join('');
}

// CARDS DE HISTÓRICOS
function pintarCardsMobilHistoricos() {
    if (!esMobil()) return;
    gestionarCardsMobil('historicos');
    const contenedor = document.getElementById('mobile-cards-historicos');
    if (!contenedor) return;
    const historicos = alumnos.filter(a => a.archivado);
    if (historicos.length === 0) {
        contenedor.innerHTML = '<p style="color:#555; text-align:center; padding:30px;">No hay alumnos archivados.</p>';
        return;
    }
    contenedor.innerHTML = historicos.map(a => {
        const colorCinto = obtenerColorCinturon(a.grado);
        const ultima = a.fechasAsistencia && a.fechasAsistencia.length > 0 ? a.fechasAsistencia[a.fechasAsistencia.length - 1] : 'Sin registros';
        return `<div class="m-card">
            <div class="m-card-header">
                <img src="${a.foto || 'https://via.placeholder.com/50'}" class="m-card-foto">
                <div class="m-card-cinto" style="background:${colorCinto};"></div>
                <span class="m-card-nombre">${a.nombre}</span>
            </div>
            <div class="m-card-body" style="margin-bottom:8px;">
                <div><div class="m-label">Última Clase</div><div class="m-val">${ultima}</div></div>
            </div>
            <div class="m-card-actions">
                <button onclick="reintegrar(${a.id})" class="btn-reintegrar" style="padding:8px 12px; font-size:12px;">🔄 Reintegrar</button>
                <button onclick="eliminarPermanente(${a.id})" class="btn-nuevo" style="padding:8px 12px; font-size:12px;">🗑️ Eliminar</button>
            </div>
        </div>`;
    }).join('');
}

// CARDS DE ASISTENCIA
function pintarCardsMobilAsistencia() {
    if (!esMobil()) return;
    gestionarCardsMobil('asistencia');
    const contenedor = document.getElementById('mobile-cards-asistencia');
    if (!contenedor) return;

    let activos = alumnos.filter(a => !a.archivado);
    if (filtroAsistencia !== 'Todos') {
        activos = activos.filter(a => {
            const cat = (a.cat || '').toLowerCase();
            if (filtroAsistencia === 'Adulto') return cat.includes('adult');
            if (filtroAsistencia === 'Juvenil') return cat.includes('juven');
            if (filtroAsistencia === 'Niño') return (cat.includes('niñ') || cat.includes('nin') || cat.includes('inf'));
            return true;
        });
    }
    if (busquedaAsistencia) {
        const q = busquedaAsistencia.toLowerCase();
        activos = activos.filter(a => a.nombre.toLowerCase().includes(q));
    }

    const hoy = new Date();
    const claveHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;

    const alumnosConDatos = activos.map(a => {
        const porMes = obtenerAsistenciasPorMes(a);
        const totalTrim = Object.values(porMes).reduce((s, arr) => s + arr.length, 0);
        const clasesEsteMes = porMes[claveHoy] ? porMes[claveHoy].length : 0;
        const prog = calcularProgresoExamen(a);
        return { a, totalTrim, clasesEsteMes, prog };
    }).sort((x, y) => y.totalTrim - x.totalTrim);

    if (alumnosConDatos.length === 0) {
        contenedor.innerHTML = '<p style="color:#555; text-align:center; padding:30px;">No hay alumnos.</p>';
        return;
    }

    const medallasPuesto = ['🥇', '🥈', '🥉'];
    contenedor.innerHTML = alumnosConDatos.map(({ a, totalTrim, clasesEsteMes, prog }, idx) => {
        const colorCinto = obtenerColorCinturon(a.grado);
        const puestoIcon = idx < 3 ? medallasPuesto[idx] : `${idx + 1}°`;
        const sugerenciaTexto = obtenerClasesSugeridas(a.grado);
        let clasesSugeridas = 0;
        if (sugerenciaTexto && sugerenciaTexto !== 'CONSULTAR CON INSTRUCTOR A CARGO' && sugerenciaTexto !== 'SIN DATOS REGISTRADOS') {
            const match = sugerenciaTexto.match(/\d+/);
            if (match) clasesSugeridas = parseInt(match[0]);
        }
        return `<div class="m-card">
            <div class="m-card-header">
                <img src="${a.foto || 'https://via.placeholder.com/50'}" class="m-card-foto">
                <div class="m-card-cinto" style="background:${colorCinto};"></div>
                <span class="m-card-nombre" onclick="verDetalleAsistenciaAnual(${a.id})">${a.nombre}</span>
                <span style="font-size:1.4em; flex-shrink:0;">${puestoIcon}</span>
            </div>
            <div class="m-card-body">
                <div><div class="m-label">Categoría</div><div class="m-val">${a.cat}</div></div>
                <div><div class="m-label">Grado</div><div class="m-val" style="color:${obtenerColorTextoGrado(a.grado)}; font-weight:bold;">${a.grado}</div></div>
                <div><div class="m-label">Clases este mes</div><div class="m-val" style="color:#2ecc71; font-weight:bold;">${clasesEsteMes}</div></div>
                <div><div class="m-label">Total trimestral</div><div class="m-val" style="color:#7eb8f7; font-weight:bold;">${totalTrim}</div></div>
                ${clasesSugeridas > 0 ? `<div style="grid-column:span 2;">
                    <div class="m-label" style="margin-bottom:4px;">Progreso examen: ${prog.pctReal}%</div>
                    <div style="background:#2a2a2a; border-radius:4px; height:6px; width:100%;">
                        <div style="width:${prog.pctReal}%; background:${prog.colorBarra}; height:6px; border-radius:4px;"></div>
                    </div>
                </div>` : ''}
            </div>
        </div>`;
    }).join('');
}

// CARDS DE INSTRUCTORES
function pintarCardsMobilInstructores() {
    if (!esMobil()) return;
    gestionarCardsMobil('instructores');
    const contenedor = document.getElementById('mobile-cards-instructores');
    if (!contenedor) return;
    if (instructores.length === 0) {
        contenedor.innerHTML = '<p style="color:#555; text-align:center; padding:30px;">No hay instructores registrados.</p>';
        return;
    }
    contenedor.innerHTML = instructores.map(inst => {
        const colorCinto = obtenerColorCinturon(inst.grado);
        return `<div class="m-card">
            <div class="m-card-header">
                <img src="${inst.foto || 'https://via.placeholder.com/50'}" class="m-card-foto">
                <div class="m-card-cinto" style="background:${colorCinto};"></div>
                <span class="m-card-nombre">${inst.nombre}</span>
                <span style="background:#2a1a00; color:#f1c40f; padding:3px 8px; border-radius:5px; font-size:11px; font-weight:bold; flex-shrink:0;">${inst.titulo}</span>
            </div>
            <div class="m-card-body">
                <div><div class="m-label">Grado</div><div class="m-val" style="font-weight:bold;">${inst.grado}</div></div>
                <div><div class="m-label">Especialidad</div><div class="m-val">${inst.especialidad || '—'}</div></div>
            </div>
            <div class="m-card-actions">
                <button onclick="eliminarInstructor(${inst.id})" style="background:none; border:1px solid #555; color:#aaa; padding:6px 12px; border-radius:5px; cursor:pointer; font-size:13px;">🗑️ Eliminar</button>
            </div>
        </div>`;
    }).join('');
}

// Sincronizar logo y nombre del dojo en topbar móvil
function sincronizarTopbarMobil(nombre, logo) {
    nombre = nombre || 'DOJO SAMURAI OLMUÉ JKA';
    logo   = logo   || 'DOJO SAMURAI OLMUE.png';
    const tituloEl = document.getElementById('mobile-dojo-titulo');
    const logoEl   = document.getElementById('mobile-logo');
    if (tituloEl) tituloEl.textContent = nombre;
    if (logoEl)   logoEl.src = logo;
}

// =============================================
// PATCH: llamar cards móvil después de cada render
// =============================================

const _pintarAlumnos = pintarAlumnos;
pintarAlumnos = function() {
    _pintarAlumnos();
    pintarCardsMobilAlumnos();
};

const _pintarListaExamenes = pintarListaExamenes;
pintarListaExamenes = function() {
    _pintarListaExamenes();
    pintarCardsMobilExamenes();
};

const _pintarHistoricos = pintarHistoricos;
pintarHistoricos = function() {
    _pintarHistoricos();
    pintarCardsMobilHistoricos();
};

const _pintarControlAsistencia = pintarControlAsistencia;
pintarControlAsistencia = function() {
    _pintarControlAsistencia();
    pintarCardsMobilAsistencia();
};

const _pintarInstructores = pintarInstructores;
pintarInstructores = function() {
    _pintarInstructores();
    pintarCardsMobilInstructores();
};

// Inicializar topbar móvil
sincronizarTopbarMobil();

// Actualizar topbar cuando se guarda config dojo
const _renderizarSidebarDojo = renderizarSidebarDojo;
renderizarSidebarDojo = function(nombre, logoSrc) {
    _renderizarSidebarDojo(nombre, logoSrc);
    sincronizarTopbarMobil(nombre, logoSrc);
};
