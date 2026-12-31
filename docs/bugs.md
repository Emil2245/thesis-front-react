# Defectos encontrados en el seam — catálogo y patrones

**Levantado:** 2026-09-06 · **Frontend:** `main` @ `32323b5` · **Backend:** `origin/main` @ `c337950`

Este documento existe porque el repositorio pasó meses con la suite en verde mientras seis
funcionalidades **no funcionaban en producción**. Ninguno de los defectos de aquí fue detectado por
`pnpm run verify`, y varios llevaban vivos desde julio.

Lo importante no es la lista. Son los **cuatro patrones** de §1: si los reconoces, no necesitas
esta lista. Si no, la vas a volver a escribir con nombres distintos dentro de dos meses.

---

## 0. La regla de los números, primero

> **Se visualiza en string. Se maneja en número.**
> — decisión del autor, 2026-09-06

Traducido a código, son **dos ejes que hay que mantener separados**. Confundirlos en uno solo es lo
que produjo los 11 `as never` que el repo arrastraba.

| Eje                                       | Quién lo decide            | Regla                                                                                    |
| ----------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------- |
| **Transporte** — qué viaja por el cable   | El backend. No se negocia. | `string` donde el backend serializa string · `number` donde serializa number             |
| **Manejo** — qué haces con el dato dentro | Esta decisión              | **Solo lectura → `string`** (se visualiza tal cual) · **Editable → `number`** cuantizado |

### El eje de transporte, medido

| Módulo                   | Campos                                                                                         | JSON                            |
| ------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------- |
| Presupuesto y cronograma | `totalGeneral`, `precioTotal`, `cantidad`, `pesoPonderado`, `avancePorPeriodo`                 | **string**                      |
| APU, insumo, parámetros  | `costoDirecto`, `costoIndirecto`, `costoTotal`, `precioUnitario`, `iva`, `porcentajeIndirecto` | **number**                      |
| Requests                 | todos                                                                                          | acepta número o string numérico |

**No lo adivines por el nombre del campo.** `precioTotal` es string y `precioUnitario` es number.
Lee el record de Java.

### Las tres reglas que se derivan

1. **El frontend no hace aritmética de dinero. Nunca.** Es la ADR 9: la variable de tesis
   `exactitud_calculo` depende de que no exista una segunda implementación del cálculo en
   TypeScript. Una diferencia entre dos totales **se le pide al backend** o se muestran las dos
   cifras. Hay guarda automática: `pnpm run guard:adr9`, encadenada dentro de `verify`.
2. **Se cuantiza una sola vez, en la frontera de entrada.** Cuando el usuario teclea, se convierte
   a número con la escala del campo y no se vuelve a tocar. El helper es
   `parsearEntradaNumerica(entrada, escala)` en `src/lib/decimal.ts`.
3. **Escalas fijas:** dinero **6** decimales (`ESCALA_DINERO`), porcentajes **4**
   (`ESCALA_PORCENTAJE`; en la fracción son **6** para herramienta menor e indirectos y **4** para el
   IVA y los rangos), pesos y avances del cronograma **8** (`ESCALA_AVANCE`). El backend cuantiza a esas escalas y rechaza más.

`toFixed` y `parseFloat` **solo** dentro de `src/lib/decimal.ts`. Cualquier otro sitio es un
segundo motor de cálculo naciendo.

### La doctrina anterior era falsa

Hasta el 2026-09-06 este repo afirmaba, en el README y en `AGENTS.md`:

> «Money travels as decimal strings … never parse to `number` and send it back»

**Es falsa desde que existe el backend real**, y fue exactamente la que produjo los `as never`: si
un DTO te obliga a castear para que compile, el que está mal es el DTO, no el dato. Si encuentras
esa frase en algún sitio, es documentación caducada — bórrala.

---

## 1. Los cuatro patrones

Todo lo de §2 cae en uno de estos. Son la parte reutilizable.

