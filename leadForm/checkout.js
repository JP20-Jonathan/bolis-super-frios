// ==========================================================================
// CHECKOUT — formulario de pedido
// Depende de ../tienda.js (configuración + carrito), que se carga antes.
//
// Contrato con el backend (POST /api/pedidos): los nombres de los campos del
// payload NO se pueden cambiar sin cambiar también bolis-backend.
// ==========================================================================
const TIEMPO_MAXIMO_ENVIO_MS = 70000; // el backend gratis puede tardar ~1 min en despertar
const AVISO_SERVIDOR_LENTO_MS = 8000;

let procesandoPedido = false;
let docenas = Math.max(1, Tienda.leerPaquetes()); // paquetes pedidos (docenas, si el paquete es de 12). Mínimo 1

// Identifica ESTE intento de pedido. Si el envío falla y la persona reintenta
// sin cambiar nada, viaja la misma clave y el backend no crea un duplicado.
// Se renueva en cuanto cambia cualquier dato del pedido.
let claveIdempotencia = null;

const $ = (id) => document.getElementById(id);

document.addEventListener('DOMContentLoaded', () => {
    inicializarCantidad();
    inicializarValidaciones();
    cargarDatosRecordados();
    $('clientOrderForm').addEventListener('submit', enviarPedido);
    $('clientOrderForm').addEventListener('input', () => { claveIdempotencia = null; });
    $('btnWhatsappCliente').addEventListener('click', enviarPorWhatsApp);

    // Si el precio, el paquete o el domicilio cambian, se repinta el resumen
    Tienda.alCambiar(() => fijarDocenas(docenas));
    // Trae la configuración vigente y despierta el backend mientras la
    // persona llena el formulario
    Tienda.cargarConfig();
    Tienda.despertarBackend();
});

// Avisa (diálogo nativo del navegador) si se intenta cerrar o recargar la
// página mientras el pedido todavía se está enviando
window.addEventListener('beforeunload', (event) => {
    if (procesandoPedido) {
        event.preventDefault();
        event.returnValue = '';
    }
});

// ==========================================================================
// CANTIDAD Y TOTALES
// ==========================================================================
function inicializarCantidad() {
    const input = $('cantidadDocenas');

    $('btnMenos').addEventListener('click', () => fijarDocenas(docenas - 1));
    $('btnMas').addEventListener('click', () => fijarDocenas(docenas + 1));
    input.addEventListener('change', () => fijarDocenas(input.value));
    input.addEventListener('focus', () => input.select());
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
    });

    fijarDocenas(docenas);
}

function fijarDocenas(valor) {
    const c = Tienda.config;
    docenas = Tienda.guardarPaquetes(Math.max(1, Tienda.limpiarCantidad(valor)));
    claveIdempotencia = null;

    const total = totalAPagar();
    $('cantidadDocenas').max = c.paquetes_max_por_pedido;
    $('cantidadDocenas').value = docenas;
    $('cantidadDocenas').setAttribute('aria-label', `Cantidad de ${Tienda.unidad(2)}`);
    $('btnMenos').disabled = docenas <= 1;
    $('btnMas').disabled = docenas >= c.paquetes_max_por_pedido;
    $('itemNombre').textContent = `${Tienda.unidad(1).charAt(0).toUpperCase()}${Tienda.unidad(1).slice(1)} de tiras x${c.sabores.length} mini bolis`;
    $('itemDetalle').textContent = `${Tienda.tiras(docenas)} tiras · ${Tienda.formatoCOP(c.precio_paquete)} la ${Tienda.unidad(1)}`;
    $('precioSubtotal').textContent = Tienda.formatoCOP(Tienda.subtotal(docenas));
    $('precioDomicilio').textContent = c.costo_envio > 0 ? Tienda.formatoCOP(c.costo_envio) : 'Sin costo';
    $('precioTotal').textContent = Tienda.formatoCOP(total);
    $('btnEnviarPedido').textContent = `Enviar pedido · ${Tienda.formatoCOP(total)}`;
}

function totalAPagar() {
    return Tienda.total(docenas);
}

// ==========================================================================
// VALIDACIONES DEL FORMULARIO
// ==========================================================================
const RE_SOLO_LETRAS = /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ\s]+$/;

function inicializarValidaciones() {
    const nombre = $('nombreCliente');
    const celular = $('celularCliente');

    nombre.addEventListener('input', () => {
        nombre.value = nombre.value.replace(/[^A-Za-zÁÉÍÓÚÜáéíóúüÑñ\s]/g, '');
        nombre.setCustomValidity('');
    });

    celular.addEventListener('input', () => {
        celular.value = celular.value.replace(/\D/g, '').slice(0, 10);
        celular.setCustomValidity('');
    });
}

