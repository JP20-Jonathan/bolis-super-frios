// ==========================================================================
// HOME — Bolis Súper Fríos
// Depende de tienda.js (configuración + carrito), que se carga antes.
// ==========================================================================
const SIN_ANIMACIONES = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ES_MOVIL = window.matchMedia('(max-width: 768px)');

document.addEventListener('DOMContentLoaded', () => {
    inicializarMenuHamburguesa();
    inicializarSabores();
    inicializarCompra();
    inicializarBarraCompra();
    inicializarEscarcha();
    crearNieve();

    // Despierta el backend mientras la persona mira la página (ver tienda.js)
    setTimeout(Tienda.despertarBackend, 1500);
});

// Si se vuelve con el botón "atrás" del navegador, la página puede salir de
// la caché con el contador viejo: se refresca al mostrarse.
window.addEventListener('pageshow', actualizarContadorHeader);

// ==========================================================================
// COMPRA — cantidad, total y "Pedir ahora"
// ==========================================================================
function inicializarCompra() {
    const input = document.getElementById('cantidadDocenas');
    const btnMenos = document.getElementById('btnMenos');
    const btnMas = document.getElementById('btnMas');
    const btnPedir = document.getElementById('btnPedirAhora');
    if (!input || !btnMenos || !btnMas || !btnPedir) return;

    input.max = Tienda.MAX_DOCENAS;

    // Si ya había un pedido armado de antes, se respeta esa cantidad
    let docenas = Math.max(1, Tienda.leerDocenas());

    function pintar() {
        input.value = docenas;
        btnMenos.disabled = docenas <= 1;
        btnMas.disabled = docenas >= Tienda.MAX_DOCENAS;

        const tiras = docenas * Tienda.TIRAS_POR_DOCENA;
        const etiqueta = docenas === 1 ? '1 docena' : `${docenas} docenas`;
        document.getElementById('comboTotalDetalle').textContent = `${etiqueta} · ${tiras} tiras`;
        document.getElementById('comboTotalPrecio').textContent = Tienda.formatoCOP(Tienda.subtotal(docenas));
    }

    function fijar(valor) {
        docenas = Math.max(1, Tienda.limpiarCantidad(valor));
        pintar();
    }

    btnMenos.addEventListener('click', () => fijar(docenas - 1));
    btnMas.addEventListener('click', () => fijar(docenas + 1));
    input.addEventListener('change', () => fijar(input.value));
    input.addEventListener('focus', () => input.select());
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { fijar(input.value); btnPedir.click(); }
    });

    btnPedir.addEventListener('click', () => {
        fijar(input.value);
        irAlCheckout(docenas);
    });

    const btnBarra = document.getElementById('btnPedirBarra');
    if (btnBarra) btnBarra.addEventListener('click', () => irAlCheckout(docenas));

    pintar();
    actualizarContadorHeader();
}

// Guarda la cantidad elegida y lleva directo al formulario de pedido.
// Allá la cantidad se puede seguir cambiando.
function irAlCheckout(docenas) {
    Tienda.guardarDocenas(docenas);
    window.location.href = 'leadForm/checkout.html';
}

function actualizarContadorHeader() {
    const badge = document.getElementById('headerCartCount');
    const boton = document.getElementById('cartNavButton');
    if (!badge || !boton) return;

    const docenas = Tienda.leerDocenas();
    badge.textContent = docenas;
    boton.classList.toggle('cart-active', docenas > 0);
    boton.setAttribute('aria-label', docenas > 0
        ? `Ver mi pedido: ${docenas} ${docenas === 1 ? 'docena' : 'docenas'}`
        : 'Ver mi pedido');
}

// ==========================================================================
// BARRA DE COMPRA FIJA (móvil) — visible solo cuando no hay otro botón de
// compra a la vista: ni el del hero de arriba, ni el bloque de compra del combo,
// ni el footer.
// ==========================================================================
function inicializarBarraCompra() {
    const barra = document.getElementById('barraCompra');
    const boton = document.getElementById('btnPedirBarra');
    if (!barra || !boton || !('IntersectionObserver' in window)) return;

    const precio = document.getElementById('barraCompraPrecio');
    if (precio) precio.textContent = Tienda.formatoCOP(Tienda.PRECIO_POR_DOCENA);

    const zonas = ['heroCta', 'comboCompra', 'pie']
        .map(id => document.getElementById(id))
        .filter(Boolean);
    const aLaVista = new Set();

    function actualizar() {
        const mostrar = ES_MOVIL.matches && aLaVista.size === 0;
        barra.classList.toggle('visible', mostrar);
        barra.setAttribute('aria-hidden', String(!mostrar));
        boton.tabIndex = mostrar ? 0 : -1;
    }

    const observador = new IntersectionObserver((entradas) => {
        entradas.forEach(e => (e.isIntersecting ? aLaVista.add(e.target) : aLaVista.delete(e.target)));
        actualizar();
    });
    zonas.forEach(z => observador.observe(z));
    ES_MOVIL.addEventListener('change', actualizar);
}