### Patrón A — el mock era la especificación

El caso más frecuente y el más caro. El handler MSW o el stub de Playwright inventa una forma que
el backend nunca ha mandado; el test valida el frontend contra un servidor imaginario que sí habla
el protocolo que el frontend espera. **Verde en el gate, roto en producción.**

Apareció **seis veces**, con seis caras distintas: formas de DTO, cuerpos de petición, la capa de
errores entera, la paginación de admin, los stubs de las capturas y el campo `alertas` que el
frontend se inventó.

> **Contramedida, ya instalada:** handlers estrictos (`soloCampos` en `src/test/handlers.ts`
> devuelve 400 ante propiedad desconocida), Zod en el seam (`getValidado`, `src/api/schemas.ts`) y
> validación del cuerpo de error. Un handler permisivo es un test que no prueba nada.

### Patrón B — el centinela numérico contra un id UUID

`presupuestoId > 0`, `usarId > 0`, `Number(params.id) === 99`. Escritos cuando los ids eran `Long`.
Con UUID string, **la comparación es falsa o `NaN` siempre**, y la rama entera se vuelve
inalcanzable — sin error, sin warning, sin test rojo.

> **Contramedida:** `!!id`. Y cuando cambies un tipo de id, `grep` las comparaciones numéricas
> antes de dar por hecho que el typecheck te cubre: `NaN > 0` compila perfectamente.

### Patrón C — el campo ausente no es el campo nulo

El backend usa `@JsonInclude(NON_NULL)` en varios records. Un campo nulo en Java **no aparece** en
el JSON: llega `undefined`, no `null`. Un `!== null` es entonces siempre verdadero.

> **Contramedida:** `!= null` (desigualdad laxa) para cualquier campo que venga del backend. Y en
> las fixtures, **omitir la clave** en vez de ponerla a `null` — una fixture con `null` hace pasar
> en falso el test que debía cazar esto.

### Patrón D — el test que no mira

Un test que navega y captura sin assertar. Un test de página que comprueba que «cargó». Un test de
mutación que comprueba que «resolvió». Todos pasan sobre una pantalla completamente caída.

> **Contramedida:** todo plan que toque un hook deja un **test de contrato sobre la petición
> saliente**, no un test de página. Y `capturar()` en `e2e/screenshots.spec.ts` ahora falla si hay
> un error boundary en la página — una aserción protege las once capturas.

---

## 2. El catálogo

Estado: todos **corregidos** salvo los marcados 🔴, que son del backend.

### 2.1 Funcionalidades que no funcionaban en producción

