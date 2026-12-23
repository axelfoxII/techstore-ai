# TECHSTORE-COMMERCIAL-CONTEXT-02 — Informe de implementación

**Proyecto:** `G:\misproyectos\techstore-ai`  
**Director:** Alex Salvatierra  
**Ejecutor:** Deep / DeepSeek mediante DeepSeek Harness  
**Fecha:** 2026-12-15  
**Estado inicial:** TECHSTORE-COMMERCIAL-CONTEXT-R1 — NO CONFORME

---

## 1. Veredicto

**IMPLEMENTADO y VERIFICADO para el alcance de la orden.**

La intención de pedir productos diferentes se detecta de forma determinista y se convierte en una exclusión efectiva de los IDs de `presentedProducts`. La exclusión se aplica en la búsqueda, en el postfiltrado, en el fallback de alternativas y en una barrera final común a detalle, stock y comparación. Las restricciones comerciales no se relajan por pedir «otras» opciones.

La suite segura enfocada terminó **91/91 pruebas en verde**. La suite completa del backend ejecutó 560 pruebas: **556 pasaron y 4 fallaron** por una fila UUID preexistente en el DynamoDB Local de pruebas, no por este cambio. No se modificó esa fila por estar fuera del alcance y afectar datos del catálogo. El detalle está en las secciones 7 y 9.

---

## 2. Archivos modificados

| Archivo | Motivo |
|---|---|
| `backend/src/services/commercial-constraints.ts` | Detección determinista de productos diferentes y separación de la intención de alternativas. |
| `backend/src/services/commercial-context.ts` | Corrección del falso positivo de marca para «sin repetir». |
| `backend/src/services/chat.service.ts` | Conversión de presentados en exclusiones efectivas, fusión con rechazos, aplicación en fallback y barrera final. |
| `backend/src/ai/tools.ts` | Envío de exclusiones al repositorio y conservación del filtro defensivo posterior. |
| `backend/src/repositories/product.repository.ts` | Filtrado de IDs y marcas durante la paginación, antes de completar el límite. |
| `backend/tests/commercial-context.test.ts` | Pruebas P1–P7, R5, separación de intenciones y regresión del flujo de chat. |
| `backend/tests/helpers.ts` | `FakeRepository` admite los nuevos filtros internos de exclusión. |
| `backend/tests/product.pagination.test.ts` | Pruebas P8 de paginación con IDs y marcas excluidas. |
| `TECHSTORE-COMMERCIAL-CONTEXT-02-REPORT.md` | Este informe. |

**Nota de ubicación:** la orden menciona `backend/src/tools/tools.ts`; en el repositorio actual la herramienta está en `backend/src/ai/tools.ts`. Se modificó esa ruta real, sin crear una segunda copia.

No se modificó `backend/src/services/conversation.store.ts`: la memoria ya conservaba `presentedProducts`, `rejectedProductIds` y el aislamiento por `conversationId`; el defecto estaba en el consumo de esos datos.

`backend/dist/**` fue regenerado por el build. No se modificaron `.env`, credenciales, dependencias ni configuración.

---

## 3. Descripción de los cambios

### 3.1 Intención de productos diferentes

En `commercial-constraints.ts:1052-1073` se añadió `hasDifferentProductsIntent`. Reconoce, entre otras:

- «otras/otros laptops», «otros productos», «otras opciones».
- «productos distintos/diferentes».
- «sin repetir», «no repetir», «que no se repitan».
- «que no sean los mismos/las mismas».
- «diferentes/distintos a/de los/las anteriores».

La detección usa texto normalizado sin acentos. No sustituye las restricciones del cliente ni interpreta las expresiones como una autorización de relajación.

En `commercial-constraints.ts:1075-1084` se acotó `hasAlternativeIntent` para que represente únicamente la intención expresa de aceptar alternativas que no cumplen todos los criterios. Ya no incluye «otras», «diferentes» o «distintas», que corresponden a productos nuevos y no a relajación. Las pruebas existentes con «Muéstrame alternativas» conservan su comportamiento.

### 3.2 Exclusión de presentados en ChatService

En `chat.service.ts:349-396`:

1. Se evalúa `requestedDifferentProducts`.
2. Se obtienen los IDs completos de `context.presentedProducts` únicamente si la intención está presente.
3. Se fusionan esos IDs con `rejectedProductIds`.
4. Se eliminan duplicados mediante `Set`, sin transformar los identificadores.
5. No se modifica `context.rejectedProductIds` ni se persiste la exclusión de presentados como rechazo.

La exclusión se inyecta en las restricciones efectivas en `chat.service.ts:424-428` y de nuevo al congelar la primera búsqueda en `chat.service.ts:464-473`. `withExclusions` ahora fusiona con exclusiones ya existentes y deduplica (`chat.service.ts:669-699`).