// ==========================================================================
// SABORES — el paquete queda fijo (CSS: position sticky) mientras se recorre
// el riel de scroll, y cada tramo del riel activa un sabor. Tocar un botón
// de sabor lleva el scroll al tramo de ese sabor.
// ==========================================================================
function inicializarSabores() {
    const riel = document.getElementById('rielSabores');
    const interno = riel && riel.querySelector('.paquete-pin-inner');
    const chips = Array.from(document.querySelectorAll('.chip-sabor'));
    const paquete = document.getElementById('paqueteSabores');
    if (!riel || !interno || chips.length === 0) return;

    const total = chips.length;
    let activo = -1;
    let agendado = false;

    function activar(indice) {
        if (indice === activo) return;
        activo = indice;
        const sabor = chips[indice].dataset.sabor;
        document.querySelectorAll('.chip-sabor, .sabor-desc').forEach(el => {
            el.classList.toggle('activo', el.dataset.sabor === sabor);
        });
        // El CSS mueve el foco de luz sobre el paquete según este atributo
        if (paquete) paquete.dataset.activo = sabor;
        chips.forEach((chip, i) => chip.setAttribute('aria-pressed', String(i === indice)));
    }

    // Cuánto scroll hay disponible mientras el paquete está fijo
    function recorrido() {
        return Math.max(1, riel.offsetHeight - interno.offsetHeight);
    }

    function actualizar() {
        agendado = false;
        const topFijo = parseFloat(getComputedStyle(interno).top) || 0;
        const avanzado = topFijo - riel.getBoundingClientRect().top;
        const progreso = Math.min(0.999, Math.max(0, avanzado / recorrido()));
        activar(Math.floor(progreso * total));
    }

    function agendar() {
        if (agendado) return;
        agendado = true;
        requestAnimationFrame(actualizar);
    }

    chips.forEach((chip, i) => {
        chip.addEventListener('click', () => {
            const topFijo = parseFloat(getComputedStyle(interno).top) || 0;
            const inicioRiel = riel.getBoundingClientRect().top + window.scrollY - topFijo;
            // Centro del tramo del sabor i
            const destino = inicioRiel + recorrido() * ((i + 0.5) / total);
            window.scrollTo({ top: destino, behavior: SIN_ANIMACIONES ? 'auto' : 'smooth' });
        });
    });

    window.addEventListener('scroll', agendar, { passive: true });
    window.addEventListener('resize', agendar);
    actualizar();
}

// ==========================================================================
// ESCARCHA — un velo de hielo en los bordes que se intensifica al bajar.
// Solo cambia la opacidad de una capa fija: no repinta la página.
// ==========================================================================
function inicializarEscarcha() {
    const escarcha = document.getElementById('escarcha');
    if (!escarcha) return;

    let agendado = false;
    let ultimo = -1;

    function actualizar() {
        agendado = false;
        const alto = document.documentElement.scrollHeight - window.innerHeight;
        const progreso = alto > 0 ? Math.min(1, Math.max(0, window.scrollY / alto)) : 0;
        const redondeado = Math.round(progreso * 50) / 50;
        if (redondeado !== ultimo) {
            ultimo = redondeado;
            escarcha.style.opacity = redondeado;
        }
    }

    window.addEventListener('scroll', () => {
        if (agendado) return;
        agendado = true;
        requestAnimationFrame(actualizar);
    }, { passive: true });
    actualizar();
}

// ==========================================================================
// NIEVE — pocos copos, animados solo con transform (barato para el móvil)
// ==========================================================================
const SVG_NS = 'http://www.w3.org/2000/svg';

function crearNieve() {
    const contenedor = document.getElementById('nieve');
    if (!contenedor || SIN_ANIMACIONES) return;

    const totalCopos = ES_MOVIL.matches ? 7 : 12;
    for (let i = 0; i < totalCopos; i++) {
        const copo = document.createElementNS(SVG_NS, 'svg');
        const uso = document.createElementNS(SVG_NS, 'use');
        uso.setAttribute('href', 'img/iconos.svg#copo');
        copo.appendChild(uso);
        copo.setAttribute('class', 'copo-nieve');
        copo.style.left = `${Math.random() * 100}%`;
        const lado = `${(Math.random() * 1.1 + 0.7).toFixed(2)}rem`;
        copo.style.width = lado;
        copo.style.height = lado;
        copo.style.opacity = (Math.random() * 0.4 + 0.25).toFixed(2);
        copo.style.animationDuration = `${(Math.random() * 8 + 9).toFixed(1)}s`;
        copo.style.animationDelay = `-${(Math.random() * 15).toFixed(1)}s`;
        contenedor.appendChild(copo);
    }
}

// ==========================================================================
// MENÚ HAMBURGUESA (móvil)
// ==========================================================================
function inicializarMenuHamburguesa() {
    const boton = document.getElementById('menu-hamburguesa');
    const menu = document.getElementById('menu');
    if (!boton || !menu) return;

    function fijarEstado(abierto) {
        menu.classList.toggle('show', abierto);
        boton.classList.toggle('menu-abierto', abierto);
        boton.setAttribute('aria-expanded', String(abierto));
        boton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    }

    boton.addEventListener('click', (e) => {
        e.stopPropagation();
        fijarEstado(!menu.classList.contains('show'));
    });

    menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => fijarEstado(false)));

    document.addEventListener('click', (e) => {
        if (menu.classList.contains('show') && !menu.contains(e.target)) fijarEstado(false);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') fijarEstado(false);
    });
}
