# CasoAparte Store

Tienda-catálogo con **panel de administrador**, **WhatsApp** y **bot de ayuda** (Suertudo, el gato mascota).

- **Frontend:** React 18 + Vite (sitio público en `/`, panel en `/admin`)
- **Backend:** Node.js + Express
- **Base de datos:** PostgreSQL (pensado para [Neon](https://neon.tech)); las fotos también se guardan ahí, optimizadas en WebP.

La primera vez que arranca, el servidor crea las tablas e importa automáticamente el catálogo de la hoja
`CASOAPARTE STORE _ CATÁLOGO.xlsx` (54 productos, 190 fotos, logo, imagen del hero, imágenes de categoría y la mascota).

---

## Ejecutar en local

Requisitos: Node 20+ y un PostgreSQL (local o Neon).

```bash
cp .env.example .env        # y completa los valores
npm install
npm run build               # compila el frontend
npm start                   # http://localhost:3000  ·  panel: http://localhost:3000/admin
```

Para desarrollar con recarga en caliente, en dos terminales:

```bash
npm run dev:server          # API en :3000
npm run dev:client          # Vite en :5173 (redirige /api al :3000)
```

### Variables de entorno

| Variable         | Para qué sirve                                                                 |
|------------------|--------------------------------------------------------------------------------|
| `DATABASE_URL`   | Cadena de conexión de PostgreSQL (Neon: *Connection string*, con `sslmode=require`). |
| `JWT_SECRET`     | Texto largo y aleatorio para firmar las sesiones del panel.                    |
| `ADMIN_EMAIL`    | Correo del primer administrador (solo se usa si no existe ninguno).            |
| `ADMIN_PASSWORD` | Contraseña del primer administrador (mínimo 8 caracteres). Cámbiala luego desde el panel. |
| `PORT`           | Opcional. Puerto del servidor (por defecto 3000).                              |

---

## Publicar en internet (Neon + Render)

1. **Base de datos:** crea un proyecto en Neon y copia la *connection string*.
2. **Código:** sube esta carpeta a un repositorio de GitHub (el `.gitignore` ya excluye `node_modules`, `dist` y `.env`).
3. **Render:** *New → Blueprint* y elige el repositorio. Render lee `render.yaml` y te pedirá
   `DATABASE_URL`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` (`JWT_SECRET` se genera solo).
   - Alternativa manual: *New → Web Service*, build `npm install && npm run build`, start `npm start`.
4. Abre la URL de Render → `/admin`, entra con tu correo y cambia la contraseña en **Administradores**.

> En el plan gratuito de Render el servicio se "duerme" tras 15 minutos sin visitas y la primera carga tarda unos segundos.
> Las fotos no se pierden al redesplegar porque viven en la base de datos.

---

## Qué se puede administrar

| Sección              | Qué hace                                                                                         |
|----------------------|--------------------------------------------------------------------------------------------------|
| **Resumen**          | Totales y pendientes (productos sin fotos, sin precio, categorías sin imagen).                   |
| **Productos**        | Crear, editar, eliminar. Fotos: subir varias, arrastrar para ordenar, quitar. Cambios rápidos de estado, destacado y visibilidad desde la tabla. El código se sugiere solo (KM061 → KM062). |
| **Categorías**       | Nombre, subtítulo, descripción, imagen de la tarjeta, orden y visibilidad.                       |
| **Contenido**        | Logo, textos e imagen del hero, títulos de cada sección, bloque "La tienda", redes y pie de página. En los títulos: `{texto}` = azul, `[texto]` = rosado. |
| **Bot y WhatsApp**   | Número de WhatsApp y mensaje inicial; nombre, saludo, avatar y textos del bot; preguntas frecuentes con palabras clave. |
| **Administradores**  | Dar o quitar acceso a otras personas y cambiar tu contraseña.                                    |

### Cómo responde el bot

1. Si el mensaje coincide con las **palabras clave** de una pregunta frecuente → da esa respuesta.
2. Si menciona un producto, personaje o colección → muestra hasta 4 productos (clic abre la ficha).
3. Entiende "Krosmaster", "D&D", "juegos de mesa", "destacados", "barato/económico".
4. Si no entiende → ofrece pasar a **WhatsApp** con la pregunta ya escrita.

Todos los botones de consulta abren WhatsApp con el nombre, código, precio y estado del producto.
Cada producto tiene un enlace compartible: `https://tu-dominio/?p=KM018`.

---

## Notas sobre la importación inicial

- Los productos `BAN…` quedaron en la categoría **Bandai**.
- `KM039` tenía `Activo = "Si"` (sin tilde): se importó como activo.
- `KM030` tenía dos fotos `_4` y ninguna `_3`: `KM030_4.jpg` se tomó como foto 3. Revísalo en el panel.
- Sin fotos: BAN004, BAN018, DND003, DND004, KM006 (KM006 es destacado).
- Sin precio (se muestran como "Consultar"): BAN001, BAN003, BAN019.
- La categoría Bandai no tiene imagen de tarjeta: súbela desde **Categorías**.
- Las respuestas del bot sobre envíos y pagos son genéricas: ajústalas con tus condiciones reales.

## Descuentos por tiempo

En **Productos → Editar → Descuento** eliges el porcentaje (atajos de 10 %, 15 %, 20 %, 30 % y 50 %, u otro valor) y,
opcionalmente, cuándo empieza y cuándo termina (atajos: 24 horas, 3 días, 1 semana, hasta fin de mes).

- En la tienda se ve el precio anterior tachado, el precio con descuento, la etiqueta `-20%` y una cuenta regresiva.
- Aparece una sección **Ofertas** y un filtro 🔥 **Ofertas** en el catálogo, solo cuando hay descuentos activos.
- El bot responde a "ofertas", "descuentos" o "promos", y el mensaje de WhatsApp incluye el precio con descuento.
- Al vencer, el descuento desaparece solo. En el panel queda marcado como *Vencido* para que lo renueves o lo quites.
- Los descuentos programados (con fecha de inicio futura) se ven en el panel como *Programado* y no aparecen en la tienda hasta esa fecha.
- El precio final se redondea a la centena más cercana.

## Carrito y pago con Bre-B

1. El cliente agrega productos al carrito (🛒 en la tarjeta o «Agregar al carrito» en la ficha).
2. Llena sus datos: nombre, documento, celular, correo, ciudad, barrio, dirección y notas. Se recuerdan para la próxima compra.
3. Ve el total, el **QR de Bre-B** y la **llave** (con botones para copiar el valor y la llave, y para descargar el QR).
4. Toca **«Ya pagué · Enviar comprobante»**: se abre WhatsApp con el pedido completo (código, productos, total y datos)
   para que adjunte la captura del pago.

- Los precios se recalculan en el servidor, con los descuentos vigentes, así que nadie puede alterar el total.
- Cada pedido queda en **Pedidos** (panel) con su estado: Pendiente de pago → Comprobante enviado → Pagado → Enviado → Entregado (o Cancelado).
  Bre-B no avisa automáticamente: verifica en tu app que el dinero llegó antes de marcarlo como *Pagado*.
- La cuenta, la llave, el titular, el QR y los textos se cambian en **Pagos**. El QR se guarda sin pérdida de calidad.
- Los productos sin precio, *Agotados* o *Reservados* no se pueden agregar al carrito: siguen con el botón de WhatsApp.

## Pre-ventas

En **Productos → Editar → Pre-venta**: meta de reservas, reservas hechas por fuera (WhatsApp, en persona) y llegada estimada.

- Aparece la sección **Pre-ventas** con una barra de carga: la mascota camina sobre la barra hasta el porcentaje actual,
  y al llegar al 100 % salta con confeti y muestra «¡Carga completa!».
- Las reservas se cuentan solas con los pedidos del carrito (los cancelados no cuentan) más las reservas por fuera.
- Con «Cerrar las reservas al completar la meta», no se aceptan más reservas al llegar al 100 %.

## Reseñas

Cualquier visitante puede dejar una reseña con su nombre, de 1 a 5 estrellas y un comentario, sin registrarse.

- Sección **Reseñas** con el promedio, cuántas hay de cada estrella y las tarjetas de opiniones. La calificación también aparece en el bloque «La tienda».
- Por defecto, las reseñas nuevas esperan aprobación en **Panel → Reseñas** (Publicar / Ocultar / Eliminar). Se puede activar la publicación automática.
- Protección contra spam: máximo 4 reseñas por hora desde la misma conexión, un campo invisible que delata a los bots y no se aceptan varios enlaces.

## Modo noche

Botón de sol y luna en el encabezado de la tienda. La primera vez se usa el modo del sistema del visitante; después se recuerda
su elección. El cambio usa una transición circular desde el botón en Chrome, Edge y Safari 18+, y un fundido en los demás.
Los estilos están en `client/src/store/dark.css`. El panel de administrador se mantiene en modo claro.

## Administradores desde la consola

Usa la `DATABASE_URL` de tu `.env`, que es la misma base que usa la tienda publicada:

```bash
npm run admin -- correo@ejemplo.com "contraseña" "Nombre"   # crear (o cambiar la clave si ya existe)
npm run admin -- --list                                    # ver todos
npm run admin -- --delete correo@ejemplo.com               # quitar acceso
```

Para volver a cargar el catálogo original desde cero (**borra todo lo editado**): `npm run seed:force`.