| #   | Qué estaba roto                                                                                                                     | Causa                                                                                                                                                                                                                    | Patrón | Plan  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ----- |
| 1   | **Seis hooks nunca disparaban**: `usePresupuesto`, `useResumen`, `useValidacion`, `useValidacionExport`, `useCronograma`, `useApus` | `enabled: presupuestoId > 0` con id UUID → siempre falso                                                                                                                                                                 | B      | `053` |
| 2   | **Import CSV de insumos y la antigua subida de logo mandaban JSON sin el fichero**                                                  | `src/api/client.ts` fijaba `Content-Type: application/json` en la instancia axios; axios 1.19 convierte todo `FormData` a JSON con esa cabecera                                                                          | A      | `062` |
| 3   | **Ninguna rama de error específica funcionaba, en ningún módulo** (17 usos en 8 archivos)                                           | El backend emite `ErrorPayload{codigo, mensaje}`; el frontend esperaba RFC 7807 y `ApiError.slug` leía `problem.type` → `is()` siempre `false`                                                                           | A      | `063` |
| 4   | **Añadir una línea de APU daba 400**                                                                                                | `ApuDetalleCrearRequest` no mandaba `seccionTipo`, que es `@NotNull`                                                                                                                                                     | A      | `059` |
| 5   | **Todo insumo de proyecto se pintaba como Central**                                                                                 | `SelectorInsumo` comparaba `fuente` con `"LOCAL"`; `InsumoCatalogoService` emite `esCentral ? "CENTRAL" : "PROYECTO"`                                                                                                    | A      | `059` |
| 6   | **Guardar plantilla de proyecto daba 404**                                                                                          | `POST /plantillas-proyecto` con el id en el cuerpo; el endpoint real es `POST /proyectos/{proyectoId}/guardar-plantilla`                                                                                                 | A      | `049` |
| 7   | **Crear desde plantilla navegaba a `/proyectos/undefined`**                                                                         | El hook tipaba el proyecto pelado; el backend devuelve el envoltorio `ProyectoDesdePlantillaResponse{proyecto, advertencias}`                                                                                            | A      | `049` |
| 8   | **El diálogo «crear desde plantilla» no abría nunca**                                                                               | Centinela `useState(0)` con `usarId > 0` contra ids string                                                                                                                                                               | B      | `049` |
| 9   | **La pantalla de bases centrales reventaba**                                                                                        | El mock devolvía una lista pelada, pero el backend devuelve `Page<T>`; el cliente no validaba la página normalizada                                                                                                      | A      | `050` |
| 10  | **Guardar parámetros de sistema daba 400**                                                                                          | Mandaba 4 campos de los 11, y 10 son `@NotNull`                                                                                                                                                                          | A      | `050` |
| 11  | **`AdminParametrosPage` pintaba valores por defecto sobre un 404**                                                                  | El handler de `/proyectos/:id` capturaba `/proyectos/parametros-sistema`; las rutas literales deben registrarse antes que las paramétricas                                                                               | A      | `057` |
| 12  | **`porcentajeIndirecto` se descartaba en silencio**                                                                                 | Iba dentro del cuerpo de `PATCH /apus/{id}`, que solo acepta `{codigo, descripcion, unidad}`; Jackson lo tiraba y la UI mostraba éxito. El endpoint real es `PATCH /apus/{id}/porcentaje-indirecto` con un escalar crudo | A      | `054` |
| 13  | **Editar %CI no invalidaba nada**                                                                                                   | Invalidaba solo `qk.apus`, y además pegaba al endpoint equivocado, así que nunca funcionó                                                                                                                                | —      | `054` |
| 14  | **El nombre de archivo de las descargas era inalcanzable**                                                                          | `descargar()` devolvía solo `.data`; ningún llamante podía leer `Content-Disposition` (helper retirado en la etapa 05)                                                                                                   | —      | `051` |
| 15  | **`DialogoAgregarItem` iteraba un objeto**                                                                                          | `get<ApuResumenResponse[]>` sobre un endpoint que devuelve `Page<ApuResumenResponse>` siempre                                                                                                                            | A      | `028` |
| 16  | **Guardar plantilla dejaba «Mis plantillas» rancia**                                                                                | `DialogoGuardarPlantilla` llamaba a `post` en paralelo al hook, sin invalidar                                                                                                                                            | —      | `052` |
| 17  | **Las cuatro pantallas de auth no distinguían ningún error**                                                                        | Consecuencia del #3: credenciales inválidas, email no verificado, cuenta desactivada, token expirado y cooldown caían todos al mensaje genérico                                                                          | A      | `063` |
| 18  | **`notificarError` se tragaba todos los 400**                                                                                       | Esperaba un `errores[]` que el backend nunca ha mandado                                                                                                                                                                  | A      | `063` |
| 19  | **Un fallo de red se hacía pasar por 404**                                                                                          | `problemDesconocido` sintetizaba `no-encontrado`                                                                                                                                                                         | —      | `063` |
| 20  | **`use-mobile` discrepaba consigo mismo en el umbral**                                                                              | Escuchaba la media query `max-width: 767px` pero leía `window.innerWidth`                                                                                                                                                | —      | `060` |

### 2.2 Cifras mal calculadas o mal mostradas

