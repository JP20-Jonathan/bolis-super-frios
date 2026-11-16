// ==========================================================================
// TIENDA — configuración y carrito compartidos por el home y el checkout.
// Se carga ANTES de logica.js / checkout.js en las dos páginas.
//
// El precio de aquí es solo lo que se MUESTRA: el total real lo calcula el
// backend con su propio catálogo (bolis-backend/src/config/catalogo.js).
// Si cambia el precio hay que cambiarlo en los dos sitios.
// ==========================================================================
const Tienda = (() => {
    const API_BASE_URL = 'https://bolis-backend.onrender.com';
    const WHATSAPP_NEGOCIO = '573193833335';

    const PRECIO_POR_DOCENA = 24000; // 1 docena = 12 tiras x5 mini bolis
    const COSTO_DOMICILIO = 0;
    const TIRAS_POR_DOCENA = 12;
    const MAX_DOCENAS = 500; // mismo tope que valida el backend

    const CLAVE_CARRITO = 'carritoBolis';
    const PRODUCTO_ID = 'combo5x';
    // Texto exacto con el que el backend reconoce el producto en su catálogo.
    const PRODUCTO_BACKEND = 'Tira combo 5 sabores (docena)';

    // Convierte cualquier cosa (texto, decimales, negativos, basura que haya
    // quedado en localStorage) en un número entero de docenas entre 0 y el tope.
    function limpiarCantidad(valor) {
        const n = Math.floor(Number(valor));
        if (!Number.isFinite(n) || n < 0) return 0;
        return Math.min(n, MAX_DOCENAS);
    }

    // localStorage puede fallar (modo privado, almacenamiento bloqueado):
    // en ese caso el carrito simplemente vive en memoria durante la visita.
    let respaldoEnMemoria = 0;

    function leerDocenas() {
        try {
            const guardado = JSON.parse(localStorage.getItem(CLAVE_CARRITO)) || {};
            return limpiarCantidad(guardado[PRODUCTO_ID] && guardado[PRODUCTO_ID].cantidad);
        } catch (e) {
            return respaldoEnMemoria;
        }
    }

    function guardarDocenas(valor) {
        const docenas = limpiarCantidad(valor);
        respaldoEnMemoria = docenas;
        try {
            if (docenas === 0) {
                localStorage.removeItem(CLAVE_CARRITO);
            } else {
                localStorage.setItem(CLAVE_CARRITO, JSON.stringify({
                    [PRODUCTO_ID]: {
                        nombre: nombreProducto(docenas),
                        precioDocena: PRECIO_POR_DOCENA,
                        cantidad: docenas,
                    },
                }));
            }
        } catch (e) { /* sin almacenamiento: queda en memoria */ }
        return docenas;
    }

    function vaciar() {
        guardarDocenas(0);
    }

    function nombreProducto(docenas) {
        return `${docenas * TIRAS_POR_DOCENA} tiras x5 mini bolis`;
    }

    function formatoCOP(valor) {
        return '$' + Number(valor).toLocaleString('es-CO');
    }

    function subtotal(docenas) {
        return docenas * PRECIO_POR_DOCENA;
    }

    // El backend gratis (Render) se duerme tras 15 minutos sin uso y tarda
    // hasta un minuto en despertar. Esta llamada lo despierta mientras la
    // persona mira la página, para que su pedido no tenga que esperar.
    function despertarBackend() {
        try {
            fetch(`${API_BASE_URL}/health`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
        } catch (e) { /* sin red: no pasa nada */ }
    }

    return {
        API_BASE_URL, WHATSAPP_NEGOCIO, PRECIO_POR_DOCENA, COSTO_DOMICILIO,
        TIRAS_POR_DOCENA, MAX_DOCENAS, PRODUCTO_BACKEND,
        limpiarCantidad, leerDocenas, guardarDocenas, vaciar,
        nombreProducto, formatoCOP, subtotal, despertarBackend,
    };
})();
