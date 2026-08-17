// ==========================================================================
// ESTADO GLOBAL
// ==========================================================================
let carrito = JSON.parse(localStorage.getItem('carritoBolis')) || {};
let seleccionesTemporales = {
    'combo5x': 0
};

// ==========================================================================
// INICIALIZACIÓN COMPLETA
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    spawnPerfectSnowStorm();        // Genera los copos de nieve flotantes
    trackPreciseScroll();           // Activa la captura de scroll y congelamiento
    actualizarContadorHeader();     // Dibuja el estado inicial del carrito
    animarCartSiTieneProductos();   // Ejecuta feedback visual del carrito
    calibrarHoverSabores();         // Sincroniza las zonas reactivas de la imagen
    inicializarChuzosInteractivos(); // Añade físicas de gravedad a los chuzos al hover
    inicializarMenuHamburguesa();   // Activa el menú móvil
    inicializarTiltLogoBolis();     // Mueve el título BOLIS al pasar el mouse encima
});

// ==========================================================================
// LÓGICA DE SELECCIÓN — INTERFAZ (+ / -)
// ==========================================================================
function cambiarCantidadVisual(id, delta) {
    if (seleccionesTemporales[id] === undefined) seleccionesTemporales[id] = 0;

    seleccionesTemporales[id] += delta;
    if (seleccionesTemporales[id] < 0) seleccionesTemporales[id] = 0;

    const displayElement = document.getElementById(`display-${id}`);
    if (displayElement) {
        displayElement.innerText = seleccionesTemporales[id];
    }
}

// ==========================================================================
// CONTROLADOR DEL CARRITO (LOCAL STORAGE)
// ==========================================================================
const PRECIO_POR_DOCENA = 24000; // Precio fijo por docena de tiras (12 tiras = 1 docena)

function agregarAlCarrito(id) {
    let cantidad = seleccionesTemporales[id]; // cada unidad = 1 docena (12 tiras)

    if (cantidad > 0) {
        let carritoActual = JSON.parse(localStorage.getItem('carritoBolis')) || {};

        const tirasTotal = cantidad * 12;

        carritoActual[id] = {
            nombre: `${tirasTotal} tiras x5 mini bolis`,
            precioDocena: PRECIO_POR_DOCENA,
            cantidad: cantidad // cantidad = número de docenas
        };

        localStorage.setItem('carritoBolis', JSON.stringify(carritoActual));
        carrito = carritoActual;

        actualizarContadorHeader();
        animarCartSiTieneProductos();
        mostrarToastCarrito();
    } else {
        mostrarToastError('Selecciona una cantidad mayor a 0 primero 😊');
    }
}

// ==========================================================================
// NOTIFICACIONES TOAST (SANTUARIO ÁRTICO)
// ==========================================================================
function mostrarToastCarrito() {
    const existente = document.getElementById('toast-carrito');
    if (existente) existente.remove();

    const toast = document.createElement('div');
    toast.id = 'toast-carrito';
    toast.innerHTML = `
        <div class="toast-inner">
            <div class="toast-emoji-scene">
                <div class="boli-derritiendo">🧊</div>
                <div class="gota-calor gota-1">💧</div>
                <div class="gota-calor gota-2">💧</div>
                <div class="sol-calor">☀️</div>
            </div>
            <div class="toast-texto">
                <strong>¡Perfecto, está en tu carrito! ❄️</strong>
                <p>Ve a tu 🛒 para finalizar la compra antes de que se derrita.</p>
            </div>
            <button class="toast-btn-ir" onclick="irAlCheckout()">
                Ver carrito →
            </button>
            <button class="toast-cerrar" onclick="this.closest('#toast-carrito').remove()">✕</button>
        </div>
    `;

    document.body.appendChild(toast);

    requestAnimationFrame(() => {
        requestAnimationFrame(() => toast.classList.add('toast-visible'));
    });

    setTimeout(() => {
        toast.classList.remove('toast-visible');
        setTimeout(() => toast.remove(), 500);
    }, 5000);
}

function mostrarToastError(mensaje) {
    const existente = document.getElementById('toast-error');
    if (existente) existente.remove();

    const toast = document.createElement('div');
    toast.id = 'toast-error';
    toast.innerHTML = `<div class="toast-inner toast-inner--error">⚠️ ${mensaje}</div>`;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
        requestAnimationFrame(() => toast.classList.add('toast-visible'));
    });

    setTimeout(() => {
        toast.classList.remove('toast-visible');
        setTimeout(() => toast.remove(), 400);
    }, 3000);
}

