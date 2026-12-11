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
node --test tests/static-site.test.mjs tests/gen3-config.test.mjs
# Repetir HTTP contra el origen real después de publicar:
SITE_BASE_URL=https://SU-ORIGEN-AMPLIFY node --test tests/acceptance/http.test.mjs
git diff 66b663a02f117cd60f2478e9ffd71211ec5f41d6c05209020a1bcf812124e6ae -- tests/acceptance/
```

Sin `SITE_BASE_URL`, las pruebas HTTP se omiten explícitamente: eso no valida el alojamiento. Revisar también móvil y escritorio, teclado, foco visible, contraste, ausencia de desbordamiento y lectura con tecnología de asistencia. Los criterios completos están en `tests/acceptance/CONTRACT.md`.

## Amplify Gen 3: configuración y publicación

La aplicación existente es **Amplify Gen 3**, en `eu-north-1`. Su configuración nativa está en `amplify.jsonc`: instala con `npm ci`, compila con `npm run build` y publica `dist/`. `amplify.yml` conserva la configuración de Hosting clásico; no debe tomarse como evidencia de la configuración efectiva de esta aplicación Gen 3.

Los despliegues de producción `yfbbg6awb6` y `qru3rfy91r` fallaron con `GIT_CLONE_FAILED` antes de ejecutar la instalación o compilación del sitio. CloudWatch solo contenía una validación informativa de autenticación, sin un error de Astro. El repositorio es público y el commit de `main` sí pudo clonarse localmente. Eso no demuestra que la integración Git de AWS funcione ni identifica la causa interna de AWS.

Además, la aplicación tenía `Web.BuildConfig.OutputDirectory = ".amplify"`, pero esta compilación estática genera `dist/`. Se corrigió también el ajuste remoto a `dist` con `aws amplifygen3 app edit --app per-online-course --output-dir dist --profile free-per-course --region eu-north-1`. `amplify.jsonc` conserva el mismo valor en el repositorio, y `tests/gen3-config.test.mjs` comprueba la configuración y las páginas generadas. Esta corrección no repara por sí misma el fallo de clonación.

### Alternativa a la clonación gestionada

Tras compilar y validar localmente, una publicación de artefactos evita el paso Git y la compilación remota. **Requiere aprobación expresa del propietario antes de ejecutar producción**:

```sh
npm run build
node --test tests/static-site.test.mjs tests/gen3-config.test.mjs tests/acceptance/artifact.test.mjs
# Solo después de aprobar el despliegue de producción:
aws amplifygen3 deploy --app per-online-course --env production --prebuilt dist --profile free-per-course --region eu-north-1
```

Se carga únicamente el artefacto estático, no las notas locales ni las habilidades. No utilizar `--allow-destroy`: el backend existente debe conservarse.

Con aprobación del propietario se publicó el artefacto como `e8bg9wlmlp`, con estado `SUCCEEDED` y sin migraciones aplicadas. Su URL inmutable, `https://e8bg9wlmlp--per-online-course-kku2r4.amplify.app/`, devolvió HTTP 200 para portada, muestra UT 1 y SVG. La URL estable de producción siguió devolviendo HTTP 404 pese a señalar ese despliegue como activo. Dos intentos de promoción explícita fueron rechazados con `Alias routing was concurrently modified`. Activar la promoción automática tampoco resolvió el problema. No se afirma que el alojamiento esté completamente validado.

Después de publicar, obtener el origen de producción y comprobar el comportamiento real:

```sh
SITE_BASE_URL=https://per-online-course-kku2r4.amplify.app node --test tests/acceptance/http.test.mjs
```

Las pruebas HTTP congeladas no envían `User-Agent`; AWS responde HTTP 403 e indica expresamente que falta esa cabecera. Una comparación cambiando solo esa cabecera devolvió HTTP 200 en la URL inmutable. Los archivos de `tests/acceptance/` siguen intactos: cualquier corrección del cliente de pruebas debe revisarse por separado. Además, una ruta inexistente en la URL inmutable devolvió HTTP 404 en texto plano, no la página española personalizada; ese requisito sigue pendiente.

Una publicación directa es una alternativa operativa, no prueba que los futuros despliegues Git estén reparados. Si la clonación gestionada vuelve a fallar, revisar la conexión GitHub en la consola y, si persiste, abrir un caso con AWS indicando el ID de despliegue, región y hora. Los logs actuales no permiten afirmar que falten permisos GitHub.

Antes de reactivar despliegues automáticos, revisar el repositorio/rama y la configuración efectiva. No hacer push a `main` sin aprobar el despliegue: producción está configurada para reaccionar a `PUSH`.

La aplicación tiene un backend creado previamente. Este prototipo no lo utiliza ni lo elimina. Comprobar elegibilidad y consumo en Billing/Free Tier para esta cuenta; ni las pruebas locales ni una publicación exitosa garantizan coste cero. La validación completa en vivo, la reparación de la URL estable y el comportamiento de las rutas inexistentes siguen pendientes. No se deben repetir compilaciones para resolver estos fallos sin evidencia nueva.