| #   | Qué se veía                                        | Causa                                                                                                                                                                             | Plan  |
| --- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| 21  | `39511.53200000001` en la comparación de versiones | `Number(vB.totalGeneral) - Number(vA.totalGeneral)` — aritmética de dinero en el cliente. **El endpoint no devuelve diferencias**: `ComparacionVersionesResponse` son dos totales | `061` |
| 22  | `Porcentaje (0–28.999999999999996 %)`              | `Number(rangoDescuentoMax) * 100` sin cuantizar                                                                                                                                   | `061` |
| 23  | Colas de float dentro de inputs del formulario     | Siete `Number(params.x) * 100` en `ParametrosPage`                                                                                                                                | `061` |
| 24  | `7.567,57 %` como peso de una actividad            | El cronograma manda **puntos porcentuales** (`"75.6757"`); `formatearPorcentaje` esperaba fracción y multiplicaba por 100                                                         | `055` |
| 25  | **Todos** los APU decían «Valor propio»            | `apu.porcentajeIndirecto !== null` sobre un campo omitido por `@JsonInclude(NON_NULL)`. La línea 35 del mismo archivo ya usaba `!= null`                                          | `065` |
| 26  | «Equipo» sin color y con la barra invisible        | `--chart-1` definida en `index.css` pero **no mapeada** en `@theme inline`; Tailwind v4 genera `bg-*` desde `--color-*`                                                           | `065` |

### 2.3 Contratos que el frontend se inventó

| #   | Qué declaraba el frontend                                                                                           | Qué manda el backend                                                                                                                                                  | Plan         |
| --- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 27  | `RubroResponse.alertas`                                                                                             | No existe                                                                                                                                                             | `053`        |
| 28  | `ProyectoDetalleResponse.alertas` con el banner `CI_NO_CONFIGURADO`                                                 | `ProyectoResponse` no tiene `alertas`, y `CI_NO_CONFIGURADO` no aparece en ningún archivo del backend. El banner **no podía salir nunca**; el fixture se lo inventaba | `062`        |
| 29  | `ApuResponse.porcentajeDescuento`, `ApuCalculoResponse.cdAjustado`                                                  | Retirados por diseño; hay contract tests del backend que **afirman que el endpoint no existe**                                                                        | `054`        |
| 30  | `PROBLEM_TYPES` con `reduccion-periodos-requiere-confirmacion`, `insumo-en-uso`, `csv-invalido`, `export-bloqueado` | Ninguno existe. Borrar un insumo en uso devuelve **400 `validacion`**; los errores de CSV llegan en un **200**                                                        | `055`, `063` |
| 31  | `InsumoUsoResponse` y la ruta `/uso`                                                                                | Forma distinta y la ruta es `/usos`                                                                                                                                   | `059`        |
| 32  | `RubroRefResponse.rubroId`                                                                                          | El campo es `id`                                                                                                                                                      | `059`        |
| 33  | `PlantillaApuEditarRequest.descripcion`                                                                             | `descripcionRubro`                                                                                                                                                    | `054`        |
| 34  | `advertencias?: string[]`                                                                                           | `List<AdvertenciaPlantillaResponse>` — objetos `{insumoCodigo, motivo, mensaje}`                                                                                      | `049`        |
| 35  | Handlers de admin con `{contenido, total, pagina, tamano}`                                                          | `Page<T>` = `{items, total, page, size, totalPaginas}`                                                                                                                | `050`        |

> **Corrección a la fila 30 (2026-12-17).** Contra Core real, borrar un insumo en uso ya devuelve
> **409 `insumo-en-uso`**. `PROBLEM_TYPES` y el handler de MSW reflejan ese código.

### 2.4 Tests y capturas que mentían

