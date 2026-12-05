// ==========================================================================
// HOME — Bolis Súper Fríos
// Depende de tienda.js (configuración + carrito), que se carga antes.
//
// Precio, tiras por paquete, domicilio y sabores vienen de Tienda.config, que
// se edita desde el panel de administración. Nada de eso se escribe a mano en
// el HTML: lo pintan las funciones de aquí, y se repinta si la configuración
// cambia mientras la página está abierta.
// ==========================================================================
const SIN_ANIMACIONES = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ES_MOVIL = window.matchMedia('(max-width: 768px)');

// Sabores que tienen su propia imagen en img/boli-<id>.webp. Un sabor nuevo
// creado desde el panel usa la imagen neutra (coco) teñida con su color, hasta
// que se le genere la suya (ver .claude/skills/imagenes-bolis/scripts/recolorear_boli.py).
const SABORES_CON_IMAGEN = ['banana', 'chicle', 'coco', 'mantecado', 'champagne'];
const IMAGEN_NEUTRA = 'coco';

let paquetes = 1;          // cantidad elegida en la tarjeta de compra
let repintarCompra = () => {};
let repintarSabores = () => {};

document.addEventListener('DOMContentLoaded', () => {
    inicializarMenuHamburguesa();
    inicializarSabores();
    inicializarCompra();
    inicializarBarraCompra();
    inicializarEscarcha();
    crearNieve();

    Tienda.alCambiar(() => {
        repintarSabores();
        repintarCompra();
    });
    // Trae la configuración vigente (y de paso despierta el backend)
    Tienda.cargarConfig();
    setTimeout(Tienda.despertarBackend, 1500);
});

// Si se vuelve con el botón "atrás" del navegador, la página puede salir de
// la caché con el contador viejo: se refresca al mostrarse.
window.addEventListener('pageshow', actualizarContadorHeader);

function poner(id, texto) {
    const el = document.getElementById(id);
    if (el) el.textContent = texto;
}

function mayuscula(texto) {
    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// ==========================================================================
// COMPRA — cantidad, total y "Pedir ahora"
// ==========================================================================
function inicializarCompra() {
    const input = document.getElementById('cantidadDocenas');
    const btnMenos = document.getElementById('btnMenos');
    const btnMas = document.getElementById('btnMas');
    const btnPedir = document.getElementById('btnPedirAhora');
    if (!input || !btnMenos || !btnMas || !btnPedir) return;

    // Si ya había un pedido armado de antes, se respeta esa cantidad
    paquetes = Math.max(1, Tienda.leerPaquetes());

    function pintar() {
        const c = Tienda.config;
        const sabores = c.sabores.length;
        const maximo = c.paquetes_max_por_pedido;

        input.max = maximo;
        input.value = paquetes;
        btnMenos.disabled = paquetes <= 1;
        btnMas.disabled = paquetes >= maximo;

        // Textos del producto
        poner('precioEtiqueta', Number(c.precio_paquete).toLocaleString('es-CO'));
        poner('comboTitulo', Tienda.nombreProducto(1));
        const paquete = c.tiras_por_paquete === 12 ? 'Una docena de tiras'
            : c.tiras_por_paquete === 6 ? 'Media docena de tiras'
            : `Un paquete de ${c.tiras_por_paquete} tiras`;
        poner('comboDescripcion', `${paquete} con los ${sabores} sabores: ${c.tiras_por_paquete * sabores} mini bolis para llevarte la experiencia helada completa.`);
        poner('etiquetaCantidad', mayuscula(Tienda.unidad(2)));
        btnMenos.setAttribute('aria-label', `Quitar una ${Tienda.unidad(1)}`);
        btnMas.setAttribute('aria-label', `Agregar una ${Tienda.unidad(1)}`);

        // Cuenta de lo elegido
        poner('comboTotalDetalle', `${paquetes} ${Tienda.unidad(paquetes)} · ${Tienda.tiras(paquetes)} tiras`);
        poner('comboTotalPrecio', Tienda.formatoCOP(Tienda.subtotal(paquetes)));
        poner('comboEnvio', c.costo_envio > 0 ? `Domicilio: ${Tienda.formatoCOP(c.costo_envio)}` : 'Domicilio sin costo');

        // Barra de compra fija (móvil)
        poner('barraCompraNombre', `${mayuscula(Tienda.unidad(1))} de mini bolis`);
        poner('barraCompraPrecio', Tienda.formatoCOP(c.precio_paquete));

        actualizarContadorHeader();
    }

    function fijar(valor) {
        paquetes = Math.max(1, Tienda.limpiarCantidad(valor));
        pintar();
    }

    btnMenos.addEventListener('click', () => fijar(paquetes - 1));
    btnMas.addEventListener('click', () => fijar(paquetes + 1));
    input.addEventListener('change', () => fijar(input.value));
    input.addEventListener('focus', () => input.select());
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { fijar(input.value); btnPedir.click(); }
    });

    btnPedir.addEventListener('click', () => {
        fijar(input.value);
        irAlCheckout();
    });

    const btnBarra = document.getElementById('btnPedirBarra');
    if (btnBarra) btnBarra.addEventListener('click', irAlCheckout);

    repintarCompra = pintar;
    pintar();
}