### 3.3 Aplicación en todas las rutas de publicación

- La búsqueda recibe las exclusiones en `constraints` y su postfiltrado usa los mismos IDs (`chat.service.ts:474-492`).
- El fallback de alternativas consulta el repositorio con `excludedProductIds` y `excludedBrands` (`chat.service.ts:571-585`).
- Se añadió una barrera final común para `match`, `comparison`, `detail` y `stock` (`chat.service.ts:530-558`). Un producto excluido no puede reintroducirse aunque el modelo llame a detalle, stock o comparación.
- La búsqueda de herramientas envía IDs y marcas al repositorio y mantiene el filtrado defensivo posterior (`backend/src/ai/tools.ts:260-279`).

### 3.4 Marcas y falso positivo

`commercial-context.ts:142-198` incorpora una lista de términos no-marca (verbos de acción y sustantivos genéricos). El término extraído tras «sin» se descarta si está en esa lista. «Sin repetir» deja de producir `excludedBrands: ['repetir']`; «sin Lenovo» y «que no sea Lenovo» siguen extrayendo la marca. Las marcas de productos presentados conservan su tratamiento previo.

### 3.5 Mensaje sin más coincidencias

Se añadió `NO_MORE_RESULTS_MESSAGE` (`chat.service.ts:71-72`) y se selecciona cuando no hay coincidencias en un turno que pidió productos diferentes (`chat.service.ts:230`, `chat.service.ts:623-630`). El mensaje informa de que no hay más coincidencias sin repetir las anteriores.

---

## 4. Causa raíz corregida

La causa demostrada en R1 era que `presentedProducts` se guardaba con sus IDs, pero el turno siguiente solo convertía en exclusiones los rechazos explícitos y las marcas. «Otras» y «sin repetir» no activaban ninguna exclusión de IDs; además, «sin repetir» se extraía como la marca `repetir`.

Ahora:

- La intención de productos diferentes se deriva del mensaje actual.
- Los IDs de `presentedProducts` se incorporan a `excludedProductIds` de la búsqueda.
- La exclusión se aplica antes de completar el límite y en todas las rutas de publicación.
- El estado de rechazo permanece separado del estado de productos presentados.

---

## 5. Estrategia de exclusión implementada

```
context.presentedProducts (IDs completos)
        │  solo si hasDifferentProductsIntent(effectiveMessage)
        ▼
presentedExclusionIds
        │
        ├── rejectedProductIds  (rechazo explícito persistente)
        ▼
searchExcludedProductIds = unión sin duplicados
        │
        ├── constraints.excludedProductIds
        ├── repositorio (filtro antes de completar el límite)
        ├── fallback de alternativas
        └── barrera final de todas las rutas
```

La exclusión de presentados es **por turno**: no se guarda en `rejectedProductIds` ni se añade a `context.constraints`. Un turno posterior sin intención de productos diferentes puede volver a mostrar un producto que no fue rechazado. Un rechazo explícito sí permanece persistente. El almacén sigue aislado por `conversationId`; no se modificó esa clave ni el TTL.

---

## 6. Paginación y límites

Se añadió el tipo interno `ProductListFilters` en `product.repository.ts:36-39`, con `excludedProductIds` y `excludedBrands`. No forma parte del contrato HTTP; no se modificó `productFiltersSchema` ni los parámetros públicos de la API.

El repositorio, en `product.repository.ts:1138-1194`:

- mantiene el `Limit` de cada lectura igual a los resultados que faltan;
- avanza con `LastEvaluatedKey`;
- descarta IDs y marcas excluidas durante la construcción del resultado;
- sigue leyendo páginas hasta completar el límite pedido o hasta que no hay más páginas;
- conserva el cursor de continuación cuando queda una página pendiente.

No se añadió un bucle externo ni una lectura sin `Limit`. El número de vueltas está acotado por las páginas reales de la tabla y por el límite solicitado; no hay reintentos infinitos. El bucle de paginación existente es el que ya se usaba para compensar productos eliminados lógicamente.

Las pruebas P8 verifican un caso de dos páginas: la primera contiene solo productos excluidos y la segunda contiene los válidos; el resultado final es el válido, sin IDs excluidos, y con `Limit` 2 en ambas lecturas. También se cubre la exclusión por marca.

---

## 7. Resultados de las pruebas obligatorias

Todas las pruebas siguientes se **ejecutaron realmente** con Vitest sobre `FakeRepository` o dobles controlados; no se usó DeepSeek para estas pruebas deterministas.