| #   | Qué                                                                                                                                                                                                                                                                                                                      | Plan  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| 36  | **`screenshots/08-presupuesto.png`, commiteada en el repo, era la foto de una pantalla reventada.** El stub devolvía una forma sin `porComponente`, `Object.entries(undefined)` lanzaba, y el error boundary lo atrapaba. `e2e` daba 20/20 porque el test navegaba y fotografiaba sin assertar. Roto desde el 2026-09-05 | `064` |
| 37  | Las ramas 409 de `insumo-en-uso` y `apu-referenciado` comparaban `Number(params.id)` con `99`/`2` — `NaN` contra un UUID, código muerto inalcanzable                                                                                                                                                                     | `057` |
| 38  | Las capturas con versión (`03`, `06`, `08`, `09`, `10`) fotografiaban un estado vacío: la fixture usaba `{id, numero, vigente}` en vez de `{presupuestoId, version, esVigente}`                                                                                                                                          | `055` |
| 39  | **26 de 27 hooks sin test.** La suite cubría páginas y componentes — la capa que consume el hook ya mockeado — nunca la que habla con la red. Y en los hooks vivía cada uno de estos defectos                                                                                                                            | `057` |
| 40  | `vite.config.ts` nombraba en `manualChunks` dos dependencias borradas. Ningún test podía cazarlo                                                                                                                                                                                                                         | `060` |

---

## 3. 🔴 Defectos del backend (no son nuestros)

Verificados leyendo `origin/main @ c337950`. **Aquí no se arreglan**; están anotados para quien
lleve el backend.

1. **Se puede borrar un insumo referenciado por APUs.** _Resuelto (verificado 2026-12-18): el backend cuenta los usos reales, responde 409 `insumo-en-uso` y `GET …/usos` devuelve los APU._

   ```java
   // InsumoCrudService:83-85
   private long conteoUsosApu(Long insumoId) {
       return 0L;
   }
   ```

   La guarda de las líneas 74-78 —«No se puede eliminar el insumo: está referenciado en N partes de
   APU»— nunca dispara. Y `GET /{insumoId}/usos` devuelve `List.of()`.

2. **Las bases personales no son utilizables.** _Resuelto (plan 044): CRUD `/bases-personales/{id}/insumos` con su importación; prueba `BasesPersonalesInsumosIT`._ `BasesPersonalesResource` tiene `GET`, `POST` y
   `DELETE`, pero **ningún endpoint mete insumos dentro**; `CopiaBaseService` rechaza cualquier
   `fuenteTipo` que no sea `CENTRAL` o `PROYECTO`; e `InsumoCatalogoService` nunca emite
   `PERSONAL`, así que no salen en ninguna búsqueda. Un contenedor con nombre, vacío e invisible.
   ¿Se completan o se retiran?

3. **`ErrorPayload` no lleva `errores[]` por campo.** Los dos mappers colapsan el conjunto de
   violaciones con `findFirst()`, así que marcar el campo concreto en un formulario es imposible
   con este contrato. ¿Se añade, o la validación por campo se hace solo en el cliente con Zod?

4. **No hay lectura de los insumos de una base central.** _Resuelto: `GET /bases-centrales/{id}/insumos`._ Los cuatro endpoints de
   `/admin/bases-centrales/{id}/insumos` son de escritura; el único `@GET` del recurso lista bases.
   Sin lectura no hay tabla, y sin tabla no hay editar ni borrar por fila (S-39 quedó a medias a
   propósito).

5. **Dos javadoc mienten.** _Resuelto a medias (verificado 2026-12-19): `DocumentoResource` ya no
   habla de «ProblemDetails»; `ProblemaException` (línea 11) sigue diciendo «problem+json»._
   `ProblemaException:10` dice «lo convierte en la respuesta problem+json»
   y `DocumentoResource:32` habla de «ProblemDetails». Los dos construyen `ErrorPayload`. **Lee el
   `entity(...)`, no el comentario.**

---

## 4. Trampas del entorno

Cosas que no dan error y te hacen perder una tarde.

