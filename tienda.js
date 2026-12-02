// ==========================================================================
// TIENDA — configuración y carrito compartidos por el home y el checkout.
// Se carga ANTES de logica.js / checkout.js en las dos páginas.
//
// El precio, las tiras por paquete, el domicilio, los sabores y el fondo se
// editan desde el panel de administración (bolis-backend/admin). Aquí:
//   1. Se arranca al instante con la última configuración vista en este
//      navegador (o, la primera vez, con los valores de fábrica de abajo).
//   2. Se pide la configuración vigente al servidor y, si cambió, se repinta.
// El total que se cobra lo calcula siempre el backend; si no coincide con lo
// que vio el cliente, el backend rechaza el pedido y manda el precio nuevo.
// ==========================================================================
const Tienda = (() => {
    const API_BASE_URL = 'https://bolis-backend.onrender.com';
    // Misma API, pero pasando por Vercel (ver "rewrites" en vercel.json): es
    // del mismo dominio y Vercel guarda copia, así responde aunque el backend
    // gratis esté dormido.
    const API_MISMO_DOMINIO = '/api-publica';
    const WHATSAPP_NEGOCIO = '573193833335';

    const CLAVE_CARRITO = 'carritoBolis';
    const CLAVE_CONFIG = 'bolisConfig';
    const PRODUCTO_ID = 'combo5x';

    // Valores de fábrica: deben coincidir con bolis-backend/src/config/catalogo.js
    const CONFIG_DE_FABRICA = {
        precio_paquete: 24000,
        tiras_por_paquete: 12,
        costo_envio: 0,
        producto_clave: 'Tira combo 5 sabores (docena)',
        paquetes_max_por_pedido: 500,
        fondos: { escritorio: null, movil: null },
        sabores: [
            { id: 'banana', nombre: 'Banana', color: '#ff2d87', descripcion: 'Sí... es fucsia. Nosotros tampoco sabemos por qué, pero sabe increíblemente a banana.' },
            { id: 'chicle', nombre: 'Chicle', color: '#29bdff', descripcion: 'Crea y despierta recuerdos. Dulce, intenso y nunca pierde su sabor.' },
            { id: 'coco', nombre: 'Coco', color: '#e2e8f0', descripcion: 'No incluye playa... pero el sabor hace el resto.' },
            { id: 'mantecado', nombre: 'Mantecado', color: '#ffbf00', descripcion: 'El sabor de siempre: cremoso, suave e imposible de olvidar.' },
            { id: 'champagne', nombre: 'Champagne', color: '#b06cff', descripcion: 'Refrescante, diferente y con un toque elegante que lo hace único.' },
        ],
    };

    // ----------------------------------------------------------------------
    // Configuración
    // ----------------------------------------------------------------------
    const esEnteroEntre = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

    // No se confía a ciegas en lo que llega (ni del servidor ni de
    // localStorage): si algo no tiene la forma esperada, se descarta todo.
    function configValida(c) {
        return Boolean(c) && typeof c === 'object'
            && esEnteroEntre(c.precio_paquete, 0, 10000000)
            && esEnteroEntre(c.tiras_por_paquete, 1, 100)
            && esEnteroEntre(c.costo_envio, 0, 1000000)
            && Array.isArray(c.sabores) && c.sabores.length >= 1 && c.sabores.length <= 8
            && c.sabores.every(s => s && typeof s.nombre === 'string' && typeof s.descripcion === 'string'
                && typeof s.id === 'string' && /^#[0-9a-f]{6}$/i.test(s.color));
    }

    function completar(c) {
        return {
            ...CONFIG_DE_FABRICA,
            ...c,
            fondos: { ...CONFIG_DE_FABRICA.fondos, ...(c.fondos || {}) },
        };
    }

    function leerConfigGuardada() {
        try {
            const guardada = JSON.parse(localStorage.getItem(CLAVE_CONFIG));
            return configValida(guardada) ? completar(guardada) : null;
        } catch (e) {
            return null;
        }
    }

    let config = leerConfigGuardada() || CONFIG_DE_FABRICA;
    let baseApi = API_MISMO_DOMINIO; // cuál de las dos direcciones respondió
    const oyentes = [];

    /** Avisa a la página cada vez que la configuración cambia, para repintar. */
    function alCambiar(funcion) {
        oyentes.push(funcion);
    }

    function fijarConfig(nueva) {
        if (!configValida(nueva)) return false;
        const completa = completar(nueva);
        const cambio = JSON.stringify(completa) !== JSON.stringify(config);
        config = completa;
        try { localStorage.setItem(CLAVE_CONFIG, JSON.stringify(config)); } catch (e) { /* sin almacenamiento */ }
        if (cambio) {
            guardarPaquetes(leerPaquetes()); // el nombre guardado en el carrito puede haber cambiado
            oyentes.forEach(f => f(config));
        }
        aplicarFondo();
        return true;
    }

    async function pedirJson(url, milisegundos) {
        const control = new AbortController();
        const limite = setTimeout(() => control.abort(), milisegundos);
        try {
            const respuesta = await fetch(url, { signal: control.signal });
            if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
            return await respuesta.json();
        } finally {
            clearTimeout(limite);
        }
    }

    /**
     * Trae la configuración vigente. Primero por el mismo dominio (rápido, con
     * copia en Vercel); si eso no existe (por ejemplo en Live Server), directo
     * al backend, lo que de paso lo despierta. Si nada responde, la página
     * sigue con lo que ya tenía.
     */
    async function cargarConfig() {
        const intentos = [[API_MISMO_DOMINIO, 8000], [`${API_BASE_URL}/api/publico`, 60000]];
        for (const [base, espera] of intentos) {
            try {
                const recibida = await pedirJson(`${base}/config`, espera);
                if (configValida(recibida)) {
                    baseApi = base;
                    fijarConfig(recibida);
                    return config;
                }
            } catch (e) { /* se prueba la siguiente dirección */ }
        }
        return config;
    }

    // ----------------------------------------------------------------------
    // Fondo: si desde el panel subieron una imagen, reemplaza a la de fábrica.
    // Primero se descarga y solo entonces se cambia, para que nunca se vea un
    // hueco. El CSS usa la variable --fondo-img (ver .fondo).
    // ----------------------------------------------------------------------
    function aplicarFondo() {
        const capa = document.querySelector('.fondo');
        if (!capa) return;

        const esMovil = window.matchMedia('(max-width: 768px)').matches;
        const version = esMovil ? config.fondos.movil : config.fondos.escritorio;
        if (!version) {
            capa.style.removeProperty('--fondo-img');
            return;
        }
        const url = `${baseApi}/imagen/${esMovil ? 'fondo-movil' : 'fondo-escritorio'}?v=${version}`;
        if (capa.dataset.fondo === url) return;

        const prueba = new Image();
        prueba.onload = () => {
            capa.dataset.fondo = url;
            capa.style.setProperty('--fondo-img', `url("${url}")`);
        };
        prueba.src = url;
    }

    // ----------------------------------------------------------------------
    // Carrito (un solo producto: se guarda cuántos paquetes)
    // ----------------------------------------------------------------------
    function limpiarCantidad(valor) {
        const n = Math.floor(Number(valor));
        if (!Number.isFinite(n) || n < 0) return 0;
        return Math.min(n, config.paquetes_max_por_pedido);
    }

    // localStorage puede fallar (modo privado, almacenamiento bloqueado):
    // en ese caso el carrito simplemente vive en memoria durante la visita.
    let respaldoEnMemoria = 0;

    function leerPaquetes() {
        try {
            const guardado = JSON.parse(localStorage.getItem(CLAVE_CARRITO)) || {};
            return limpiarCantidad(guardado[PRODUCTO_ID] && guardado[PRODUCTO_ID].cantidad);
        } catch (e) {
            return respaldoEnMemoria;
        }
    }

    function guardarPaquetes(valor) {
        const paquetes = limpiarCantidad(valor);
        respaldoEnMemoria = paquetes;
        try {
            if (paquetes === 0) {
                localStorage.removeItem(CLAVE_CARRITO);
            } else {
                localStorage.setItem(CLAVE_CARRITO, JSON.stringify({
                    [PRODUCTO_ID]: { nombre: nombreProducto(paquetes), precioDocena: config.precio_paquete, cantidad: paquetes },
                }));
            }
        } catch (e) { /* sin almacenamiento: queda en memoria */ }
        return paquetes;
    }

    function vaciar() {
        guardarPaquetes(0);
    }

    // ----------------------------------------------------------------------
    // Textos y cuentas (todo sale de la configuración)
    // ----------------------------------------------------------------------
    function formatoCOP(valor) {
        return '$' + Number(valor).toLocaleString('es-CO');
    }

    /** Cómo se llama la unidad de venta: "docena", "media docena" o "paquete". */
    function unidad(cantidad = 1) {
        const plural = cantidad !== 1;
        if (config.tiras_por_paquete === 12) return plural ? 'docenas' : 'docena';
        if (config.tiras_por_paquete === 6) return plural ? 'medias docenas' : 'media docena';
        return plural ? 'paquetes' : 'paquete';
    }

    function tiras(paquetes) {
        return paquetes * config.tiras_por_paquete;
    }

    /** "12 tiras x5 mini bolis" */
    function nombreProducto(paquetes = 1) {
        return `${tiras(paquetes)} tiras x${config.sabores.length} mini bolis`;
    }

    function subtotal(paquetes) {
        return paquetes * config.precio_paquete;
    }

    function total(paquetes) {
        return subtotal(paquetes) + config.costo_envio;
    }

    // El backend gratis (Render) se duerme tras 15 minutos sin uso y tarda
    // hasta un minuto en despertar. Esta llamada lo despierta mientras la
    // persona mira la página, para que su pedido no tenga que esperar.
    function despertarBackend() {
        try {
            fetch(`${API_BASE_URL}/health`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
        } catch (e) { /* sin red: no pasa nada */ }
    }

    document.addEventListener('DOMContentLoaded', aplicarFondo);

    return {
        API_BASE_URL, WHATSAPP_NEGOCIO,
        get config() { return config; },
        alCambiar, fijarConfig, cargarConfig,
        limpiarCantidad, leerPaquetes, guardarPaquetes, vaciar,
        formatoCOP, unidad, tiras, nombreProducto, subtotal, total,
        despertarBackend,
    };
})();
