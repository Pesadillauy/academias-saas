# El día que haya empresa: trámites, datos y facturación

Investigado el 2026-12-22. Todavía no hay empresa y nada de esto corre apuro: los pagos siguen en modo de prueba. Los importes cambian cada enero: revisarlos en los enlaces. Qué se factura y por qué: `docs/12-tienda-cobros.md`. Lo legal: `docs/11-legales-uruguay.md`.

## Orden
| # | Qué | Dónde | Costo |
|---|---|---|---|
| 1 | Usuario gub.uy con identidad verificada | [gub.uy](https://www.gub.uy/) | Gratis |
| 2 | Inscribir la unipersonal en DGI y BPS, en un solo trámite | [Trámite](https://www.gub.uy/tramites/inscripcion-empresa-unipersonal), "Iniciar trámite en línea" | Timbre de $ 270 (2026) |
| 3 | Certificado digital para facturar | Abitab, Correo o Antel | [Abitab, un año: $ 1.086 en IVA mínimo; Correo: $ 1.890](https://www.bill.uy/blog/certificado-digital-facturacion-uruguay) (dato de un proveedor) |
| 4 | Contratar un programa de factura electrónica del registro de proveedores habilitados | [Guía de DGI](https://www.gub.uy/direccion-general-impositiva/guia-ingreso-facturacion-electronica) | Según proveedor |
| 5 | Pedir el usuario de eFactura, rol "Homologación Simplificada" | Servicios en línea de DGI | Gratis |
| 6 | Cuenta de Mercado Pago con el RUT de la empresa y sus claves en Railway | `docs/06-lanzamiento.md` §7 y `docs/12-tienda-cobros.md` | Comisión por cobro |
| 7 | Cargar los datos y la fecha "Facturar desde" | `/admin/empresa` | |
| 8 | Inscribir la base de datos en la URCDP, dentro de los 90 días | `docs/11-legales-uruguay.md` | Gratis |

- **Cuándo empezar:** el trámite en línea se hace dentro del mes en que arranca la actividad (o desde el 25 del mes anterior). Desde ese día corren BPS e IVA mínimo, se venda o no. Conviene inscribirse cuando el resto esté probado y haya con quién vender.
- **No cobrar de verdad hasta tener los pasos 1 a 7.** Toda empresa que paga IVA, también con IVA mínimo, factura en electrónico.
- **Costo por mes:** en `docs/12-tienda-cobros.md`.
- **Descuento en el programa:** hasta 80 UI por mes ($ 514 en 2026) para quien empieza o está en IVA mínimo, [solo por servicios hasta el 31/12/2026](https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/credito-contratacion-servicios-soluciones-facturacion-electronica-ui-80). Ver si lo prorrogan.

## Qué preguntar en DGI (teléfono 1344) antes de inscribirse
> Voy a tener una página propia que vende planes y publicidad, y cobra comisión por cursos y productos que venden otros. ¿Entro en IVA mínimo (literal E)?

Lo que encontramos apunta a que sí, pero ninguna consulta trata este caso:
- A favor: quien trabaja con sus propios equipos tiene renta de empresa y puede ir a IVA mínimo hasta 305.000 UI por año ([consulta 6466](https://www.impo.com.uy/bases/consultas-tributarias/6466-2022), videos con publicidad; [6739](https://ccea.com.uy/items/consulta-tributaria-dgi-no-6-739-17-10-2025/), artículos para blogs).
- En contra: conectar compradores con proveedores a mano se tomó como trabajo personal ([6496](https://www.impo.com.uy/bases/consultas-tributarias/6496-2022)), y eso queda afuera del IVA mínimo ([6740](https://www.impo.com.uy/bases/consultas-tributarias/6740-2025)).

Preguntar también si tener un sueldo en otra empresa cambia algo.

## Cada mes
1. En `/admin/empresa`, elegir el mes que cerró y descargar la planilla.
2. Hacer los comprobantes en el programa de factura electrónica. A quien tiene RUT, e-Factura; al resto, e-Ticket. Pasadas 5.000 UI, el e-Ticket lleva el documento de quien compra ([resolución 798/2012](https://www.impo.com.uy/bases/resoluciones-dgi-interes-general/798-2012)).
3. Pagar IVA mínimo y BPS.

Los planes y la publicidad son un comprobante por cobro: hacerlos el mismo día, sin esperar a fin de mes. Con muchos cobros conviene conectar el programa para que salgan solos; eso se hace cuando se elija cuál.

## Cómo está hecho
- `0075_empresa.sql`: tabla `empresa` (una fila, la ve cualquiera, la carga administración) y función `facturacion(mes)`. Prueba: `supabase/tests/empresa.sql`.
- De cursos, mentorías y tienda sale solo la comisión, sumada por mes y por quien vende. Una devolución resta en el mes en que se hace.
- Sin "Facturar desde", la lista incluye los pagos de prueba y avisa que es un ensayo. Con la fecha, quedan afuera los simulados y todo lo cobrado antes. La fecha tiene que ser el día en que se carga la clave real de Mercado Pago, no antes: los pagos hechos con la clave de prueba de Mercado Pago no se distinguen de los reales.
- Con Mercado Pago real y sin empresa cargada, los cursos, planes, mentorías y publicidad no se pueden pagar, y la tienda no se puede abrir.
