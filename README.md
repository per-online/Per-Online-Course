# per / en abierto

Sitio estático con Astro: una portada pública en `/` y una lectura centrada en nomenclatura náutica en `/curso/ut-01/`. La portada presenta «Entiende el barco. Aprende con calma.» y enlaza a la muestra real, sin variantes por consulta. La lectura incluye orientación a bordo, dimensiones y una comprobación de concepto con `details` / `summary` nativos, sin guardar respuestas.

El diseño Ocean mineral comparte marca, documento y pie de página: superficies claras, texto azul grisáceo de alto contraste, acciones en verde azulado y pequeños acentos amarillos. La lectura usa 17 px en móvil y 18 px en escritorio, interlineado de 1,8 y un máximo de 66 caracteres tipográficos por línea. No se cargan fuentes ni recursos externos.

Las 11 unidades teóricas serán públicas; solo existe una muestra parcial de UT 1. No es material oficial ni un curso completo, no otorga certificación ni tiene validez para el examen. Se conservan el SVG local y una página española `404.html` con la misma identidad visual. Generar esa página no configura el comportamiento 404 del alojamiento.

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
node --test tests/*.test.mjs tests/acceptance/artifact.test.mjs
# Repetir HTTP contra el origen real después de publicar:
SITE_BASE_URL=https://SU-ORIGEN-AMPLIFY node --test tests/acceptance/http.test.mjs
git diff 66b663a02f117cd60f2478e9ffd71211ec5f41d6c05209020a1bcf812124e6ae -- tests/acceptance/
```

Sin `SITE_BASE_URL`, las pruebas HTTP se omiten explícitamente: eso no valida el alojamiento. Revisar también móvil y escritorio, teclado, foco visible, contraste, ausencia de desbordamiento y lectura con tecnología de asistencia. Los criterios completos están en `tests/acceptance/CONTRACT.md`.

## Amplify Gen 3: configuración y publicación

La aplicación existente es **Amplify Gen 3**, en `eu-north-1`. Su configuración nativa está en `amplify.jsonc`: instala con `npm ci`, compila con `npm run build` y publica `dist/`. `amplify.yml` conserva la configuración de Hosting clásico; no debe tomarse como evidencia de la configuración efectiva de esta aplicación Gen 3.

Los despliegues de producción `yfbbg6awb6`, `qru3rfy91r` y, después de publicar la corrección de configuración, `sqii79dg55` fallaron con `GIT_CLONE_FAILED` antes de ejecutar la instalación o compilación del sitio. CloudWatch solo contenía una validación informativa de autenticación, sin un error de Astro. El repositorio es público y el commit de `main` sí pudo clonarse localmente. Eso no demuestra que la integración Git de AWS funcione ni identifica la causa interna de AWS.

Además, la aplicación tenía `Web.BuildConfig.OutputDirectory = ".amplify"`, pero esta compilación estática genera `dist/`. Se corrigió también el ajuste remoto a `dist` con `aws amplifygen3 app edit --app per-online-course --output-dir dist --profile free-per-course --region eu-north-1`. `amplify.jsonc` conserva el mismo valor en el repositorio, y `tests/gen3-config.test.mjs` comprueba la configuración y las páginas generadas. Esta corrección no repara por sí misma el fallo de clonación.

### Alternativa a la clonación gestionada

Tras compilar y validar localmente, una publicación de artefactos evita el paso Git y la compilación remota. **Requiere aprobación expresa del propietario antes de ejecutar producción**:

```sh
npm run build
node --test tests/*.test.mjs tests/acceptance/artifact.test.mjs
# Solo después de aprobar el despliegue de producción:
aws amplifygen3 deploy --app per-online-course --env production --prebuilt dist --profile free-per-course --region eu-north-1
```

Se carga únicamente el artefacto estático, no las notas locales ni las habilidades. No utilizar `--allow-destroy`: el backend existente debe conservarse.

La publicación inicial del artefacto `e8bg9wlmlp` funcionó en su URL inmutable, pero entonces la URL estable devolvía HTTP 404. Dos promociones explícitas fueron rechazadas con `Alias routing was concurrently modified`; se conserva este dato como antecedente, no como estado actual.

En la última publicación aprobada por el propietario, `xdoaueydj5` terminó con estado `SUCCEEDED`, sin migraciones aplicadas y conservando el backend. Tanto la URL estable `https://per-online-course-kku2r4.amplify.app/` como la inmutable `https://xdoaueydj5--per-online-course-kku2r4.amplify.app/` devolvieron HTTP 200 para portada, UT 1 y SVG, con los tipos de contenido esperados. Esa comprobación usó peticiones HTTPS con el `User-Agent` descriptivo `PER-Open-Course-Verification/1.0`, sin cookies ni autenticación. Corresponde al artefacto anterior al rediseño; el nuevo diseño requiere revisión visual y publicación aprobada por separado. Esta implementación no ha desplegado ni vuelto a comprobar el origen real.

Después de publicar, obtener el origen de producción y comprobar el comportamiento real:

```sh
SITE_BASE_URL=https://per-online-course-kku2r4.amplify.app node --test tests/acceptance/http.test.mjs
```

En las verificaciones anteriores, las pruebas HTTP congeladas no enviaban `User-Agent`; AWS respondió HTTP 403 e indicó expresamente que faltaba esa cabecera. La comprobación complementaria con esa cabecera sí obtuvo HTTP 200. Los archivos de `tests/acceptance/` siguen intactos: cualquier corrección del cliente de pruebas debe revisarse por separado. Las rutas inexistentes en ambos orígenes de `xdoaueydj5` devolvieron HTTP 404 en texto plano, no la página española personalizada; ese requisito sigue pendiente. No se afirma que la suite HTTP congelada pase ni que el alojamiento esté completamente validado.

Una publicación directa es una alternativa operativa, no prueba que los futuros despliegues Git estén reparados. Si la clonación gestionada vuelve a fallar, revisar la conexión GitHub en la consola y, si persiste, abrir un caso con AWS indicando el ID de despliegue, región y hora. Los logs actuales no permiten afirmar que falten permisos GitHub.

Antes de reactivar despliegues automáticos, revisar el repositorio/rama y la configuración efectiva. No hacer push a `main` sin aprobar el despliegue: producción está configurada para reaccionar a `PUSH`.

La aplicación tiene un backend creado previamente. Este sitio no lo utiliza ni lo elimina. Comprobar elegibilidad y consumo en Billing/Free Tier para esta cuenta; ni las pruebas locales ni una publicación exitosa garantizan coste cero. La URL estable ya respondió correctamente en la última comprobación, pero siguen pendientes la aceptación HTTP completa, la página 404 personalizada del alojamiento y la reparación de la clonación Git gestionada. No se deben repetir compilaciones para resolver esos fallos sin evidencia nueva.
