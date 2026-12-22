# Legales de Uruguay

Investigado el 2026-12-22 en fuentes oficiales (IMPO y gub.uy). Es una lectura de las normas, no un dictamen. Los impuestos y el cobro de la Tienda van aparte.

## Qué pide la ley y cómo se cumple
| Norma | Qué pide | Dónde está |
|---|---|---|
| [Ley 17.250, art. 16](https://impo.com.uy/bases/leyes/17250-2000/16) y [Ley 20.531, art. 108](https://impo.com.uy/bases/leyes/20531-2026/108) | Hasta el 31/12/2026, 5 días hábiles para arrepentirse. Desde el 1/1/2027, 10 días corridos, un enlace visible llamado "Botón de arrepentimiento" y avisar el derecho por escrito | `/arrepentimiento`, pie, ficha, planes y pago confirmado. Se aplican ya los 10 días |
| [Ley 17.250](https://www.impo.com.uy/bases/leyes/17250-2000), art. 31 | 60 días para salir de una renovación automática y 15 para procesarlo | Reembolsos, sección suscripciones |
| Ley 17.250, arts. 24 a 26 | La publicidad se tiene que poder probar | Términos, publicidad |
| [Decreto 167/021](https://www.impo.com.uy/bases/decretos-internacional/167-2021/1) y [Decreto 51/026](https://www.impo.com.uy/bases/decretos/51-2026/1) | Precio final, resumen y datos de quien vende antes de pagar, también si hay un intermediario | `/panel/academia/vendedor` y `QuienVende` |
| [Ley 18.331](https://impo.com.uy/bases/leyes/18331-2008) | Consentimiento con constancia, informar para qué se usan los datos, responder en 5 días hábiles, cuidado al guardar datos afuera | `/aceptar`, `aceptaciones_legales`, Privacidad |
| [Guía de cookies de la URCDP](https://www.gub.uy/unidad-reguladora-control-datos-personales/sites/unidad-reguladora-control-datos-personales/files/documentos/publicaciones/Guia%2Bcookies%2By%2Bperfiles.pdf) | Informar y pedir permiso antes de instalar cookies. No habla de las necesarias: las que hacen falta para algo que la persona pidió se ponen sin preguntar y se explican | Aviso de cookies y Privacidad, sección 7. El anuncio por el que llegó, sin un Sí, no se guarda en el navegador: pasa a la cuenta solo si ingresa en esa visita y después de aceptar los textos, y el aviso lo dice |
| Decreto 64/020 | Avisar una falla de seguridad a la URCDP en 72 horas y tener una evaluación de impacto | Privacidad, sección 12. Evaluación: borrador en los archivos del proyecto |
| [Resolución 24/026 de la URCDP](https://www.gub.uy/unidad-reguladora-control-datos-personales/institucional/normativa/resolucion-n-24026-sobre-transparencia-responsabilidad-proactiva) | Explicar cómo se ordena lo que se ve y no perfilar a menores. Plazo: alrededor del 18/5/2027 | Privacidad, sección 4, y `sumar_gusto` |
| Código de la Niñez, art. 11, y Ley 9.739, art. 21 | Cuidar la imagen de menores y pedir consentimiento expreso para usar un retrato | Permiso al publicar, revisión previa y "Sacar una foto mía" |

Si cambian los pesos de `dominio/gustos.ts` o del sorteo de publicidad, hay que cambiar también la sección 4 de Privacidad.

## Decisiones
- Los 10 días valen para todas las compras de consumo, también los cursos digitales. La ley deja excluirlos con un permiso expreso previo (art. 16 bis), pero no lo usamos.
- Quien ya usó una parte puede recibir la devolución con ese descuento. En la garantía de 7 días no se descuenta nada.
- Mínimo de 13 años. La ley no fija uno; es una decisión propia.

## Trámites que quedan
1. **Datos de la empresa:** nombre o razón social, RUT, domicilio y correo. Se cargan en `/admin/empresa` y hacen falta antes de vender de verdad.
2. **Inscribir la base de datos en la URCDP:** gratis y en línea, con [Usuario gub.uy](https://www.gub.uy/tramites/inscripcion-bases-datos-personales). Plazo de 90 días desde que empieza la actividad ([Decreto 664/008](https://www.impo.com.uy/bases/decretos/664-2008)); después se actualiza cada trimestre si algo cambia.
3. **Evaluación de impacto:** completar el borrador con los datos del titular y firmarla.
4. **Bolsa de trabajo:** el [Decreto 137/016](https://impo.com.uy/bases/decretos/137-2016) obliga a registrarse a las agencias de empleo y no aclara si alcanza a una página de avisos. Hay que consultarlo con el Ministerio de Trabajo. Si dice que sí, el [registro](https://www.gub.uy/tramites/registro-agencias-empleo-privadas) es gratis, pero pide certificación de un escribano. Mientras tanto, nunca cobrarle a quien busca trabajo.
5. **Desafíos con premio o sorteo:** antes de hacerlos hay que ver si necesitan autorización de Defensa del Consumidor.
6. **Vender en Brasil:** textos propios según la ley de ese país.

## Revisado y no obliga
- **Accesibilidad digital:** el [Decreto 406/022](https://www.impo.com.uy/bases/decretos/406-2022) alcanza al Estado; a los privados solo si se amplía.

## Lo que no está resuelto
- La edad y la autorización del tutor son una declaración: no se verifican.
- Brasil no figura en la [lista de países adecuados](https://www.gub.uy/unidad-reguladora-control-datos-personales/) que encontramos, así que la transferencia se apoya en el consentimiento. Conviene preguntarlo al inscribir la base.
- La devolución es manual. Hay que hacerla apenas llega el pedido.