- **`npx tsc --noEmit` no comprueba nada en este repo.** `tsconfig.json` es `"files": []` con
  project references, así que siempre sale 0. El real es **`pnpm run typecheck`** (`tsc -b
--noEmit`). Un commit se dio por limpio con el comando falso llevando 8 errores dentro.
- **pnpm, no npm.** Los scripts de `verify` encadenan `pnpm run`.
- **CI:** `.github/workflows/ci.yml` está versionado desde que se dejó de ignorar `.github/`
  (verificado 2026-12-18). Aun así, toda guarda debe ir dentro de `pnpm run verify`, que es lo que
  corre en local y en CI.
- **Playwright reutiliza el dev server.** `playwright.config.ts` usa `reuseExistingServer`; si
  tocas un componente y las capturas siguen viendo lo viejo, reinicia `vite`.
- **jsdom no aplica `pointer-events`.** Un `DropdownMenuItem disabled` de Radix **sí** dispara
  `onClick` en un test, y **no** en un navegador — shadcn le pone `data-disabled:pointer-events-none`.
  No confundas ese artefacto con un bug de producción.
- **jsdom no puede leer un `FormData` multipart.** El `File` global es de jsdom y el `Request` de
  undici, que descarta los bytes de un `File` ajeno. Para probar una subida, asserta el
  `Content-Type: multipart/form-data; boundary=…` y el marco de las partes, no
  `request.formData()`.

---

## 5. Cómo no volver aquí

1. **Un handler permisivo es un test que no prueba nada.** Si el mock acepta cualquier cuerpo, el
   seam es estructuralmente ciego a un campo de más o mal nombrado.
2. **Todo plan que toque un hook deja un test de hook** — sobre la petición saliente. Un test que
   monta la página y comprueba que «cargó» sigue verde contra todos los defectos de §2.
3. **Lee el record de Java antes de tipar un DTO.** Ocho de los planes de esta ruta tenían premisas
   falsas sobre el backend, y todas cayeron con cinco minutos de `git show origin/main:<path>`. El
   backend es la fuente de verdad del contrato; los docs se corrigen cuando discrepan.
4. **Mira las capturas.** Que el test pase no es prueba de que la pantalla se vea. Ese fue el
   defecto #36 y estuvo commiteado en el repo, en un PNG, a la vista de todos, durante semanas.

---

## 6. Ronda 077–081: la validación entró y las fixtures se quedaron atrás (2026-09-10)

Levantado al cerrar la rama administrativa. **Frontend:** `plans/077-081`. **Backend:**
`origin/main @ 2803575`, comprobado endpoint por endpoint con `curl`.

El plan 076 metió validación runtime en el seam (`getValidado` + Zod `.strict()`) — la contramedida
correcta al **Patrón A**. Pero las fixtures y los `server.use(...)` de los tests **no se
actualizaron con ella**, así que quedaron describiendo formas que el backend real no manda. Efecto:
**20 tests rojos, `typecheck` roto y `vite build` bloqueado** durante toda la rama del workspace.

La moraleja no es «se olvidaron unas fixtures». Es que **una fixture es una afirmación sobre el
backend**, y una que miente es tan dañina como un handler permisivo: no protege, y además hace
fallar tests que sí estaban bien.

### 6.1 Corregidos en esta ronda

