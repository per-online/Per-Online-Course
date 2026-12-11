# PER a bordo

Experimento mínimo de alojamiento estático con Astro: portada en español, muestra pública de UT 1 en `/curso/ut-01/`, SVG local y página `404.html`. Las 11 unidades teóricas serán públicas; solo existe una muestra parcial de UT 1. No es material oficial ni un curso completo.

## Desarrollo y comprobación

Requisitos: Node **22.23.4 o superior**, npm **9.6.5 o superior**, según los requisitos de Astro 7.5.0. `amplify.yml` selecciona Node 22.23.4. No se necesitan variables de entorno ni credenciales.

```sh
npm ci
npm run dev
# En otra ejecución, generar y servir el artefacto estático:
npm run build
npm run preview -- --port 4321
```

El resultado publicable es únicamente `dist/`. Astro usa `output: 'static'`, sin adaptador SSR. No hay autenticación, base de datos, analítica, servicios de backend ni JavaScript de cliente. Los estilos y el SVG son locales, sin fuentes externas.

La instalación fijada presenta 4 avisos moderados en `npm audit --omit=dev`, en la cadena `css-what` / `css-select` / `svgo` / Astro. No se ha aplicado `npm audit fix --force`, que propone cambiar la versión mayor de Astro. Revisar estos avisos antes de ampliar el prototipo.

Ejecutar directamente las pruebas independientes congeladas en el commit `66b663a02f117cd60f2478e9ffd71211ec5f41d6c05209020a1bcf812124e6ae`, sin modificar sus archivos:

```sh
DIST_DIR="$PWD/dist" node --test tests/acceptance/artifact.test.mjs
SITE_BASE_URL=http://127.0.0.1:4321 node --test tests/acceptance/http.test.mjs
node --test tests/static-site.test.mjs
# Repetir HTTP contra el origen real después de publicar:
SITE_BASE_URL=https://SU-ORIGEN-AMPLIFY node --test tests/acceptance/http.test.mjs
git diff 66b663a02f117cd60f2478e9ffd71211ec5f41d6c05209020a1bcf812124e6ae -- tests/acceptance/
```

Sin `SITE_BASE_URL`, las pruebas HTTP se omiten explícitamente: eso no valida el alojamiento. Revisar también móvil y escritorio, teclado, foco visible, contraste, ausencia de desbordamiento y lectura con tecnología de asistencia. Los criterios completos están en `tests/acceptance/CONTRACT.md`.

## Amplify: pasos manuales antes de publicar

Este repositorio no identifica una aplicación ni acredita una URL publicada. No se han cambiado recursos AWS. El propietario debe:

1. Abrir AWS Amplify en la región y cuenta existentes, seleccionar la aplicación conectada y confirmar repositorio y rama `spike/amplify-static`. No crear recursos ni dominios nuevos para esta prueba.
2. En **Hosting > Build settings**, comprobar que se usa `amplify.yml` del repositorio: Node 22.23.4, `npm ci`, `npm run build` y artefactos `dist/**/*`. Elegir una imagen de compilación con `nvm` y esa versión de Node disponible. No añadir backend ni adaptador SSR.
3. En **Hosting > Rewrites and redirects**, quitar cualquier fallback SPA a `index.html` con estado 200. Configurar la respuesta de ruta inexistente a `/404.html` con estado **404 (Rewrite)**, por ejemplo origen `/<*>`, destino `/404.html`, tipo 404; no usar 200, 301 ni 302. Confirmar que `/` y `/curso/ut-01/` siguen sirviéndose sin redirección. La configuración de consola no vive en `amplify.yml`.
4. Solo tras la aprobación del propietario, publicar el commit revisado y ejecutar el build de la rama. Copiar el origen HTTPS mostrado por Amplify y ejecutar las pruebas HTTP anteriores contra él. Comprobar el SVG y una ruta inexistente. Hacer después un segundo cambio pequeño revisado y repetir para verificar el redespliegue. Un build verde no prueba estas respuestas HTTP.
5. Revisar **Billing and Cost Management > Credits / Free Tier / Bills** y el uso de Amplify para la cuenta concreta, incluidos vencimiento de créditos, cuotas y posible retraso de medición. No hay evidencia aquí de elegibilidad gratuita ni de un límite duro de gasto. Los presupuestos y alertas no son por sí solos un corte de facturación.
6. Para parar nuevos despliegues, en **App settings > Branch settings**, seleccionar la rama y desactivar **Enable auto build**. Cancelar cualquier build activo. Para retirar el experimento, el propietario puede desconectar/eliminar la rama de alojamiento en esa consola tras confirmar qué URL deja de servir y qué recursos permanecen. Desactivar auto build no retira lo ya publicado ni garantiza coste cero.

Ni la publicación, ni el redespliegue, ni los ajustes de consola, ni la facturación quedan verificados por las pruebas locales.
