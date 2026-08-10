let carrito = JSON.parse(localStorage.getItem('carritoBolis')) || {};
let procesandoPedido = false;

const PRECIO_POR_DOCENA = 24000;
const COSTO_DOMICILIO   = 0;

// URL del backend de pedidos. En local apunta a tu propia máquina; cuando el
// backend quede desplegado (Render), este es el único valor que hay que cambiar.
const API_BASE_URL = 'https://bolis-backend.onrender.com';

document.addEventListener('DOMContentLoaded', () => {
    renderizarResumenDistribuidor();
    inicializarValidacionesDistribuidor();
});

function inicializarValidacionesDistribuidor() {
    const nombreInput = document.getElementById('nombreContacto');
    const celularInput = document.getElementById('celularDistribuidor');
    const notasInput = document.getElementById('comentariosDistribuidor');

    if (!nombreInput || !celularInput || !notasInput) return;

    nombreInput.addEventListener('input', () => {
        nombreInput.value = nombreInput.value.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ\s]/g, '');
        if (nombreInput.value.trim() === '') {
            nombreInput.setCustomValidity('');
            return;
        }
        nombreInput.setCustomValidity(/^[A-Za-zÁÉÍÓÚáéíóúÑñ\s]+$/.test(nombreInput.value) ? '' : 'El nombre solo puede contener letras y espacios.');
    });

    celularInput.addEventListener('input', () => {
        celularInput.value = celularInput.value.replace(/\D/g, '').slice(0, 10);
        if (celularInput.value.trim() === '') {
            celularInput.setCustomValidity('');
            return;
        }
        celularInput.setCustomValidity(celularInput.value.length === 10 ? '' : 'El número de celular debe tener exactamente 10 dígitos.');
    });

    notasInput.addEventListener('input', () => {
        notasInput.value = notasInput.value.slice(0, 250);
        notasInput.setAttribute('maxlength', '250');
        notasInput.setCustomValidity(notasInput.value.length > 250 ? 'Máximo 250 caracteres.' : '');
    });

    notasInput.setAttribute('maxlength', '250');
}

function validarDatosDistribuidor() {
    const nombreInput = document.getElementById('nombreContacto');
    const celularInput = document.getElementById('celularDistribuidor');
    const notasInput = document.getElementById('comentariosDistribuidor');
    const form = document.getElementById('distributorForm');

    if (!form) return false;

    if (nombreInput) {
        const valor = nombreInput.value.trim();
        if (valor === '') {
            nombreInput.setCustomValidity('El nombre es obligatorio.');
        } else if (!/^[A-Za-zÁÉÍÓÚáéíóúÑñ\s]+$/.test(valor)) {
            nombreInput.setCustomValidity('El nombre solo puede contener letras y espacios.');
        } else {
            nombreInput.setCustomValidity('');
        }
    }

    if (celularInput) {
        const valor = celularInput.value.replace(/\D/g, '');
        celularInput.value = valor.slice(0, 10);
        if (valor === '') {
            celularInput.setCustomValidity('El número de celular es obligatorio.');
        } else if (valor.length !== 10) {
            celularInput.setCustomValidity('El número de celular debe tener exactamente 10 dígitos.');
        } else {
            celularInput.setCustomValidity('');
        }
    }

    if (notasInput) {
        notasInput.value = notasInput.value.slice(0, 250);
        notasInput.setAttribute('maxlength', '250');
        notasInput.setCustomValidity(notasInput.value.length > 250 ? 'Máximo 250 caracteres.' : '');
    }

    return form.checkValidity();
}

function guardarCarrito() {
    localStorage.setItem('carritoBolis', JSON.stringify(carrito));
}

function modificarCantidadCheckout(id, delta) {
    if (!carrito[id]) return;
    carrito[id].cantidad += delta;

    if (carrito[id].cantidad <= 0) {
        delete carrito[id];
    } else {
        const tirasTotal = carrito[id].cantidad * 12;
        carrito[id].nombre = `${tirasTotal} tiras x5 mini bolis`;
    }

    guardarCarrito();
    renderizarResumenDistribuidor();
}