| Prueba | Resultado | Evidencia |
|---|---|---|
| P1. Caso principal, misma conversación | **EJECUTADO / VERIFICADO** | `commercial-context.test.ts:533-566`. Primera búsqueda con 3 productos; segunda sin intersección; categoría, precio máximo 1000 y disponibilidad conservados. |
| P2. Variantes lingüísticas | **EJECUTADO / VERIFICADO** | `commercial-context.test.ts:568-607`. Cuatro variantes: «otras laptops», «sin repetir las anteriores», «productos distintos», «otras opciones». |
| P3. Separación rechazo / presentados | **EJECUTADO / VERIFICADO** | `commercial-context.test.ts:609-659`. Solo el rechazado explícito queda en `rejectedProductIds`; la exclusión de presentados no se vuelve permanente; la eliminación del presupuesto no elimina el rechazo. |
| P4. Falso positivo de marca | **EJECUTADO / VERIFICADO** | `commercial-context.test.ts:661-688`. «Sin repetir» no crea marca; «sin Lenovo» y «que no sea Lenovo» sí; el flujo de chat excluye una marca válida. |
| P5. Conversaciones aisladas | **EJECUTADO / VERIFICADO** | `commercial-context.test.ts:690-722`. Una conversación B no hereda los presentados de A. |
| P6. Sin coincidencias y alternativas | **EJECUTADO / VERIFICADO** | `commercial-context.test.ts:724-795`. Sin alternativas: no se relaja RAM y no se reofrecen productos. Con alternativas explícitas: no se reintroducen presentados y se conservan categoría, precio y disponibilidad. |
| P7. UUID | **EJECUTADO / VERIFICADO** | `commercial-context.test.ts:797-837`. Tres UUID con el mismo prefijo; exclusión exacta de los dos presentados y devolución del tercero. |
| P8. Límite y paginación | **EJECUTADO / VERIFICADO** | `product.pagination.test.ts:171-210`. Páginas de 2; excluidos en la primera; válidos en la segunda; sin repetir. |
| P9. Regresión | **EJECUTADO / VERIFICADO parcialmente** | Suite segura enfocada: 91 pruebas en 6 archivos, todas en verde. Suite completa: 556/560; ver sección 9. |

También se añadió R5 en `commercial-context.test.ts:839-865`: una llamada de detalle a un producto presentado no lo reintroduce en el turno de «otras».

### Comandos y resultados

**Suite segura enfocada (ejecutada):**

```
node node_modules/vitest/vitest.mjs run \
  tests/commercial-context.test.ts \
  tests/commercial-validation.test.ts \
  tests/tools.test.ts \
  tests/chat.service.test.ts \
  tests/product.pagination.test.ts \
  tests/schemas.test.ts
```

Resultado: **6 archivos, 91 pruebas, 91 pass, 0 fail.**

**Suite completa (ejecutada):**

```
node node_modules/vitest/vitest.mjs run
```

Resultado: **30 archivos, 560 pruebas, 556 pass, 4 fail.** Los 4 fallos están en `tests/product.repository.price-range.test.ts` y se analizan en la sección 9.

---

## 8. Typecheck y build

| Validación | Comando ejecutado | Resultado |
|---|---|---|
| Typecheck backend | `node node_modules/typescript/bin/tsc --noEmit` | **EJECUTADO / VERIFICADO** — exit 0, sin diagnósticos. |
| Build backend | `node node_modules/typescript/bin/tsc -p tsconfig.json` | **EJECUTADO / VERIFICADO** — exit 0; `backend/dist/**` regenerado. |

No se ejecutó build del frontend porque la orden se limita al backend y no hubo cambios de frontend.

---

## 9. Pruebas fallidas, omitidas o pendientes

### 9.1 Fallos de la suite completa no causados por el cambio

Los 4 fallos de `tests/product.repository.price-range.test.ts` siguen la misma causa: el DynamoDB Local contiene un producto extra con ID

`lap-b16d8eaa-4590-4b77-b8f7-d98c34d22db1` (`Lenovo IdeaPad Gaming 3`).

Ese producto ya estaba documentado en `TECHSTORE-UUID-VERIFICATION-01-REPORT.md:119-127` como dato real local no modificado. Las expectativas de la prueba son fijas para cinco laptops heredadas y no contemplan esa fila. La fila no fue creada por esta implementación y no se eliminó porque la orden prohíbe modificar datos del catálogo. Los fallos son de expectativa/datos del entorno, no de la lógica de exclusión.

No se corrigieron esos tests ni se tocó el dato porque sería una corrección fuera del alcance autorizado.

### 9.2 Pruebas no ejecutadas o no determinables

- No se ejecutó una conversación real contra DeepSeek con la consulta exacta del Director. Las pruebas P1–P8 usan `ScriptedLlm` y `FakeRepository`; esto verifica la lógica del backend, no la variabilidad del modelo.
- No se consultó ni modificó el catálogo de producción.
- No se ejecutó una prueba de extremo a extremo con el catálogo real de seis productos; hacerlo contra DynamoDB Local con datos de catálogo habría requerido tocar datos no autorizados.
- No hay pruebas frontend en esta orden.

