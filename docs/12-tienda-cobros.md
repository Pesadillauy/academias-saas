# Pago adentro de la tienda: cobros, impuestos y cómo abrirla

Investigado el 2026-12-22 en fuentes oficiales. Los importes cambian cada enero: revisarlos en los enlaces.

## Cómo se mueve el dinero
Cada vendedor conecta **su** cuenta de Mercado Pago. Cuando alguien compra, el dinero entra ahí y en el mismo pago Mercado Pago separa la comisión de PulsoLook ([pagos repartidos](https://www.mercadopago.com.uy/developers/en/docs/split-payments)). PulsoLook nunca guarda dinero ajeno.

Ejemplo, venta de UYU 2.000 más UYU 250 de envío: PulsoLook recibe UYU 200 (10 % del producto, sin contar el envío). El vendedor recibe el resto, menos lo que le cobra Mercado Pago.

- Un pedido es de una sola tienda. Un carrito con dos tiendas son dos pagos.
- Solo en pesos uruguayos.
- Si se devuelve, vuelve todo: el vendedor devuelve su parte y PulsoLook su comisión. Si el vendedor no tiene saldo, Mercado Pago rechaza la devolución y hay que reintentar.

## Quién factura qué
| Quién | A quién | Por cuánto |
|---|---|---|
| El vendedor | A quien compró | El total del pedido |
| PulsoLook | Al vendedor, una vez por mes | La comisión. Sale en `/admin/empresa`, "Qué hay que facturar", con RUT y domicilio |

- La comisión se tomó **con IVA incluido**: el 10 % es todo lo que paga el vendedor.
- Lo que se devuelve resta en el mes de la devolución (nota de crédito).
- No encontramos una norma vigente que obligue a una tienda como esta a retener impuestos ni a informar ventas a DGI. Sí existe para [alquileres](https://baezayasociados.com.uy/nuevas-obligaciones-para-plataformas-de-alquiler-dgi-reglamenta-el-regimen-de-informacion/), y en junio de 2026 la prensa contó que DGI [prepara retenciones para ventas online](https://www.ambito.com/uruguay/la-dgi-prepara-nuevos-controles-mipymes-alquileres-turisticos-y-ventas-online-n6288626). Volver a mirarlo antes de abrir.

### Cursos
Hoy es distinto: todo entra a la cuenta de PulsoLook y después se le paga al docente.
- La parte del docente es dinero por cuenta de un tercero y se documenta aparte. Ingreso propio es solo la comisión, que lleva IVA e IRAE ([consulta DGI 6418](https://www.impo.com.uy/bases/consultas-tributarias/6418-2021)).
- Un curso online vendido a alguien en Uruguay lleva IVA, salvo institución exonerada ([consulta DGI 5983](https://www.impo.com.uy/bases/consultas-tributarias/5983-2020)).
- Más adelante conviene pasar los cursos al mismo cobro repartido: el dinero ajeno deja de pasar por la cuenta propia. No está hecho.

## Lo que exige un trámite
1. **Empresa inscripta en DGI y BPS**, a nombre de quien sea titular de la cuenta de Mercado Pago que recibe la comisión.
2. **Factura electrónica**: toda empresa nueva que paga IVA la usa desde el inicio ([DGI](https://www.gub.uy/direccion-general-impositiva/comunicacion/noticias/facturacion-electronica-incorporacion-restantes-contribuyentes-iva)).

Costos de una unipersonal en 2026:
- IVA mínimo (literal E): $ 5.910 por mes, $ 1.478 el primer año y $ 2.955 el segundo ([DGI](https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/cuota-iva-minimo-valores-vigentes)). Tope de ventas de 305.000 UI por año.
- BPS: de $ 8.833 a $ 10.394 por mes con cobertura de salud; $ 5.143 si ya aporta como empleado ([BPS](https://www.bps.gub.uy/6665/industria-y-comercio.html)).

**Una sola duda queda sin confirmar:** si cobrar comisiones por intermediar entra en el IVA mínimo. Qué dijo DGI en casos parecidos y qué preguntar: `docs/14-empresa-y-facturacion.md`. Si no entra, va el régimen general: 22 % de IVA sobre la comisión y anticipos de IRAE.

## Lo que pide la ley al vender
- Mostrar quién vende antes de comprar: nombre, razón social, RUT, domicilio y correo ([decreto 51/026](https://www.impo.com.uy/bases/decretos/51-2026)). Se ve en `/tienda/comprar/…`.
- Resumen, posibilidad de corregir y aceptación expresa antes de pagar (decreto 167/021).
- 10 días corridos para arrepentirse desde el 1/1/2027, informados por escrito ([ley 20.531, art. 108](https://impo.com.uy/bases/leyes/20531-2026/108)). Va en la pantalla de compra, en el correo de confirmación y en `/compras/…`, donde se pide.

## Cómo abrirla
Tiene tres posiciones en `/admin/tienda`: **apagada**, **en prueba** (solo administración compra) y **abierta**. Arranca en prueba. No deja abrir mientras Mercado Pago esté en modo de prueba o falten los datos de la empresa.

1. En la aplicación PulsoLook de Mercado Pago ([Tus integraciones](https://www.mercadopago.com.uy/developers/panel/app)), editar los datos: activar PKCE y cargar esta dirección de redireccionamiento, idéntica: `https://noxpory.com/academias/api/cobros/retorno`
2. En Railway, cargar `MERCADOPAGO_CLIENT_ID` y `MERCADOPAGO_CLIENT_SECRET` de esa aplicación.
3. Hacer una compra y una devolución de prueba, con usuarios de prueba de Mercado Pago (el vendedor y quien compra tienen que ser cuentas distintas).
4. Pasar Mercado Pago a real: clave real y quitar `PAGOS_DE_PRUEBA`, en el mismo deploy. Las cuentas conectadas en prueba se vuelven a conectar.
5. Marcar "Abierta".

Cambiar `MERCADOPAGO_CLIENT_SECRET` obliga a cada vendedor a conectar otra vez: con esa clave se cifran sus permisos.

## Cómo está hecho
- `0065_tienda_pedidos.sql`: pedidos, stock, permisos y comisiones. Los precios, el envío y la comisión los calcula la base. Prueba: `supabase/tests/tienda_pedidos.sql`.
- `src/adaptadores/cobros`: Mercado Pago y la pasarela simulada. `src/servicios/pedidos.ts`: cobrar, confirmar, devolver.
- El aviso de Mercado Pago solo dice qué pago mirar; estado e importe se leen de Mercado Pago. Un aviso repetido no hace nada y un segundo pago del mismo pedido se devuelve solo.
- Un pedido sin pagar guarda el stock una hora.
- El permiso de cada vendedor dura 180 días y se renueva solo.
- Si un vendedor no devuelve el dinero en 7 días, aparece en los pendientes de administración.