// ==========================================================================
// COMPONENTES REACTIVOS DEL HEADER
// ==========================================================================
function animarCartSiTieneProductos() {
    const btn = document.getElementById('cartNavButton');
    if (!btn) return;

    const carritoActual = JSON.parse(localStorage.getItem('carritoBolis')) || {};
    const tieneProductos = Object.values(carritoActual).some(item => item.cantidad > 0);

    if (tieneProductos) {
        // Estado persistente: brillo cian + badge rojo pulsante
        btn.classList.add('cart-active');

        // Animación de timbre — se reinicia si ya estaba activa
        btn.classList.remove('cart-ring');
        void btn.offsetWidth; // fuerza reflow para que CSS reinicie la animación
        btn.classList.add('cart-ring');
        setTimeout(() => btn.classList.remove('cart-ring'), 700);
    } else {
        btn.classList.remove('cart-active');
        btn.classList.remove('cart-ring');
    }
}

function actualizarContadorHeader() {
    const carritoActual = JSON.parse(localStorage.getItem('carritoBolis')) || {};
    const count = Object.values(carritoActual).reduce((acc, item) => acc + item.cantidad, 0);
    const badge = document.getElementById('headerCartCount');
    if (badge) badge.innerText = count;
}

function irAlCheckout() {
    if (document.getElementById('selector-tipo-pedido')) return;

    const overlay = document.createElement('div');
    overlay.id = 'selector-tipo-pedido';
    overlay.innerHTML = `
        <div class="selector-tipo-pedido-backdrop"></div>
        <div class="selector-tipo-pedido-modal">
            <div class="selector-tipo-pedido-title">¿Deseas realizar un pedido de:</div>
            <div class="selector-tipo-pedido-buttons">
                <button type="button" class="selector-tipo-pedido-btn selector-tipo-pedido-btn--cliente" onclick="redirigirCheckout('cliente')">Cliente</button>
                <button type="button" class="selector-tipo-pedido-btn selector-tipo-pedido-btn--distribuidor" onclick="redirigirCheckout('distribuidor')">Distribuidor</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
}

function redirigirCheckout(tipo) {
    const modal = document.getElementById('selector-tipo-pedido');
    if (modal) modal.remove();

    if (tipo === 'cliente') {
        window.location.href = 'formularioClientes/checkoutCliente.html';
    } else if (tipo === 'distribuidor') {
        window.location.href = 'formularioDistribuidores/checkoutDistribuidor.html';
    }
}

// ==========================================================================
// SCROLL PROGRESIVO + SISTEMA ATMOSFÉRICO AVANZADO
// ==========================================================================
function trackPreciseScroll() {

    const body = document.body;
    const overlay = document.getElementById('frost-overlay');

    const layerA = document.querySelector('.layer-a');
    const layerB = document.querySelector('.layer-b');
    let capaActiva = layerA;
    let capaOculta = layerB;

    // Elementos cacheados una sola vez (antes se buscaban en cada scroll)
    const hero = document.querySelector('.hero-welcome-section');
    const seccionSabores = document.querySelector('.sabores-section');
    const seccionCombo = document.querySelector('.combo-pack-section');

    const freezerLevels = [
        "img/freezer-0.webp",
        "img/freezer-1.webp",
        "img/freezer-2.webp",
        "img/freezer-3.webp",
        "img/freezer-4.webp"
    ];

    // PRECARGA: pedimos las 5 imágenes de una vez al cargar la página,
    // así cuando el scroll las necesite ya están en caché y no hay parpadeo
    freezerLevels.forEach(src => {
        const preload = new Image();
        preload.src = src;
    });

    // Bandas de cada nivel (deben coincidir con los umbrales de más abajo)
    const bandas = [0, 0.15, 0.40, 0.65, 0.85, 1];
    const margenHisteresis = 0.02;

    // Nivel inicial en 0, no en -1: así evitamos un crossfade innecesario
    // hacia la misma imagen en el primer scroll
    let ultimoNivel = 0;
    let transicionEnCurso = false;
    let nivelPendiente = null;
    let nivelActual = 0;
    let scrollTicking = false;

    if (layerA) {
        layerA.style.backgroundImage = `url("${freezerLevels[0]}")`;
    }

    // Calcula el nivel con "memoria" de hacia dónde vienes,
    // para que no oscile cuando el scroll tiembla justo en el borde
    function calcularNivelConHisteresis(progress, nivelAnterior) {
        const bordes = [0.15, 0.40, 0.65, 0.85];
        let nivel = 0;
        for (let i = 0; i < bordes.length; i++) {
            const borde = bordes[i];
            // Si ya estabas por encima de este borde, hace falta bajar MÁS
            // para volver a cruzarlo (evita el parpadeo al oscilar cerca del límite)
            const umbral = nivelAnterior > i ? borde - margenHisteresis : borde + margenHisteresis;
            if (progress > umbral) nivel = i + 1;
        }
        return nivel;
    }

    // Ejecuta el crossfade entre capas hacia el nivel indicado
    function ejecutarCrossfade(nivelDestino) {
        if (!capaOculta) return;

        transicionEnCurso = true;

        // La capa entrante siempre se coloca POR ENCIMA de la activa,
        // así al aparecer va tapando la imagen vieja en vez de dejar
        // un hueco donde se veía el fondo azul oscuro del body
        capaOculta.style.zIndex = '2';
        capaActiva.style.zIndex = '1';

        // Reseteamos la capa que va a entrar a su estado neutral,
        // SIN transición, para que no arrastre el movimiento de la
        // última vez que fue la capa activa (eso era la causa del "tilde")
        capaOculta.style.transition = 'none';
        capaOculta.style.transform = 'scale(1.015)';
        capaOculta.style.backgroundPosition = 'center 50%';
        capaOculta.style.backgroundImage = `url("${freezerLevels[nivelDestino]}")`;
        capaOculta.style.filter = 'brightness(.9) blur(2px)';
        capaOculta.style.opacity = '0';

        // Forzamos al navegador a aplicar ese reseteo ya mismo,
        // antes de reactivar la transición normal
        void capaOculta.offsetWidth;

        // Curva más suave (ease-in-out) y duración mayor: se siente como
        // una disolución de cine, no como un corte
        capaOculta.style.transition = 'opacity 1.1s cubic-bezier(0.4, 0, 0.2, 1), filter 1.1s cubic-bezier(0.4, 0, 0.2, 1), transform 1.1s cubic-bezier(0.4, 0, 0.2, 1)';

        // Todo cambia EN EL MISMO INSTANTE — ya no hay desfase de un frame
        capaOculta.style.opacity = '1';
        capaOculta.style.filter = 'brightness(1) blur(0px)';
        capaOculta.style.transform = 'scale(1)';

        // Ya NO apagamos la capa activa: se queda 100% visible debajo,
        // cubierta por la nueva imagen que va apareciendo encima.
        // Así siempre hay una imagen sólida en pantalla, sin huecos.

        const temp = capaActiva;
        capaActiva = capaOculta;
        capaOculta = temp;

        // Esperamos lo mismo que dura la transición de opacidad (.8s)
        setTimeout(() => {
            transicionEnCurso = false;

            // Si mientras tanto el usuario siguió scrolleando y hay
            // un nivel más reciente pendiente, saltamos directo a ese
            if (nivelPendiente !== null && nivelPendiente !== nivelDestino) {
                const siguiente = nivelPendiente;
                nivelPendiente = null;
                ejecutarCrossfade(siguiente);
            } else {
                nivelPendiente = null;
            }
        }, 800);
    }

    // Todo el trabajo pesado del scroll vive aquí, y solo se ejecuta
    // una vez por frame gracias al requestAnimationFrame de más abajo
    function procesarScroll() {
        const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
        const progress    = totalHeight > 0 ? window.scrollY / totalHeight : 0;

        // Parallax controlado del Hero
        if (hero) hero.style.transform = `translateY(${window.scrollY * 0.25}px)`;

        // Revelador sutil de secciones (Fade In Direccional)
        if (seccionSabores && seccionSabores.getBoundingClientRect().top < window.innerHeight * 0.85) {
            seccionSabores.classList.add('seccion-visible');
        }
        if (seccionCombo && seccionCombo.getBoundingClientRect().top < window.innerHeight * 0.85) {
            seccionCombo.classList.add('seccion-visible');
        }

        // Mutación controlada de la paleta HSL nocturna
        const hue = Math.round(210 + progress * 30);
        const sat = Math.round(60  + progress * 30);
        const lig = Math.round(6   - progress * 3);
        body.style.setProperty('--scroll-hue', hue);
        body.style.setProperty('--scroll-bg', `hsl(${hue}, ${sat}%, ${lig}%)`);

        // Niveles de congelamiento, con histéresis anti-parpadeo
        const nivel = calcularNivelConHisteresis(progress, nivelActual);
        nivelActual = nivel;

        if (overlay) overlay.dataset.level = nivel;

        // Cambia de imagen solo cuando cruzas de nivel (sube o baja)
        if (nivel !== ultimoNivel) {

            ultimoNivel = nivel;

            if (transicionEnCurso) {
                // Ya hay un crossfade en marcha: solo guardamos a dónde
                // queremos llegar realmente, y lo aplicamos cuando termine.
                nivelPendiente = nivel;
            } else {
                ejecutarCrossfade(nivel);
            }
        }

        // DESLIZAMIENTO CONTINUO: dentro de cada nivel, la imagen activa
        // se desplaza suavemente según cuánto has scrolleado en esa banda.
        const inicioBanda = bandas[nivel];
        const finBanda = bandas[nivel + 1];
        const progresoLocal = Math.min(1, Math.max(0,
            (progress - inicioBanda) / (finBanda - inicioBanda)
        ));

        const desplazamientoY = 50 - (progresoLocal * 8); // se mueve 8% dentro de la banda
        const escala = 1 + (progresoLocal * 0.04);         // leve zoom acompañando el pan

        if (capaActiva) {
            capaActiva.style.backgroundPosition = `center ${desplazamientoY}%`;
            capaActiva.style.transform = `scale(${escala})`;
        }

        // Sincronización de clases atmosféricas
        body.classList.remove('arctic-mode', 'frost-level-1', 'frost-level-2', 'frost-level-3');
        if (nivel >= 1) body.classList.add('arctic-mode');
        if (nivel >= 2) body.classList.add('frost-level-1');
        if (nivel >= 3) body.classList.add('frost-level-2');
        if (nivel >= 4) body.classList.add('frost-level-3');

        // Modificador físico de velocidad de los copos
        const factorVel = [1, 0.8, 0.6, 0.4, 0.22][nivel];
        document.querySelectorAll('.copo-nieve').forEach(c => {
            if (!c.dataset.durBase) c.dataset.durBase = parseFloat(c.style.animationDuration);
            c.style.animationDuration = `${c.dataset.durBase * factorVel}s`;
        });

        document.documentElement.style.setProperty('--scroll-progress', progress.toFixed(3));

        scrollTicking = false;
    }

    // El listener real solo agenda procesarScroll una vez por frame,
    // sin importar cuántas veces dispare el navegador el evento scroll
    window.addEventListener('scroll', () => {
        if (!scrollTicking) {
            scrollTicking = true;
            requestAnimationFrame(procesarScroll);
        }
    }, { passive: true });
}

// ==========================================================================
// VENTISCA INTERACTIVA (GENERADOR EN TIEMPO REAL)
// ==========================================================================
function spawnPerfectSnowStorm() {
    const container = document.getElementById('emojiStorm');
    if (!container) return;

    const TOTAL_COPOS = 22;
    const EMOJIS_FRIO = ['❄️'];

    for (let i = 0; i < TOTAL_COPOS; i++) {
        const copo = document.createElement('div');
        copo.classList.add('copo-nieve');
        copo.style.animationName = 'caerCopoHelado';
        copo.style.left = `${Math.random() * 100}%`;

        const size = Math.random() * 1.3 + 0.6;
        copo.style.fontSize = `${size}rem`;
        copo.style.opacity = `${Math.random() * 0.5 + 0.3}`;

        const duracion = Math.random() * 7 + 5;
        const retraso  = Math.random() * 10;
        copo.style.animationDuration = `${duracion}s`;
        copo.style.animationDelay    = `-${retraso}s`;

        copo.innerText = EMOJIS_FRIO[Math.floor(Math.random() * EMOJIS_FRIO.length)];
        container.appendChild(copo);
    }
}

// ==========================================================================
// ENMASCARAMIENTO Y CALIBRACIÓN DE HOVER INTELIGENTE
// ==========================================================================
// Zonas calibradas a mano en DevTools (% relativo a .paquete-horizontal-wrapper,
// que coincide con el tamaño real de la imagen).
const CALIBRACION_SABORES = {
    banana: { top: 13, left: 10, width: 19, height: 65 },
    chicle: { top: 19, left: 29, width: 18, height: 60 },
    coco:   { top: 22, left: 47, width: 15, height: 60},
    mantecado: {top: 24, left: 62, width: 16, height: 59},
    champagne: {top: 26, left: 78, width: 15, height: 59}
};

function calibrarHoverSabores() {
    const img = document.querySelector('.paquete-horizontal-img');
    const wrapper = document.querySelector('.paquete-horizontal-wrapper');
    const zonas = document.querySelectorAll('.zona-sabor-hover');

    if (!img || !wrapper || zonas.length === 0) return;

    function ajustarZonas() {
        zonas.forEach((zona) => {
            const calibrada = CALIBRACION_SABORES[zona.dataset.sabor];
            if (!calibrada) return;

            zona.style.top    = `${calibrada.top}%`;
            zona.style.left   = `${calibrada.left}%`;
            zona.style.width  = `${calibrada.width}%`;
            zona.style.height = `${calibrada.height}%`;
        });
    }

    // Solo medimos cuando la imagen YA tiene dimensiones reales
    if (img.complete && img.naturalWidth !== 0) {
        ajustarZonas();
    } else {
        img.addEventListener('load', ajustarZonas);
    }

    window.addEventListener('resize', ajustarZonas);
    window.addEventListener('load', ajustarZonas); // por fuentes/otros recursos tardíos
}

// ==========================================================================
// TILT INTERACTIVO DEL LOGO "BOLIS" CON EL MOUSE
// ==========================================================================
function inicializarTiltLogoBolis() {
    const logo = document.querySelector('.logo-bolis-container');
    if (!logo) return;

    const PULL_MAX_PX = 8;
    const SUAVIZADO = 0.06;
    const DERIVA_AMPLITUD = 4;
    const DERIVA_VELOCIDAD = 0.0006;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    window.addEventListener('mousemove', (event) => {
        const offsetX = event.clientX / window.innerWidth - 0.5;
        const offsetY = event.clientY / window.innerHeight - 0.5;
        targetX = offsetX * PULL_MAX_PX * 2;
        targetY = offsetY * PULL_MAX_PX * 2;
    });

    function animar(timestamp) {
        currentX += (targetX - currentX) * SUAVIZADO;
        currentY += (targetY - currentY) * SUAVIZADO;

        const derivaX = Math.sin(timestamp * DERIVA_VELOCIDAD) * DERIVA_AMPLITUD;
        const derivaY = Math.cos(timestamp * DERIVA_VELOCIDAD * 0.8) * (DERIVA_AMPLITUD * 0.6);

        logo.style.transform = `translate(${(currentX + derivaX).toFixed(2)}px, ${(currentY + derivaY).toFixed(2)}px)`;
        requestAnimationFrame(animar);
    }

    requestAnimationFrame(animar);
}

// ==========================================================================
// FÍSICAS DE CAÍDA PARA LOS CHUZOS DE HIELO AL HOVER
// ==========================================================================
function inicializarChuzosInteractivos() {
    const chuzos = document.querySelectorAll('.shard');
    chuzos.forEach(chuzo => {
        chuzo.addEventListener('mouseenter', () => {
            if (!chuzo.classList.contains('falling')) {
                chuzo.classList.add('falling');
                // Regeneración automática después de caer para mantener vivo el entorno
                setTimeout(() => {
                    chuzo.classList.remove('falling');
                }, 3000);
            }
        });
    });
}

// ==========================================================================
// Desplegar menú hamburguesa en móviles o pantallas inferiores a 768px
// ==========================================================================
function inicializarMenuHamburguesa() {
    const boton = document.getElementById('menu-hamburguesa');
    const menu = document.getElementById('menu');

    if (!boton || !menu) return;

    function abrirMenu() {
        menu.classList.add('show');
        boton.classList.add('menu-abierto');
        boton.textContent = '✕';
    }

    function cerrarMenu() {
        menu.classList.remove('show');
        boton.classList.remove('menu-abierto');
        boton.textContent = '☰';
    }

    boton.addEventListener('click', (e) => {
        e.stopPropagation();
        const estaAbierto = menu.classList.contains('show');
        estaAbierto ? cerrarMenu() : abrirMenu();
    });

    // Cierra el menú al hacer clic en cualquier link (mejor UX en móvil)
    menu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', cerrarMenu);
    });

    // Cierra el menú si se hace clic fuera de él
    document.addEventListener('click', (e) => {
        if (menu.classList.contains('show') && !menu.contains(e.target) && e.target !== boton) {
            cerrarMenu();
        }
    });
}