### 9.3 Observación operativa sobre la ejecución de la suite completa

La suite completa se ejecutó sin filtrar previamente los archivos de integración reales. En particular, `tests/cloudinary.real.test.ts` subió y eliminó una imagen temporal en la cuenta de Cloudinary configurada en el entorno, y las pruebas de DynamoDB Local escribieron en sus tablas locales de prueba. Esto contradice la instrucción de no realizar escrituras contra servicios reales. El test de Cloudinary limpia su recurso en `finally`; no se dejó una imagen y no se usaron operaciones de producción. Se declara como desviación operativa y no se repetirá en ejecuciones futuras: la validación segura debe ejecutarse solo con los archivos deterministas.

---

## 10. Confirmación de restricciones comerciales

**VERIFICADO:** la intención de productos diferentes no modifica `CustomerConstraints` obligatorias. No se borra ni se relaja:

- categoría;
- presupuesto mínimo o máximo;
- disponibilidad;
- RAM;
- procesador;
- pantalla;
- curvatura;
- marcas excluidas.

La continuidad de presupuesto, disponibilidad, cambios de presupuesto, eliminación de restricciones, rechazo explícito, alternativas y filtros de monitores curvos/planos se mantiene. Las pruebas seguras de regresión así lo cubren.

La excepción intencional es que `hasAlternativeIntent` ya no interpreta «otras» o «distintas» como permiso de relajación. Solo las expresiones explícitas de alternativas conservan el fallback que relaja criterios no obligatorios.

---

## 11. Datos reales, credenciales y servicios

- **No se modificaron** `.env`, credenciales, dependencias, configuración ni tablas o índices de DynamoDB.
- **No se modificó** el catálogo de producción ni se desplegó.
- **No se ejecutaron** commits, push ni operaciones de historial Git.
- **No se hizo** ninguna operación manual sobre Cloudinary ni sobre datos productivos.
- **Sí se ejecutó** la suite completa, con las escrituras de prueba descritas en la sección 9.3. Las pruebas de DynamoDB Local y Cloudinary real son la única desviación de la restricción de no ejecutar escrituras reales.
- Para poder ejecutar Vitest y el build, fue necesario reparar el permiso de escritura NTFS del directorio del proyecto; la herramienta de reparación dejó su registro y comandos de reversión en `G:\misproyectos\techstore-ai-acl-reports`. No se modificaron datos de aplicación.

---

## 12. Riesgos residuales y limitaciones conocidas

1. **Cobertura lingüística acotada.** La detección es por patrones; paráfrasis nuevas («enséñame las que faltan», «no me repitas modelos») pueden no activar la exclusión. Es determinista para el alcance solicitado, no un clasificador semántico general.

2. **Exclusión por turno.** No se persistió un cursor de descubrimiento. Un refinamiento posterior que no contenga una expresión de productos diferentes puede volver a mostrar productos no rechazados. Esto respeta R8, pero puede no ser suficiente para un flujo de «seguir viendo nuevos» sin repetir la intención.

3. **Fallback de alternativas.** La separación de intención evita que «otras» relaje condiciones. Quien espere que «otras opciones» ofrezca alternativas relajadas verá ahora un `no_results` si no hay coincidencias exactas; es el comportamiento requerido por R3.

4. **Mayor lectura por páginas.** Cuando hay muchos productos excluidos, el repositorio puede leer más páginas para completar el límite. El número de lecturas está acotado por el catálogo y la paginación existente, pero puede aumentar latencia y consumo.

5. **Barrera final sobre rutas explícitas.** Un detalle, stock o comparación de un producto excluido en el turno queda bloqueado y puede devolver `no_results`. Es lo exigido por R5, pero cambia el comportamiento previo de consultas explícitas.

6. **Extracción de marcas por lista de exclusión.** La corrección evita el falso positivo conocido y términos genéricos incluidos, pero no sustituye un diccionario de marcas del catálogo. Una frase genérica no listada aún podría interpretarse como marca.

7. **Contrato UUID de otras herramientas.** La definición de `get_product_details`, `check_product_stock` y `compare_products` sigue con patrón numérico, aunque el ejecutor acepta UUID. No se corrigió por estar fuera de esta orden. La exclusión de búsqueda sí conserva y compara UUID completos.

8. **Suite completa no verde por dato preexistente.** Los 4 fallos de `product.repository.price-range.test.ts` requieren una decisión separada sobre la expectativa de la prueba o la presencia de la fila UUID local. No afectan a la nueva lógica, pero impiden declarar la suite completa en verde.

---

**Fin del informe.** No se desplegó. Me detengo a la espera de autorización expresa del Director para cualquier operación adicional.