function renderizarResumenDistribuidor() {
    const container = document.getElementById('productosDistribuidorContainer');
    const cajaPrecios = document.getElementById('precioResumenBox');
    container.innerHTML = '';

    const productosIds = Object.keys(carrito);

    if (productosIds.length === 0) {
        container.innerHTML = `<p style="color:#94a3b8; text-align:center; font-size:0.9rem;">No hay bolis cargados en el carrito.</p>`;
        cajaPrecios.style.display = 'none';
        return;
    }

    let subtotal = 0;

    productosIds.forEach(id => {
        const item = carrito[id];
        const subtotalItem = item.cantidad * PRECIO_POR_DOCENA;
        subtotal += subtotalItem;

        container.innerHTML += `
            <div class="item-carrito-editable">
                <span class="item-info-nombre">📦 ${item.nombre}</span>
                <div class="item-controles-qty">
                    <button type="button" class="btn-qty-mini" onclick="modificarCantidadCheckout('${id}', -1)">-</button>
                    <span class="qty-display-mini">${item.cantidad}</span>
                    <button type="button" class="btn-qty-mini" onclick="modificarCantidadCheckout('${id}', 1)">+</button>
                </div>
                <span class="item-subtotal">$${subtotalItem.toLocaleString('es-CO')}</span>
            </div>
        `;
    });

    const total = subtotal + COSTO_DOMICILIO;
    document.getElementById('precioSubtotal').innerText = `$${subtotal.toLocaleString('es-CO')}`;
    document.getElementById('precioDomicilio').innerText = `$${COSTO_DOMICILIO.toLocaleString('es-CO')}`;
    document.getElementById('precioTotal').innerText = `$${total.toLocaleString('es-CO')}`;
    cajaPrecios.style.display = 'block';
}

function calcularTotalAPagar() {
    const docenas = Object.values(carrito).reduce((acc, item) => acc + item.cantidad, 0);
    return docenas * PRECIO_POR_DOCENA + COSTO_DOMICILIO;
}

function mostrarAvisoMinimo(mensaje) {
    const overlay = document.getElementById('aviso-minimo-overlay');
    const texto = document.getElementById('aviso-minimo-mensaje');
    const titulo = document.getElementById('aviso-minimo-titulo');
    const icono = document.getElementById('aviso-minimo-icono');
    if (!overlay || !texto) return;
    if (titulo) titulo.innerText = 'Pedido muy pequeño';
    if (icono) icono.innerText = '🧊';
    texto.innerHTML = mensaje;
    overlay.classList.add('aviso-visible');
}

// Nuevo: aviso informativo genérico, NO relacionado con pedido mínimo.
// Reutiliza la misma tarjeta visual, pero con su propio título e ícono.
function mostrarAvisoInfo(mensaje, titulo = 'Aviso', icono = '📲') {
    const overlay = document.getElementById('aviso-minimo-overlay');
    const texto = document.getElementById('aviso-minimo-mensaje');
    const tituloEl = document.getElementById('aviso-minimo-titulo');
    const iconoEl = document.getElementById('aviso-minimo-icono');
    if (!overlay || !texto) return;
    if (tituloEl) tituloEl.innerText = titulo;
    if (iconoEl) iconoEl.innerText = icono;
    texto.innerHTML = mensaje;
    overlay.classList.add('aviso-visible');
}


function cerrarAvisoMinimo() {
    const overlay = document.getElementById('aviso-minimo-overlay');
    if (overlay) overlay.classList.remove('aviso-visible');
}

// MOSTRAR/OCULTAR FLUJO DE TRANSFERENCIA
function manejarCambioMetodoPago() {
    const metodo = document.getElementById('metodoPago').value;
    const flujo = document.getElementById('flujoTransferencia');
    if (metodo === 'Bancolombia') {
        flujo.classList.add('visible');
    } else {
        flujo.classList.remove('visible');
    }
}