// Pone mensajes claros en español y deja que el navegador los muestre junto
// al campo que falla. Devuelve true si todo el formulario es válido.
function validarFormulario() {
    const form = $('clientOrderForm');
    const nombre = $('nombreCliente');
    const celular = $('celularCliente');

    const valorNombre = nombre.value.trim();
    if (valorNombre.length < 2) {
        nombre.setCustomValidity('Escribe tu nombre completo.');
    } else if (!RE_SOLO_LETRAS.test(valorNombre)) {
        nombre.setCustomValidity('El nombre solo puede contener letras y espacios.');
    } else {
        nombre.setCustomValidity('');
    }

    celular.setCustomValidity(/^\d{10}$/.test(celular.value) ? '' : 'El número de celular debe tener exactamente 10 dígitos.');

    if (form.checkValidity()) return true;
    form.reportValidity();
    return false;
}

function leerFormulario() {
    const valor = (id) => $(id).value.trim();
    return {
        nombre: valor('nombreCliente'),
        celular: valor('celularCliente'),
        correo: valor('correoCliente'),
        direccion: valor('direccionCliente'),
        barrio: valor('barrioCliente'),
        municipio: valor('municipioCliente'),
        direccionCompleta: `${valor('direccionCliente')}, ${valor('barrioCliente')} (${valor('municipioCliente')})`,
        notas: valor('notasCliente'),
    };
}

// ==========================================================================
// RECORDAR DATOS — solo si la persona marca la casilla. Se guardan en ESTE
// dispositivo (localStorage), nunca en el servidor, y sin las notas.
// Desmarcar la casilla y enviar un pedido los borra.
// ==========================================================================
const CLAVE_DATOS = 'bolisDatosCliente';
const CAMPOS_RECORDADOS = ['nombreCliente', 'celularCliente', 'correoCliente', 'direccionCliente', 'barrioCliente', 'municipioCliente'];

function cargarDatosRecordados() {
    try {
        const datos = JSON.parse(localStorage.getItem(CLAVE_DATOS));
        if (!datos || typeof datos !== 'object') return;
        CAMPOS_RECORDADOS.forEach((id) => {
            if (typeof datos[id] === 'string' && datos[id]) $(id).value = datos[id];
        });
        $('recordarDatos').checked = true;
    } catch (e) { /* sin almacenamiento o datos dañados: formulario vacío */ }
}

function guardarDatosRecordados() {
    try {
        if (!$('recordarDatos').checked) {
            localStorage.removeItem(CLAVE_DATOS);
            return;
        }
        const datos = {};
        CAMPOS_RECORDADOS.forEach((id) => { datos[id] = $(id).value.trim(); });
        localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
    } catch (e) { /* sin almacenamiento: no se recuerda, el pedido sigue igual */ }
}

// ==========================================================================
// MENSAJES Y ESTADOS DE PANTALLA
// ==========================================================================
function mostrarMensaje(texto, tipo = 'error') {
    const caja = $('mensajeEnvio');
    caja.textContent = texto;
    caja.className = `mensaje-envio mensaje-envio--${tipo}`;
    caja.hidden = false;
    caja.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function ocultarMensaje() {
    $('mensajeEnvio').hidden = true;
}

let temporizadorServidorLento = null;

function fijarProcesando(activo) {
    procesandoPedido = activo;
    $('pantallaProcesandoPedido').classList.toggle('visible', activo);
    $('btnEnviarPedido').disabled = activo;
    $('btnWhatsappCliente').disabled = activo;

    clearTimeout(temporizadorServidorLento);
    $('procesandoTexto').textContent = 'No cierres ni recargues la página.';
    if (activo) {
        temporizadorServidorLento = setTimeout(() => {
            $('procesandoTexto').textContent = 'Estamos enviando tu pedido, esto puede tardar un momento. No cierres la página.';
        }, AVISO_SERVIDOR_LENTO_MS);
    }
}

// Formato del ticket que ve el cliente: "N01 ddmmaa"
function formatearTicket(numeroTicket) {
    const hoy = new Date();
    const dia = String(hoy.getDate()).padStart(2, '0');
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const anio = String(hoy.getFullYear()).slice(-2);
    return `N${String(numeroTicket).padStart(2, '0')} ${dia}${mes}${anio}`;
}

function mostrarConfirmacionFinal(ticket) {
    $('checkoutWrapperCliente').hidden = true;
    $('ticketFinalMostrado').textContent = ticket;
    $('linkWhatsappConfirmacion').href = urlWhatsApp(`Hola Bolis, tengo una duda sobre mi pedido ${ticket}.`);

    const pantalla = $('pantallaConfirmacionFinal');
    pantalla.classList.add('visible');
    window.scrollTo(0, 0);
    pantalla.focus();
}

// ==========================================================================
// ENVÍO AL BACKEND
// ==========================================================================
function nuevaClaveIdempotencia() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
}

