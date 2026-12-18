# Bolis Súper Fríos — Tienda en línea

Tienda en línea de un negocio local de bolis en Medellín. Reemplazó la toma de pedidos manual por WhatsApp con un catálogo, carrito y checkout conectados a una API propia.

**Sitio en vivo:** https://bolissuperfrios.vercel.app

## Qué hace
- Catálogo con los 5 sabores del combo y carrito por paquetes.
- Checkout para pedidos a domicilio, con ticket de confirmación y respaldo por WhatsApp si el servidor no responde.
- Precios, sabores e imágenes configurables desde un panel de administración, sin tocar código.

## Tecnologías
- **Frontend:** HTML, CSS y JavaScript (sin framework), desplegado en Vercel.
- **Backend (repositorio privado):** API en Node.js + Express, base de datos PostgreSQL en Supabase, correos con Resend y tareas programadas con GitHub Actions, desplegado en Render.
- **Panel interno:** aplicación en React para inventario, caja y reportes.

## Decisiones técnicas
- **Seguridad:** política de seguridad de contenido (CSP) estricta, Row Level Security en la base de datos, límite de peticiones por IP y protección contra bots en el formulario.
- **Pedidos confiables:** el precio lo calcula el servidor (no el navegador) y cada pedido lleva una clave de idempotencia para no duplicarse si la persona reintenta.
- **Costo cero:** toda la infraestructura funciona en planes gratuitos.

## Autor
Jonathan Jurado — [GitHub](https://github.com/JP20-Jonathan)