function generarNumeroTicket() {
    const CLAVE_CONTADOR = 'bolisContadorPedidosGlobal';
    let contador = parseInt(localStorage.getItem(CLAVE_CONTADOR) || '0', 10);
    contador += 1;
    localStorage.setItem(CLAVE_CONTADOR, contador.toString());

    const hoy = new Date();
    const dia = String(hoy.getDate()).padStart(2, '0');
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const anio = String(hoy.getFullYear()).slice(-2);

    return `N${String(contador).padStart(2, '0')} ${dia}${mes}${anio}`;
}
// Formatea el ticket que da el backend igual que antes: "N01 ddmmaa".
function formatearTicket(numeroTicket) {
    const hoy = new Date();
    const dia = String(hoy.getDate()).padStart(2, '0');
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const anio = String(hoy.getFullYear()).slice(-2);
    return `N${String(numeroTicket).padStart(2, '0')} ${dia}${mes}${anio}`;
}

// Manejo del envío del formulario de pedido mayorista

document.getElementById('distributorForm').addEventListener('submit', async function(event) {
    event.preventDefault();
    if (procesandoPedido) return;

    if (!validarDatosDistribuidor()) {
        event.target.reportValidity();
        return;
    }

    if (Object.keys(carrito).length === 0) {
        mostrarAvisoMinimo("Selecciona productos antes de enviar la orden mayorista.");
        return;
    }

    procesandoPedido = true;
    const form = event.target;
    const btnEnviar = form.querySelector('button[type="submit"]');
    const btnWhatsapp = document.getElementById('btnWhatsappDistribuidor');

    if (btnEnviar) { btnEnviar.disabled = true; btnEnviar.style.opacity = '0.6'; btnEnviar.textContent = 'Radicando...'; }
    if (btnWhatsapp) btnWhatsapp.disabled = true;

    const direccion = document.getElementById('direccionNegocio').value;
    const barrio = document.getElementById('barrioNegocio').value;
    const municipio = document.getElementById('municipioNegocio').value;
    const nombreNegocio = document.getElementById('nombreNegocio').value;
    const nitCc = document.getElementById('identificacionComercial').value;
    const comentarios = document.getElementById('comentariosDistribuidor').value || 'Ninguno';

    const pedidoPayload = {
        nombre: document.getElementById('nombreContacto').value,
        telefono: document.getElementById('celularDistribuidor').value,
        correo: document.getElementById('correoDistribuidor').value || null,
        direccion: `${direccion}, ${barrio} (${municipio})`,
        metodo_pago: document.getElementById('metodoPago').value,
        tipo: 'distribuidor',
        canal: 'formulario',
        costo_envio: COSTO_DOMICILIO,
        notas: `Negocio: ${nombreNegocio} | NIT/CC: ${nitCc} | Detalles: ${comentarios}`,
        items: Object.values(carrito).map(item => ({
            sabor: 'Tira combo 5 sabores (docena)',
            cantidad: item.cantidad,
            precio_unitario: item.precioDocena,
        })),
    };

    try {
        const response = await fetch(`${API_BASE_URL}/api/pedidos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pedidoPayload),
        });

        if (response.ok) {
            const pedido = await response.json();
            localStorage.removeItem('carritoBolis');
            mostrarConfirmacionFinal(formatearTicket(pedido.numero_ticket));
        } else {
            const detalle = await response.json().catch(() => ({}));
            console.error('Error del backend:', detalle);
            mostrarAvisoInfo("Hubo un problema al enviar. Por favor intenta por WhatsApp.", 'Error al enviar', '⚠️');
            procesandoPedido = false;
            if (btnEnviar) { btnEnviar.disabled = false; btnEnviar.style.opacity = '1'; btnEnviar.textContent = 'Radicar Orden Mayorista 🏢'; }
            if (btnWhatsapp) btnWhatsapp.disabled = false;
        }
    } catch (error) {
        console.error('Error de red hacia el backend:', error);
        mostrarAvisoInfo("Error de red. Usa el botón de WhatsApp para continuar.", 'Error de red', '⚠️');
        procesandoPedido = false;
        if (btnEnviar) { btnEnviar.disabled = false; btnEnviar.style.opacity = '1'; btnEnviar.textContent = 'Radicar Orden Mayorista 🏢'; }
        if (btnWhatsapp) btnWhatsapp.disabled = false;
    }
});

function enviarDistribuidorWhatsApp() {
    if (procesandoPedido) return;

    const form = document.getElementById('distributorForm');
    if (!validarDatosDistribuidor()) {
        form.reportValidity();
        return;
    }

    if (Object.keys(carrito).length === 0) {
        mostrarAvisoMinimo("Selecciona productos antes de enviar.");
        return;
    }

    const btnWhatsapp = document.getElementById('btnWhatsappDistribuidor');
    if (btnWhatsapp) {
        if (btnWhatsapp.disabled) return;
        btnWhatsapp.disabled = true;
        setTimeout(() => { btnWhatsapp.disabled = false; }, 3000);
    }

    const contacto  = document.getElementById('nombreContacto').value;
    const negocio   = document.getElementById('nombreNegocio').value;
    const nitCc     = document.getElementById('identificacionComercial').value;
    const telefono  = document.getElementById('celularDistribuidor').value;
    const correo    = document.getElementById('correoDistribuidor').value;
    const direccion = document.getElementById('direccionNegocio').value;
    const barrio    = document.getElementById('barrioNegocio').value;
    const municipio = document.getElementById('municipioNegocio').value;
    const comentarios = document.getElementById('comentariosDistribuidor').value || 'Ninguno';

    let listaProductosTexto = '';
    Object.values(carrito).forEach(item => {
        listaProductosTexto += `- ${item.nombre} (Cantidad: ${item.cantidad}) - $${(item.cantidad * PRECIO_POR_DOCENA).toLocaleString('es-CO')}\n`;
    });

    const total = calcularTotalAPagar();
    const ticket = generarNumeroTicket(); // seguimos generándolo: mantiene el contador sincronizado

    const mensajeDistribuidor =
        `Hola Bolis, quiero realizar un pedido de distribuidor 🏢❄️\n\n` +
        `🎫 Ticket: ${ticket}\n` +
        `🏪 Establecimiento: ${negocio}\n` +
        `👤 Encargado: ${contacto}\n` +
        `🆔 NIT/CC: ${nitCc}\n` +
        `📞 Teléfono: ${telefono}\n` +
        `📩 Correo: ${correo}\n` +
        `📍 Dirección local: ${direccion}, ${barrio} (${municipio})\n\n` +
        `📦 CANTIDADES SOLICITADAS:\n${listaProductosTexto}\n` +
        `💰 Total a pagar: $${total.toLocaleString('es-CO')}\n` +
        `🚛 Detalles Adicionales: ${comentarios}`;

    const urlFinal = `https://api.whatsapp.com/send?phone=573193833335&text=${encodeURIComponent(mensajeDistribuidor)}`;

    // Abrimos WhatsApp PRIMERO. Si el navegador bloquea la ventana,
    // window.open() devuelve null y ahí lo detectamos.
    const ventanaWhatsapp = window.open(urlFinal, '_blank');

    if (!ventanaWhatsapp) {
        mostrarAvisoMinimo(
            'Tu navegador bloqueó la ventana de WhatsApp. Por favor habilita las ventanas emergentes para este sitio e inténtalo de nuevo.'
        );
        if (btnWhatsapp) btnWhatsapp.disabled = false;
        return;
    }

    // Ya NO mostramos mostrarConfirmacionFinal(ticket) aquí, porque no
    // tenemos forma de saber si el usuario realmente presionó "Enviar"
    // dentro de WhatsApp. El ticket ya queda visible dentro del mensaje,
    // así que no hace falta repetirlo en una pantalla de "confirmado".
    localStorage.removeItem('carritoBolis');
    mostrarAvisoInfo(
        'Se abrió WhatsApp con tu pedido. Recuerda darle <strong>Enviar</strong> dentro del chat para completar tu orden.',
        'Pedido enviado por WhatsApp',
        '📲'
    );
}

function mostrarConfirmacionFinal(ticket) {
    document.getElementById('checkoutWrapperDistribuidor').style.display = 'none';
    document.getElementById('ticketFinalMostrado').innerText = ticket;
    document.getElementById('pantallaConfirmacionFinal').classList.add('visible');
}