| #   | Qué estaba roto                                                                     | Causa                                                                                                                                                                                                                                                                                | Patrón |
| --- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| 41  | `ParametrosSistemaResponse` declaraba **12 campos y el backend manda 22**           | La interfaz omitía `id`, `updatedAt`, los seis booleanos de display, `mensajeFooter` y `modoCodigoRubro` «porque la UI no los usa». Quedó mintiendo respecto a `parametrosSistemaSchema`, que sí los exige: la fixture cumplía el **tipo** y fallaba el **esquema**                  | A      |
| 42  | `/perfil` fallaba siempre                                                           | Los handlers devolvían el usuario de la **sesión**. El DTO real de perfil trae `fechaCreacion` y **no** `emailVerificado`; `perfilSchema` es `.strict()`                                                                                                                             | A      |
| 43  | `POST /auth/registro` devolvía `null` en el mock                                    | El backend real devuelve **201 con el usuario creado**. El registro entero se caía en cuanto se validó la respuesta                                                                                                                                                                  | A      |
| 44  | `parametrosFixture` sin `proyectoId`                                                | El backend lo manda y el esquema lo exige. Tumbaba 7 tests en cuatro archivos                                                                                                                                                                                                        | A      |
| 45  | **Tres tests de `apu-editor` probaban el camino de error creyendo probar el feliz** | Sus `server.use(...)` mandaban `fechaCreacion` en vez de `createdAt`, números como **string**, y objetos sin campos obligatorios. La respuesta se rechazaba, el hook no devolvía datos y el componente caía al fallback — mientras el test decía «AUTOGENERADO deshabilita el campo» | A + D  |
| 46  | `useExportar` mandaba `formato=docx` **contra su propio comentario**                | El comentario del hook decía «es opcional… así que no se manda» y el código lo mandaba. Dos tests del mismo archivo lo afirmaban. `DocumentoResource` sólo valida `formato` **si llega**                                                                                             | —      |
| 47  | Un fallo de red pintaba **inglés de axios** en una UI es-EC                         | Cuando el cuerpo de error no es `{codigo, mensaje}`, `client.ts` sintetiza un `Problem` con `codigo: "sin-respuesta"` y el `mensaje` de axios. Los dos `catch` de `useExportar` lo enseñaban tal cual: «Request failed with status code 500». Ahora comparten `esErrorDeContrato()`  | —      |
| 48  | Un test de contrato pasaba **de milagro**                                           | `mutateAsync({ ...parametrosSistemaFixture })` funcionaba sólo porque a la fixture le faltaban justo los diez campos que el backend sí devuelve. Con la fixture honesta, el spread colaba `id` y `updatedAt` en el PUT                                                               | A      |

**Un test obsoleto, reescrito en vez de borrado.** «El seam rechaza un parámetro que el backend no
conoce» (plan 057) probaba un defecto **ya corregido**: `useActualizarParametros` tipaba el cuerpo
como `Record<string, unknown>` y hoy tipa el DTO y reenvía sólo los cuatro campos del contrato. El
campo de más ya no compila. Se reescribió para afirmar **que el PUT no lo lleva**, que es la misma
garantía por la vía buena. Cuando un test deja de compilar porque alguien **endureció** un tipo, el
tipo ganó: actualiza el test, no lo revientes.

### 6.2 Pendiente, anotado y no arreglado

- **Código muerto que se conserva a propósito.** Con `MODULOS_SIN_BACKEND` vacío (plan 081),
  `ModuloSinBackend` es `never` y `MOTIVO_SIN_BACKEND`, `ModuloNoDisponible` e `InsigniaPronto` ya
  no tienen ni un consumidor. Se dejan porque el patrón de degradación sigue documentado en
  `AGENTS.md` y volverá a hacer falta. **Si en la próxima ronda siguen sin usarse, bórralos**: un
  componente sin llamantes es la clase de promesa que el siguiente agente cree cumplida.
- **Los planes 083–089 se escribieron el mismo día, con el mismo formato y las mismas cuatro
  premisas falsas que 077–081.** Los planes ya no están en el repositorio (historial de git), pero
  la lección se conserva: **comprueba las premisas de un plan contra el código y el backend antes
  de despachar cualquier tarea**, no después.
- ~~**No hay ningún `SUPER_ADMIN` sembrado** (`V004__seed_escenarios.sql` crea dos `USUARIO`), así que
  ninguna ruta `/admin/**` se puede ejercitar contra el backend real sin promover un usuario a mano
  en la BD de desarrollo. Se hizo y se revirtió. Sembrar uno es del backend, no de aquí.~~
  **Resuelto (verificado 2026-12-19):** V004 siembra `admin@uce.edu.ec` con rol `SUPER_ADMIN`.
