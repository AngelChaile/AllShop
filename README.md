# AllShop

Tienda de bazar, pastelería, hogar, ropa y accesorios de Zona Oeste. La interfaz usa HTML, CSS y módulos de JavaScript. El catálogo se lee desde Supabase y las operaciones administrativas y de pago pasan por Netlify Functions.

![Inicio de AllShop con productos del catálogo](docs/escritorio.jpg)

[Vista móvil](docs/movil.jpg) · [Imágenes de campaña](docs/imagenes.md) · [Sitio de producción](https://allshop1.netlify.app/)

## Probar en local

Con Node.js 22 o superior y npm, desde la raíz del proyecto se puede ejecutar

```sh
npm ci
npm start
```

Abrí [la vista local](http://127.0.0.1:4173/). La vista previa lee el catálogo público real. El servidor local solo entrega archivos estáticos. Para probar funciones de Netlify usá un entorno de prueba con las variables indicadas abajo. Los enlaces a WhatsApp y el formulario de contacto apuntan a canales reales.

| Comando | Qué comprueba |
| --- | --- |
| `npm test` | Importes, cupón, stock, carrito, sesiones, confirmación de pagos y migración SQL sobre PostgreSQL en memoria. |
| `npm run test:ui` | Compra a 390 y 1366 px, favoritos, búsqueda, galería, respaldo, accesibilidad con axe y panel administrativo. Usa Chrome y simula los servicios externos. Admite `CHROME_CHANNEL=msedge` para Edge. |
| `npm run build` | Copia los archivos públicos a `dist/`. Las funciones, las pruebas, la documentación y las variables de entorno quedan fuera del sitio estático. |

## Antes de publicar esta versión

1. Prepará una copia de prueba del esquema con las tablas existentes `productos`, `categorias` y `pedidos`. Revisá las políticas de acceso. El cliente de la tienda solo necesita leer el catálogo y las categorías. Los pedidos y las operaciones de escritura deben estar reservados al servidor. Revisá también los permisos del bucket `productos`. La carga desde el panel utiliza URLs firmadas.
2. Ejecutá [supabase/checkout.sql](supabase/checkout.sql) primero en esa copia. Crea `allshop_checkouts` y la función transaccional `confirmar_pago_allshop`. Sin la tabla y los permisos de servidor el checkout de Mercado Pago no comienza. El pedido por WhatsApp sigue disponible.
3. Configurá las variables de Netlify por entorno. El archivo [netlify.toml](netlify.toml) define la compilación, la carpeta publicada y las funciones. Para probar con otro proyecto de Supabase también hay que cambiar la URL y la clave **publicable** en [js/supabase-client.js](js/supabase-client.js) y adaptar el respaldo a ese proyecto.
4. Probá una compra de prueba en Mercado Pago, incluida una notificación repetida. Confirmá el importe final, el retorno, el registro del pedido y el descuento de stock. Verificá que el endpoint HTTPS `/.netlify/functions/webhook` reciba notificaciones de pago con la firma correspondiente al mismo entorno. Consultá las guías de [preferencias](https://www.mercadopago.com.ar/developers/es/reference/preferences/_checkout_preferences/post) y [webhooks](https://www.mercadopago.com.ar/developers/es/docs/your-integrations/notifications/webhooks).
5. Antes del cambio en producción, respaldá la base, revisá las preferencias de cobro anteriores que sigan abiertas y aplicá la migración al proyecto correcto. Las preferencias anteriores sin referencia de AllShop requieren conciliación aparte. Publicá después de verificar también el inicio de sesión, las cargas, el formulario y los canales de atención.

### Variables del servidor

| Variable | Uso |
| --- | --- |
| `SUPABASE_URL` | Proyecto del mismo catálogo que usa la tienda. |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave privada del servidor. Se admite `SUPABASE_KEY` si tiene los permisos equivalentes. |
| `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` | Credenciales de la aplicación de Mercado Pago. |
| `ADMIN_USER`, `ADMIN_PASS`, `ADMIN_TOKEN` | Usuario, contraseña y secreto aleatorio. La firma de sesión se deriva de la contraseña y del token. Se recomienda renovar el token de la versión anterior, que lo entregaba al navegador. |
| `SHOP_URL` | Origen HTTPS opcional para el retorno y el webhook. Si falta, se usan `DEPLOY_PRIME_URL`, `URL` y finalmente el dominio original de AllShop. |

Guardá los secretos solo en las variables de las funciones. El panel de [administración](admin/login.html) usa una cookie de sesión de ocho horas con `Secure`, `HttpOnly` y `SameSite=Strict`.

En producción, si Netlify también proporciona esas variables durante la compilación, se comprueban el acceso privado a la tabla de checkout y la consulta de medios de pago. El registro indica el resultado sin guardar respuestas ni credenciales. Una advertencia permite publicar la tienda y requiere revisar la integración afectada. Estas lecturas no prueban un cobro ni la recepción del webhook.

### Operación de la tienda

- El carrito almacena identificadores y cantidades. El servidor vuelve a calcular el total en centavos y comprueba el stock antes de crear la preferencia. El cupón existente `FAMILIA` aplica un 10 % por unidad en ambos medios de pago.
- El pago aprobado se procesa una sola vez por referencia. El carrito no reserva mercadería. Si otra compra agota un artículo antes de la confirmación, el pedido pagado se marca para revisión y el panel muestra una advertencia. No se descuentan parcialmente las unidades de ese pedido.
- La página de retorno consulta la confirmación registrada por el servidor. Si sigue pendiente, revisá el estado en Mercado Pago antes de repetir la operación. Los datos de entrega se trasladan a `pedidos` al confirmar el pago. Los intentos abandonados quedan en `allshop_checkouts`. Definí su plazo de conservación y limpieza según el funcionamiento del negocio.
- Las imágenes de portada de los productos se sirven en WebP desde [img/catalog](img/catalog). [js/covers.js](js/covers.js) asocia cada versión al archivo original de Storage. Al cambiar la foto por una nueva en el panel, se usa el nuevo archivo remoto. Las fotos adicionales se cargan en la ficha desde el bucket público de productos. Se omiten referencias antiguas a archivos que ya no están publicados. Si cambiás de proyecto, también actualizá los orígenes de imágenes y conexiones permitidos en la política de seguridad de `netlify.toml`.
- [js/products.js](js/products.js) contiene una copia de los 26 productos con stock al preparar esta versión. Si falla la consulta, se muestra esa copia, se desactiva Mercado Pago y se ofrece confirmar stock y precio por WhatsApp. Actualizá la copia al renovar el catálogo.
- El orden inicial de destacados se configura en [js/featuredProducts.js](js/featuredProducts.js) y respeta la marca de destacado del panel. El chat de Tawk.to se abre en otra pestaña mediante el enlace del pie de página. El sitio solo ejecuta scripts del mismo origen. La compilación incluye las versiones de SweetAlert2 y Supabase del archivo de bloqueo de npm.
- Se conservan el número de pedidos por WhatsApp, la dirección pública de correo y el destinatario de FormSubmit del sitio anterior. El correo visible y el destinatario son distintos. El horario publicado es el que figuraba en el pie de página, de lunes a sábados de 10 a 18 h.