async function enviarPedido(event) {
    event.preventDefault();
    if (procesandoPedido) return;
    if (!validarFormulario()) return;

    ocultarMensaje();
    const datos = leerFormulario();
    if (!claveIdempotencia) claveIdempotencia = nuevaClaveIdempotencia();

    const pedidoPayload = {
        nombre: datos.nombre,
        telefono: datos.celular,
        correo: datos.correo || null,
        // Separados, para poder contar ventas por barrio y municipio
        direccion: datos.direccion,
        barrio: datos.barrio,
        municipio: datos.municipio,
        metodo_pago: 'Contraentrega',
        tipo: 'cliente',
        canal: 'formulario',
        costo_envio: Tienda.config.costo_envio,
        notas: datos.notas || null,
        campo_control: $('campoControlCliente').value,
        idempotency_key: claveIdempotencia,
        // Lo que el cliente está viendo. Si el servidor calcula otro total (el
        // precio cambió con la página abierta), no crea el pedido y avisa.
        total_esperado: totalAPagar(),
        items: [{
            sabor: Tienda.config.producto_clave,
            cantidad: docenas,
            // Informativo: el backend usa el precio de su propio catálogo.
            precio_unitario: Tienda.config.precio_paquete,
        }],
    };

    fijarProcesando(true);
    const control = new AbortController();
    const limite = setTimeout(() => control.abort(), TIEMPO_MAXIMO_ENVIO_MS);

    try {
        const response = await fetch(`${Tienda.API_BASE_URL}/api/pedidos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pedidoPayload),
            signal: control.signal,
        });
        const cuerpo = await response.json().catch(() => ({}));

        if (response.ok) {
            guardarDatosRecordados();
            Tienda.vaciar();
            claveIdempotencia = null;
            fijarProcesando(false);
            mostrarConfirmacionFinal(formatearTicket(cuerpo.numero_ticket));
            return;
        }

        fijarProcesando(false);
        if (response.status === 409 && cuerpo.error === 'precio_cambio') {
            // El precio o el domicilio cambiaron: se muestra el total real y
            // la persona decide si vuelve a enviar. No se creó ningún pedido.
            claveIdempotencia = null;
            if (!Tienda.fijarConfig(cuerpo.config)) fijarDocenas(docenas);
            mostrarMensaje(`El precio se actualizó mientras hacías tu pedido. El total ahora es ${Tienda.formatoCOP(totalAPagar())}. Revísalo y toca "Enviar pedido" de nuevo.`, 'info');
        } else if (response.status === 400 && Array.isArray(cuerpo.errores)) {
            mostrarMensaje(`Revisa tus datos: ${cuerpo.errores.join('; ')}.`);
        } else if (response.status === 429) {
            mostrarMensaje('Hiciste demasiados intentos seguidos. Espera unos minutos o envía tu pedido por WhatsApp.');
        } else {
            mostrarMensaje('No pudimos registrar tu pedido. Inténtalo de nuevo o envíalo por WhatsApp.');
        }
    } catch (error) {
        fijarProcesando(false);
        if (error.name === 'AbortError') {
            mostrarMensaje('El servidor tardó demasiado en responder. Toca "Enviar pedido" otra vez (no se duplicará) o envíalo por WhatsApp.');
        } else {
            mostrarMensaje('No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo, o envía tu pedido por WhatsApp.');
        }
    } finally {
        clearTimeout(limite);
    }
}

// ==========================================================================
// RESPALDO: PEDIDO POR WHATSAPP
// ==========================================================================
function urlWhatsApp(mensaje) {
    return `https://wa.me/${Tienda.WHATSAPP_NEGOCIO}?text=${encodeURIComponent(mensaje)}`;
}

function enviarPorWhatsApp() {
    if (procesandoPedido) return;
    if (!validarFormulario()) return;

    const datos = leerFormulario();
    const mensaje =
        `¡Hola Bolis! Quiero hacer un pedido: ❄️\n\n` +
        `👤 Cliente: ${datos.nombre}\n` +
        `📞 Celular: ${datos.celular}\n` +
        (datos.correo ? `📩 Correo: ${datos.correo}\n` : '') +
        `📍 Dirección: ${datos.direccionCompleta}\n` +
        `💳 Método de pago: Contraentrega\n\n` +
        `📦 Pedido: ${Tienda.nombreProducto(docenas)} (${docenas} ${Tienda.unidad(docenas)})\n` +
        `💰 Total a pagar: ${Tienda.formatoCOP(totalAPagar())}\n\n` +
        `📝 Notas para la entrega: ${datos.notas || 'Ninguna'}`;

    const url = urlWhatsApp(mensaje);
    // Si el navegador bloquea la ventana nueva, se abre en esta misma pestaña
    const ventana = window.open(url, '_blank');
    if (ventana) ventana.opener = null;
    else window.location.href = url;

    // No se muestra la pantalla de confirmación: no sabemos si la persona
    // realmente tocó "Enviar" dentro de WhatsApp.
    mostrarMensaje('Se abrió WhatsApp con tu pedido. Toca "Enviar" dentro del chat para completarlo.', 'info');
}