- **`verify` no comprueba tipos en `e2e/`**, y sigue sin comprobarlos: el punto ciego que ya
  documenta §4 no se tocó en esta ronda.

### 6.3 La regla que faltaba

**Una fixture es una afirmación sobre el backend, y se verifica como tal.** Cuando toques un
esquema del seam, `grep` sus fixtures y sus `server.use(...)` en el mismo commit. La forma se saca
de una respuesta HTTP real —`curl`— o del record de Java, nunca de lo que la pantalla necesita para
pintar.

Y su corolario, que costó tres tests de esta ronda: **un `server.use(...)` escrito a mano es una
fixture sin revisar.** Parte de la fixture canónica y cambia sólo lo que el caso prueba
(`{ ...parametrosFixture, modoCodigoRubro: "AUTOGENERADO" }`). Escrito desde cero, se le olvida un
campo obligatorio, la validación lo rechaza y el test acaba probando el camino de error mientras su
nombre promete el feliz.

---

## 7. Los interruptores no mostraban si estaban activados (2026-12-22)

**Síntoma.** En los parámetros del proyecto, un interruptor activo y uno inactivo se veían igual: solo
el círculo, sin fondo y sin moverse.

**Causa.** Los componentes de `src/components/ui/` usan clases como `data-checked:bg-primary`. Radix
emite `data-state="checked"`, y Tailwind por sí solo traduce `data-checked:` a `[data-checked]`, un
atributo que no existe. La traducción la da `shadcn/tailwind.css`, que `src/index.css` nunca importó:
falta desde el andamiaje (`31a3a95`, 2026-07-23), aunque el paquete ya era dependencia. `523562e`
cambió los colores del interruptor, pero en clases que no se aplicaban.

**Arreglo.** Importar `shadcn/tailwind.css` en `src/index.css`. Se retiró de `tabs.tsx` un parche del
mismo fallo (emitía `data-horizontal` a mano).

**Qué más cambia:**

| Componente                                        | Antes                         | Ahora                                            |
| ------------------------------------------------- | ----------------------------- | ------------------------------------------------ |
| Interruptor y casilla                             | sin fondo según el estado     | fondo y posición correctos                       |
| Separador                                         | medía 0 px: no se veía        | línea de 1 px                                    |
| Diálogos, menús, paneles y globos de ayuda        | aparecían de golpe            | entran y salen con una animación de 100 a 200 ms |
| Submenú abierto                                   | sin resaltar al salir el foco | sigue resaltado                                  |
| Pestañas, elementos deshabilitados y menú lateral | ya funcionaban                | igual                                            |

**Por qué no lo vio ninguna prueba.** jsdom no carga el CSS, y las pruebas miraban `aria-checked`, que
estaba bien. `src/test/lib/variantesCss.test.ts` compila ahora `src/index.css` y comprueba que cada
variante reconoce el atributo de Radix.

---

## 8. Lo que jsdom no ve: el foco y el tamaño (2026-12-30)

| Qué estaba roto                                                                                     | Causa                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| En el diálogo «Editar APU», Tab dejaba el foco en el diálogo y no en el control siguiente           | La celda quitaba su campo al perder el foco. En ese instante el foco no es de nadie, y el diálogo de Radix se lo queda si ve desaparecer un elemento                                                       |
| En Presupuesto, con muchos capítulos abiertos no se llegaba a los últimos y el desglose desaparecía | Las páginas son hijas de un `main` en columna flexible. Un hijo con `overflow-hidden` o `overflow-auto` puede encoger hasta 0, así que en vez de alargarse la página se recortaba. Se evita con `shrink-0` |

Las pruebas de `e2e/apu-teclado.spec.ts` y `e2e/presupuesto-telefono.spec.ts` lo comprueban en un navegador real.