// Guarda la cantidad elegida y lleva directo al formulario de pedido.
// Allá la cantidad se puede seguir cambiando.
function irAlCheckout() {
    Tienda.guardarPaquetes(paquetes);
    window.location.href = 'leadForm/checkout.html';
}

function actualizarContadorHeader() {
    const badge = document.getElementById('headerCartCount');
    const boton = document.getElementById('cartNavButton');
    if (!badge || !boton) return;

    const enCarrito = Tienda.leerPaquetes();
    badge.textContent = enCarrito;
    boton.classList.toggle('cart-active', enCarrito > 0);
    boton.setAttribute('aria-label', enCarrito > 0
        ? `Ver mi pedido: ${enCarrito} ${Tienda.unidad(enCarrito)}`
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
//
// Los botones y las descripciones se construyen con la lista de sabores de
// la configuración (nombre, color y descripción editables desde el panel).
// ==========================================================================
function inicializarSabores() {
    const riel = document.getElementById('rielSabores');
    const interno = riel && riel.querySelector('.paquete-pin-inner');
    const cajaChips = document.getElementById('saboresChips');
    const cajaDescripciones = document.getElementById('saboresDescripciones');
    const escenario = document.getElementById('boliEscenario');
    if (!riel || !interno || !cajaChips || !cajaDescripciones) return;

    let chips = [];
    let descripciones = [];
    let bolis = [];
    let activo = -1;
    let agendado = false;

    // Cuánto scroll hay disponible mientras el paquete está fijo
    function recorrido() {
        return Math.max(1, riel.offsetHeight - interno.offsetHeight);
    }

    function irASabor(indice) {
        const topFijo = parseFloat(getComputedStyle(interno).top) || 0;
        const inicioRiel = riel.getBoundingClientRect().top + window.scrollY - topFijo;
        // Centro del tramo de ese sabor
        const destino = inicioRiel + recorrido() * ((indice + 0.5) / chips.length);
        window.scrollTo({ top: destino, behavior: SIN_ANIMACIONES ? 'auto' : 'smooth' });
    }

    function construir() {
        const sabores = Tienda.config.sabores;

        chips = sabores.map((sabor, i) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'chip-sabor';
            chip.textContent = sabor.nombre;
            chip.style.setProperty('--c', sabor.color);
            chip.addEventListener('click', () => irASabor(i));
            return chip;
        });
        descripciones = sabores.map((sabor) => {
            const p = document.createElement('p');
            p.className = 'sabor-desc';
            p.textContent = sabor.descripcion || sabor.nombre;
            return p;
        });
        cajaChips.replaceChildren(...chips);
        cajaDescripciones.replaceChildren(...descripciones);

        // Un boli por sabor, todos apilados en el mismo sitio; el CSS muestra
        // solo el activo y anima la entrada y la salida.
        if (escenario) {
            escenario.querySelectorAll('.boli').forEach(b => b.remove());
            bolis = sabores.map((sabor) => {
                const tieneImagen = SABORES_CON_IMAGEN.includes(sabor.id);
                const boli = document.createElement('div');
                boli.className = tieneImagen ? 'boli' : 'boli boli-tenido';
                boli.style.setProperty('--c', sabor.color);

                const img = document.createElement('img');
                img.src = `img/boli-${tieneImagen ? sabor.id : IMAGEN_NEUTRA}.webp`;
                img.alt = '';
                img.draggable = false;
                img.width = 720;
                img.height = 720;
                img.decoding = 'async';
                boli.append(img);
                if (!tieneImagen) boli.append(Object.assign(document.createElement('span'), { className: 'boli-tinte' }));
                return boli;
            });
            escenario.append(...bolis);
        }

        activo = -1;
        actualizar();
    }

    function activar(indice) {
        if (indice === activo) return;
        activo = indice;
        chips.forEach((chip, i) => {
            chip.classList.toggle('activo', i === indice);
            chip.setAttribute('aria-pressed', String(i === indice));
        });
        descripciones.forEach((d, i) => d.classList.toggle('activo', i === indice));

        // Los que ya pasaron salen por la izquierda; los que faltan esperan a la derecha
        bolis.forEach((b, i) => {
            b.classList.toggle('activo', i === indice);
            b.classList.toggle('pasado', i < indice);
        });
        if (flechaAnterior) {
            flechaAnterior.disabled = indice <= 0;
            flechaSiguiente.disabled = indice >= chips.length - 1;
        }
        if (escenario) {
            const sabor = Tienda.config.sabores[indice];
            escenario.style.setProperty('--c', sabor.color);
            escenario.setAttribute('aria-label', `Mini boli de ${sabor.nombre}`);
        }
    }

    function actualizar() {
        agendado = false;
        if (chips.length === 0) return;
        const topFijo = parseFloat(getComputedStyle(interno).top) || 0;
        const avanzado = topFijo - riel.getBoundingClientRect().top;
        const progreso = Math.min(0.999, Math.max(0, avanzado / recorrido()));
        activar(Math.floor(progreso * chips.length));
    }

    function agendar() {
        if (agendado) return;
        agendado = true;
        requestAnimationFrame(actualizar);
    }

    window.addEventListener('scroll', agendar, { passive: true });
    window.addEventListener('resize', agendar);

    // ----------------------------------------------------------------------
    // También hacia los lados: deslizar el dedo (o arrastrar con el mouse)
    // sobre el boli, o deslizar de lado en el trackpad, pasa de sabor. Lo
    // vertical sigue siendo scroll normal (CSS: touch-action: pan-y).
    // Todo termina en irASabor(), así el scroll y el sabor nunca se desfasan.
    // ----------------------------------------------------------------------
    const moverSabor = (paso) => {
        if (chips.length === 0) return;
        const destino = Math.min(chips.length - 1, Math.max(0, activo + paso));
        if (destino !== activo) irASabor(destino);
    };

    let flechaAnterior = null;
    let flechaSiguiente = null;
    // Las flechas y el deslizar van en el contenedor, no dentro del escenario:
    // el escenario es role="img" y lo que va adentro no lo leen los lectores de pantalla.
    const carrusel = document.getElementById('boliCarrusel');
    if (escenario && carrusel) {
        const flecha = (clase, icono, etiqueta, paso) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `boli-flecha ${clase}`;
            b.setAttribute('aria-label', etiqueta);
            const svg = document.createElementNS(SVG_NS, 'svg');
            svg.setAttribute('class', 'icono');
            svg.setAttribute('aria-hidden', 'true');
            const uso = document.createElementNS(SVG_NS, 'use');
            uso.setAttribute('href', `#${icono}`);
            svg.append(uso);
            b.append(svg);
            b.addEventListener('click', () => moverSabor(paso));
            carrusel.append(b);
            return b;
        };
        flechaAnterior = flecha('boli-flecha--anterior', 'flecha-izq', 'Sabor anterior', -1);
        flechaSiguiente = flecha('boli-flecha--siguiente', 'flecha-der', 'Sabor siguiente', 1);

        const UMBRAL_PX = 40;
        let inicio = null;
        carrusel.addEventListener('pointerdown', (e) => {
            if (e.target.closest('.boli-flecha')) return;
            inicio = { x: e.clientX, y: e.clientY };
        });
        carrusel.addEventListener('pointerup', (e) => {
            if (!inicio) return;
            const dx = e.clientX - inicio.x;
            const dy = e.clientY - inicio.y;
            inicio = null;
            // Solo cuenta si fue claramente de lado (no un intento de scroll)
            if (Math.abs(dx) < UMBRAL_PX || Math.abs(dx) < Math.abs(dy) * 1.2) return;
            moverSabor(dx < 0 ? 1 : -1); // hacia la izquierda = siguiente
        });
        carrusel.addEventListener('pointercancel', () => { inicio = null; });

        // Trackpad: un solo cambio por gesto, aunque el gesto mande muchos eventos
        let ultimoGiro = 0;
        carrusel.addEventListener('wheel', (e) => {
            if (Math.abs(e.deltaX) < 25 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
            e.preventDefault();
            const ahora = Date.now();
            if (ahora - ultimoGiro < 700) return;
            ultimoGiro = ahora;
            moverSabor(e.deltaX > 0 ? 1 : -1);
        }, { passive: false });
    }

    repintarSabores = construir;
    construir();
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
        uso.setAttribute('href', '#copo');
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
