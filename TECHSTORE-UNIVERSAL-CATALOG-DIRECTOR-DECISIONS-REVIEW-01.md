# TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01

**Proyecto:** `G:\misproyectos\techstore-ai`  
**Director:** Alex Salvatierra  
**Ejecutor:** Deep / DeepSeek Harness  
**Fecha de revisión:** 2026-12-20  
**Actualización de registro:** 2026-12-21  
**Formalización PD-01/PD-02:** 2026-12-21, conforme a la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`.  
**Tipo:** Revisión consolidada para resolución única del Director.  
**Base documental:** E1–E6 de `TECHSTORE-UNIVERSAL-CATALOG-04-R3-*`, documento base `TECHSTORE-UNIVERSAL-CATALOG-03-ARCHITECTURE-FINAL.md` (03), `TECHSTORE-UNIVERSAL-CATALOG-DECISION-PACKAGE-01.md`, `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`, `infra/scripts/README.md`, `scripts/backup/README.md`, `scripts/backup/backup.config.psd1` y observación de solo lectura del repositorio.  
**Naturaleza:** documental. Registra las aprobaciones P1, P2, P3, P4, P8, P9 y P10 y la ratificación de PD-01/PD-02; no aprueba R8; no autoriza ni ejecuta M0–M7.  
**Estado:** **REVISIÓN CONSOLIDADA COMPLETADA — P1, P2, P3, P4, P8, P9 Y P10 APROBADAS; PD-01 Y PD-02 RATIFICADAS; R8 PENDIENTE; M0–M7 NO AUTORIZADAS.**

---

## 0. Resumen de la revisión

1. **Decisiones aprobadas por el Director:** P1 — Alternativa A (`product.category` es `TechnicalType | null`; las categorías libres no fabrican `specs`); P9 — la verdad del tipo técnico reside en el producto (coherente con A); P10 — `idPrefix` por defecto `gen`, editable antes del primer producto e inmutable después, con prefijos semilla `lap/mon/per/com` y prohibición de reescribir IDs existentes; **P2** — publicación inmediata con versionado; **P3** — requeridos solo al editar atributos o recategorizar; **P4** — categorías inactivas ocultas en catálogo y alta, visibles en administración y fichas existentes; **P8** — scripts idempotentes y backup verificado, con PITR real verificado antes de M6.
2. **Decisiones ratificadas:** PD-01 (claves físicas y esquema de tablas) y PD-02 (`SpecValue`, propietario inicial y reglas de ausencia/`false`/`null`/multiselect vacío) fueron **RATIFICADAS** por el Director el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` (véase §7.2). No quedan decisiones pendientes del paquete mínimo previo a M0/M1.
3. **Coherencia de P1/P9/P10:** es consistente con el modelo de categorías, atributos dinámicos, asociación bilateral, proyección `categoryId`, `specs` histórico, GSI disperso y migración aditiva, **con dependencias técnicas y documentales que deben quedar resueltas antes de M1/M4a/M5** (véase §4 y §5). No se modifica ningún documento ni código para cerrarlas.
4. **R8:** sigue pendiente de verificación independiente y aprobación del Director; no consta revisor independiente asignado. La arquitectura E1–E6 permanece en estado **PROPUESTA — CORRECCIÓN DOCUMENTAL COMPLETADA, PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN DEL DIRECTOR**, con 56 AC únicas y distribución documental 45 CONFORME / 11 CONFORME CON OBSERVACIÓN / 0 NO CONFORME. Ningún AC se declara cumplido en producción.
5. **M0–M7:** no autorizadas ni ejecutadas. Las recomendaciones técnicas de este documento son **PROPUESTAS del ejecutor**, no decisiones del Director.

---

## 1. Alcance, evidencia y reglas de lectura

- Esta revisión **registra** las aprobaciones P1/P9/P10 ya comunicadas por el Director, **analiza** las decisiones que estaban pendientes para que pudieran resolverse en una sola revisión y, en las actualizaciones del 2026-12-21, **registra** las aprobaciones P2/P3/P4/P8 y la ratificación de PD-01/PD-02. El análisis de §3 se conserva como antecedente; el estado vigente de cada resolución está en §7. No reinterpreta E1–E6 ni el documento base 03.
- Las fuentes normativas son:
  - **E1:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ARCHITECTURE-FINAL.md`.
  - **E2:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-CORRECTION-REGISTER.md`.
  - **E3:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-DECISIONS-PENDING.md`.
  - **E4:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ACCEPTANCE-MATRIX.md`.
  - **E5:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-REPORT.md`.
  - **E6:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-CORRECTION-REGISTER.md`.
- Las fuentes complementarias son el documento base 03 (alternativas y consecuencias que E1 condensa), `TECHSTORE-UNIVERSAL-CATALOG-DECISION-PACKAGE-01.md`, `infra/scripts/README.md`, la documentación y configuración de respaldos y la observación de solo lectura de módulos del repositorio. La observación de código acredita el estado actual del repositorio, no el entorno real de producción.
- **Regla de estado:** P1, P2, P3, P4, P8, P9 y P10 están aprobadas por el Director; PD-01 y PD-02 están ratificadas por el Director el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`. R8 no está aprobado; M0–M7 no están autorizadas.
- **Regla de alcance:** no se ha modificado E1–E6, código, pruebas, datos, tablas, índices, infraestructura, configuración, credenciales ni scripts; no se ha ejecutado ningún script, migración, prueba, operación Git ni despliegue.

---

## 2. Decisiones aprobadas por el Director

### 2.1 P1 — Alternativa A (relación categoría administrativa / tipo técnico)

**Decisión aprobada:** Alternativa A.

**Contenido vinculante:**

- `product.category` es `TechnicalType | null` y representa el tipo técnico histórico del producto.
- `CatalogCategoryRecord.technicalType` es `TechnicalType | null`.
- Una categoría con `technicalType: null` es una categoría administrativa libre. Un producto creado en ella nace con `category: null` y `specs: {}`; no se fabrican `specs` semánticamente falsos.
- El tipo técnico **no se recalcula** desde la categoría después de la creación. Recategorizar no cambia `category`, ni el ID, ni `specs`.
- La asociación bilateral sigue siendo la autoridad de la categoría administrativa; `product.categoryId` es su proyección.
- El GSI `category-price-index` no se modifica: al ser disperso, los productos con `category: null` quedan fuera de él y se consultan por la asociación de categoría, no mediante un GSI nuevo.

**Consecuencias ya documentadas:** un producto con `category: null` no puede ser leído por un backend anterior a M1; se exige frontera V1 y lector tolerante. Las categorías libres no dependen de un quinto tipo técnico ni de declarar «Tablets» como `laptop`.

**Referencias:** E1 §3, §4.3, §14, §16; E3 §B; 03 §3.1, §3.2, §14.

### 2.2 P9 — Verdad del tipo técnico en el producto (coherente con A)

**Decisión aprobada:** P9 — la verdad del tipo técnico reside en el **producto**, coherente con la Alternativa A de P1.

**Contenido vinculante:**

- `product.category` es el dato autoritativo del tipo técnico del producto.
- El `technicalType` de la categoría administrativa actúa como vínculo de adopción en la creación: si no es nulo, el producto adopta ese valor; si es nulo, el producto nace con `category: null`.
- La categoría no se usa como fuente de verdad para recalcular el tipo de un producto existente; tampoco una constante de código lo redefine.

**Referencias:** E1 §3, §4.1, §4.3, §14; E3 §B; 03 §3.2, §14.

### 2.3 P10 — `idPrefix` por defecto `gen`

**Decisión aprobada:** P10 — `idPrefix` por defecto `gen` para categorías nuevas, editable antes del primer producto e inmutable después; prefijos semilla `lap/mon/per/com`; los IDs existentes nunca se reescriben.

**Contenido vinculante:**

- El prefijo del ID del producto lo aporta la **categoría** (`idPrefix`), no el tipo técnico.
- Categorías semilla: `lap` (laptop), `mon` (monitor), `per` (peripheral), `com` (component).
- Categorías nuevas: `gen` por defecto; el admin puede declarar otro prefijo.
- `idPrefix` es editable mientras la categoría no tenga productos (antes del primer producto) e inmutable cuando ya los tiene (`productCount > 0` / primer producto asociado).
- Los IDs existentes de productos y categorías son inmutables y no se reescriben jamás. Categorías con productos de prefijos distintos —categorías mixtas— no reparan ni renumeran IDs.
- `idPrefix` no cambia el ID de la categoría: los IDs de categoría existentes siguen siendo `cat-<uuid4>` o `uncategorized`.

**Referencias:** E1 §4.1, §14; E3 §B; 03 §3.2, §14, R16; `backend/src/schemas/catalog-category.ts` (`CATEGORY_ID_PATTERN`, `TECHNICAL_CATEGORY_SEED`).

### 2.4 Cuadro consolidado de aprobaciones

| ID | Decisión aprobada | Efecto contractual principal | Referencias primarias |
|---|---|---|---|
| **P1** | Alternativa A | `product.category: TechnicalType \| null`; categorías libres con `technicalType: null`; sin `specs` fabricados | E1 §3, §4.3, §14; 03 §3.1, §3.2 |
| **P9** | Verdad en el producto | `product.category` es autoritativo; la categoría solo aporta el tipo en la creación; recategorizar no lo cambia | E1 §3, §4.3, §14; 03 §3.2 |
| **P10** | `gen` por defecto, editable antes del primer producto e inmutable después | Prefijos semilla `lap/mon/per/com`; IDs existentes intactos; categorías mixtas no reparan IDs | E1 §4.1, §14; 03 §3.2, §14 |

---

## 3. Análisis de decisiones para resolución

> **Estado vigente (2026-12-21):** P2, P3, P4 y P8 fueron aprobadas con la recomendación de §3.1–§3.4 y se registran en §7.1. PD-01 y PD-02 (§3.5–§3.6) fueron **RATIFICADAS** el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y se registran en §7.2. El texto siguiente se conserva como antecedente del análisis; las expresiones «PROPUESTA, no aprobada» o «pendiente» describen el estado previo a la resolución. Los contratos vigentes son los ratificados en el documento de precisión.

Las seis decisiones que estaban pendientes se presentan con alternativas documentadas, consecuencias técnicas y funcionales, compatibilidad con P1/P9/P10, dependencias M0–M7, riesgos, recomendación técnica y referencias. En PD-01 y PD-02 no existen alternativas enumeradas en la documentación: solo procede **ratificar o rechazar** la propuesta.

### 3.1 P2 — Publicación inmediata o borrador + publicación explícita

**Pregunta (E1 §14; E3 §B):** ¿cada guardado del esquema publica inmediatamente o se implanta un borrador con publicación explícita?

**Alternativas documentadas:**

| Alternativa | Contenido documentado | Consecuencias técnicas y funcionales | Riesgos |
|---|---|---|---|
| **Inmediata** | Cada guardado publica y versiona. `schemaRevision` incrementa en toda escritura de esquema; `schemaVersion` incrementa según la tabla de §4.6 cuando cambia el contrato consumido. | Un único estado activo por categoría; API pública y admin leen el mismo esquema; menos superficie de estados, endpoints y pruebas. Los cambios de contrato son visibles al guardar; los formularios abiertos reciben `409 SCHEMA_CHANGED` y concilian. | Un cambio breaking guardado queda visible de inmediato para catálogo/chat/formularios; una edición administrativa a medio completar puede alterar el esquema activo. |
| **Borrador + publicación** | Añade estados `draft`/`published`, `draftSchemaVersion`, endpoint de publicación y doble versión; los contratos de §5 se ajustan y «no se puede implementar sin esa decisión» (03 §4.6). | Admin edita y previsualiza borrador; público, productos y chat leen la versión publicada; la publicación debe ser atómica y versionada; la UI admin y la pública dejan de compartir el mismo esquema. | Más superficie: estados, permisos, concurrencia, publicación, ETag, caché, invalidación de prompt, cambios index-breaking y pruebas adicionales; riesgo de divergencia entre borrador y publicado. |

**Consecuencias adicionales:**

- En la alternativa inmediata deben precisarse igualmente `schemaPublishedAt` y `schemaUpdatedBy` (E1 §4.1 los declara opcionales): cuándo se escriben, si cada guardado los actualiza y cómo se combinan con `schemaRevision`.
- En la alternativa borrador, la publicación de un nuevo requerido interactúa con **P3**: publicar no debe validar retroactivamente los productos `legacy` salvo que el Director elija la opción de backfill o metadatos. También interactúa con `schemaVersion` de entradas de índice y con `pending` de Fase B.
- El frontend ya exige `expectedSchemaVersion`/`expectedSchemaRevision`, ETag fuerte y conciliación `409 SCHEMA_CHANGED` (E1 §5.1–§5.2, §6). Si hay borrador, esas reglas deben distinguir versión publicada de versión borrador.

**Compatibilidad con P1/P9/P10:** ortogonal. La publicación aplica por igual a categorías con `technicalType` no nulo y a categorías libres (`technicalType: null`). No altera `product.category`, `idPrefix`, `categoryId` ni los IDs. Una categoría libre también necesita un esquema publicado (o versión 0 si no tiene atributos) para formularios y API.

**Dependencias M0–M7:** E1 §16 sitúa P2 antes de M0/M1. Afecta contratos de §5 (M1), administración de atributos y versionado (M4a), formularios/ETag/conciliación (M4b), caché de esquema y prompt del chatbot (M5), y cambios index-breaking (M6). Un borrador obliga a modificar contratos y pruebas antes de M4a.

**Riesgos por alternativa:** inmediata — cambio visible a medio editar y ruptura inmediata de contrato; borrador — mayor complejidad y riesgo de publicar un estado inconsistente o de consumir la versión equivocada. En ambas, no definir el tratamiento de `required` al publicar genera bloqueos retroactivos no previstos.

**Recomendación técnica (PROPUESTA, no aprobada):** publicación inmediata con revisión y versión, tal como consta en E1/03: `schemaRevision` en toda escritura y `schemaVersion` solo según §4.6, con flujo de conciliación y `409 SCHEMA_CHANGED`. Si el Director prefiere borrador, debe aprobar expresamente el ajuste de los contratos §5, el estado borrador/publicado y el endpoint de publicación antes de M1/M4a.

**Referencias:** E1 §4.1, §4.6, §5.1–§5.2, §6.1–§6.3, §14, §16; E3 §B; 03 §4.6, §14; E2 §B; E4 AC-40.

---

### 3.2 P3 — Atributos requeridos en productos heredados

**Pregunta (E1 §14; E3 §B):** ¿se exigen los atributos requeridos a productos heredados (`legacy`)?

**Alternativas documentadas:**

| Alternativa | Consecuencias técnicas y funcionales | Riesgos |
|---|---|---|
| **Solo al editar atributos o recategorizar** | El producto `legacy` conserva `specs` como fuente de verdad y puede editar metadatos, imágenes, precio, stock, garantía, baja/reactivación y purga sin completar requeridos nuevos (E1 §4.5). La promoción `legacy → dynamic` valida requeridos y reglas del esquema vigente; la recategorización valida el esquema destino. | Un producto heredado puede permanecer indefinidamente con requeridos nuevos ausentes; la deuda se ve en el formulario dinámico cuando se promueve o recategoriza. |
| **También al editar metadatos** | Cualquier PATCH de metadatos, imágenes o estado obligaría a completar los requeridos del esquema vigente antes de guardar. | **Conflicto directo** con E1 §4.5 y AC-11, que establecen que editar metadatos o imágenes no valida atributos ni falla por un requerido nuevo; rompe operativa de precio/stock y obliga a modificar AC-09/AC-11 y el contrato de mutaciones. |
| **Backfill obligatorio** | Todos los productos heredados deben migrarse a `dynamic` y completar requeridos mediante un proceso masivo. | Requiere M6, P5a, dry-run, copia verificada y presupuesto de transacciones; N2 (calidad real de `specs`) es **NO DETERMINABLE** sin M0. Campos históricos sin equivalente en `LEGACY_SPEC_MAP` no pueden inventarse; bloquea la convivencia hasta completar el backfill. |

**Consecuencias adicionales:** la matriz de estrictez de E1 §4.5 (preservada de 03) es el contrato que hace operativa la convivencia `legacy`/`dynamic`. La promoción es atómica y conserva todos los valores; no se borra `specs` histórico. Un requerido nuevo no debe convertir una edición comercial en una validación de atributos.

**Compatibilidad con P1/P9/P10:** compatible con la recomendación. Las categorías libres usan `technicalType: null` y esquemas dinámicos; los productos existentes de las cuatro familias conservan su tipo técnico y sus `specs`. Recategorizar no cambia tipo ni ID. Si se eligiera «metadatos», la regla afectaría también a categorías libres con requeridos y a productos `category: null`; si se eligiera backfill, el mapa de proyección `LEGACY_SPEC_MAP` depende de PD-02 y del tipo técnico del producto, no de `idPrefix`.

**Dependencias M0–M7:** P3 bloquea el paquete previo a M0/M1 (E1 §16). Afecta validación y promoción en M4b (AC-09, AC-10, AC-11), recategorización (M4b) y, solo si se elige backfill, M6 (con P5a, P8 y copia verificada). M0 aporta N2 para estimar la magnitud del backfill.

**Riesgos por alternativa:** solo atributos/recategorización — acumulación de deuda de datos y sorpresa al promover; metadatos — bloqueo operativo y contradicción normativa; backfill — coste, pérdida de disponibilidad y falsa equivalencia de `specs` sin equivalente.

**Recomendación técnica (PROPUESTA, no aprobada):** solo al editar atributos o recategorizar, con excepciones concretas expresamente preguntadas y resueltas por el Director. Mantener la matriz de §4.5 y AC-09/AC-11 sin cambios.

**Referencias:** E1 §4.3, §4.5, §14, §15 AC-09/AC-10/AC-11, §16; E3 §B; 03 §4.3–§4.5, §14; E2 §B; E4 AC-09/AC-11.

---

### 3.3 P4 — Visibilidad de categorías inactivas

**Pregunta (E1 §14; E3 §B):** ¿qué visibilidad tienen las categorías con `isActive: false` en catálogo, alta y fichas existentes?

**Alternativas documentadas:**

| Alternativa | Consecuencias técnicas y funcionales | Riesgos |
|---|---|---|
| **Ocultas en catálogo y alta; visibles en admin y fichas existentes** | El catálogo público y los selectores de alta/recategorización excluyen o rechazan categorías inactivas; el admin las sigue viendo y puede reactivarlas; las fichas de productos ya asociados siguen resolviendo su categoría. | Si se ocultara también la ficha o el producto, se romperían enlaces existentes; debe definirse explícitamente que la ficha existente permanece accesible. |
| **Ocultas solo en alta** | La categoría inactiva no se ofrece para crear/asignar productos, pero permanece visible en el catálogo público (con productos existentes o vacía). | Taxonomía inactiva visible y navegable; contradicción percibida entre «inactiva» y «visible»; puede seguir atrayendo tráfico a una categoría que ya no admite productos. |
| **Visibles con aviso** | La categoría inactiva se muestra en catálogo/alta con una advertencia; debe definirse si el aviso solo informa o si bloquea la asignación. | Riesgo de que se sigan creando productos en categorías inactivas; si el aviso no bloquea, la categoría nunca queda realmente fuera de uso; si bloquea, se aproxima a «ocultas solo en alta» con más ruido visual. |

**Consecuencias adicionales:** la documentación base solo señala que la decisión «afecta navegación y fichas ya enlazadas» (03 §14); no detalla más consecuencias por alternativa. Deben definirse extremo a extremo: listado público, detalle de categoría, selector de alta, recategorización, ficha de producto, filtros de catálogo, búsqueda y tools del chatbot. En el código actual, `CatalogCategoryService.assignProduct` rechaza destinos inactivos con `CATEGORY_INACTIVE` (`catalog-category.service.ts` líneas 300–313), por lo que «visibles con aviso» que permita asignar exigiría cambiar ese comportamiento; «ocultas en alta» ya es coherente con ese rechazo. `CatalogCategoryRecord.isActive` existe y las categorías semilla nacen activas (`TECHNICAL_CATEGORY_SEED`, `seedTechnicalCategories`).

**Compatibilidad con P1/P9/P10:** compatible en las tres alternativas siempre que desactivar o reactivar una categoría **no** modifique `technicalType`, `idPrefix`, IDs de producto ni `specs`. Bajo P1, una categoría libre (`technicalType: null`) puede estar inactiva y conservar productos con `category: null`; su ficha y su asociación siguen siendo válidas. La verdad del tipo técnico sigue en el producto. La categoría inactiva no puede alterar la proyección `categoryId` ni la asociación bilateral.

**Dependencias M0–M7:** P4 bloquea el paquete previo a M0/M1 (E1 §16). Afecta interfaz y endpoints de categorías/catálogo/alta/recategorización en M4b, y la exposición de categorías y filtros en M5 (chatbot, búsqueda). Las categorías semilla de M2 deben crearse activas salvo decisión expresa. No autoriza por sí sola M4b ni M5.

**Riesgos por alternativa:** opción 1 — enlaces existentes rotos si se oculta la ficha por error; opción 2 — navegación pública hacia una categoría que no admite alta; opción 3 — ambigüedad del aviso y posible uso continuado de categorías inactivas. En las tres, inconsistencia si catálogo, admin y chatbot aplican reglas distintas.

**Recomendación técnica (PROPUESTA, no aprobada):** ocultas en catálogo y alta; visibles en admin y en fichas existentes, manteniendo la ficha del producto accesible y la categoría inactiva fuera de selectores de alta/recategorización. Debe reflejarse de forma uniforme en API pública, admin y chatbot.

**Referencias:** E1 §14, §16; E3 §B; 03 §14; E2 §B; `backend/src/services/catalog-category.service.ts` (rechazo `CATEGORY_INACTIVE`); `backend/src/schemas/catalog-category.ts` (`isActive`, `TECHNICAL_CATEGORY_SEED`).

---

### 3.4 P8 — Entorno, backups y PITR

**Pregunta (E1 §14; E3 §B):** ¿qué mecanismo se adopta para aprovisionamiento y copias: scripts idempotentes + PITR, IaC o manual?

**Alternativas documentadas:**

| Alternativa | Contenido documentado | Consecuencias técnicas y funcionales | Riesgos |
|---|---|---|---|
| **Scripts idempotentes + PITR** | Scripts TypeScript idempotentes (como `setup-table.ts`) con verificación de esquema existente y PITR verificado por su API propia; PITR en tablas nuevas. | Reproducible sin introducir una herramienta nueva; debe comparar `KeySchema`, `AttributeDefinitions`, GSIs, `BillingMode`, TTL y estado; `CreateTable` que devuelve «ya existe» no es éxito; permisos mínimos por script; PITR se comprueba con `DescribeContinuousBackups`/`UpdateContinuousBackups`, no con TTL. | El entorno real y la disponibilidad de PITR son **NO DETERMINABLES**; el script podría declarar éxito si no verifica la forma; requiere mantenimiento y pruebas (AC-28/AC-42). |
| **IaC** | Infraestructura como código para tablas, índices, TTL y PITR. | Declarativo y auditable; añade dependencia, herramienta, estado remoto y un mecanismo de ejecución no presente en el repositorio. | Nueva dependencia operativa y de seguridad; el alcance de P8 no define proveedor ni flujo de despliegue; no resuelve por sí solo la copia verificada ni la disponibilidad real. |
| **Manual** | Aprovisionamiento y copias por procedimiento manual. | No reproducible; propenso a deriva de esquemas, claves, GSI y TTL; difícil de verificar con dos ejecuciones. | No satisface AC-28/AC-42 ni la exigencia de verificación de esquema; riesgo alto de tablas incompatibles. |

**Estado del entorno, backups y PITR: NO DETERMINABLE (evidencia inspeccionada):**

- E1 §17.2 y §17.12, E3 §E y E4 AC-42 declaran **NO DETERMINABLE** el entorno real, backups y PITR; E1 §9.7 exige verificar PITR por su API propia y no confundir `UpdateTimeToLive` con PITR. No se ha verificado el entorno real ni se ha ejecutado ninguna comprobación.
- `scripts/backup/README.md` documenta la política vigente: respaldo lógico diario, respaldo físico semanal, cifrado `age`, verificación de integridad, retención 14/8/12 y tareas programadas. El destino es **único**: el disco externo `G:` (`G:\misproyectos\techstore-ai-backups\v2`). No se usa OneDrive ni nube; no hay copia remota ni estrategia 3-2-1 completa. La clave privada está fuera de `G:` y del repositorio; `.env` se excluye por diseño; la restauración física del volumen no se ejecuta en ese procedimiento; las tareas programadas son `RunLevel=Limited`/`LogonType=Interactive` y solo corren con sesión de usuario iniciada.
- `scripts/backup/backup.config.psd1` confirma: `StoragePolicy = 'single-external-disk'`, `Destination = 'G:'`, `Root = 'G:\misproyectos\techstore-ai-backups\v2'`, `Retention = @{ Daily = 14; Weekly = 8; Monthly = 12 }`, `MinFreeGB = 2`, `ExcludeFiles = @('.env')`.
- **Cobertura actual de respaldo lógico:** `backend/scripts/backup/export-logical.mjs` toma `env.PRODUCTS_TABLE` y `export-identity.mjs` exporta usuarios y sesiones; no se observa respaldo lógico de `CATALOG_CATEGORIES_TABLE` ni de las tablas nuevas de catálogo. Si M6 exige «copia verificada», el alcance debe ampliarse o justificarse expresamente; hoy no consta que las nuevas tablas estén cubiertas.
- **PITR:** no se observa configuración ni verificación de PITR en el repositorio ni en los scripts de respaldo. No se confunde TTL con PITR: `UpdateTimeToLive` no acredita recuperación a un punto en el tiempo.
- **Aprovisionamiento actual:** `backend/src/scripts/setup-table.ts` crea `PRODUCTS_TABLE` (`id`, GSI `category-price-index` sobre `category`/`price`, `PAY_PER_REQUEST`) y `CATALOG_CATEGORIES_TABLE` (`pk`/`sk`), pero si la tabla existe se limita a registrar «ya existe» y regresar (`tableExists` + `return`), sin comparar `KeySchema`, `AttributeDefinitions`, GSIs, `BillingMode`, TTL y estado. Eso **no cumple** E1 §9.7 ni AC-28, que exigen verificación de esquema existente, dos ejecuciones y error explícito ante incompatibilidad.
- **Conclusión de estado:** ni la aprobación de P8 ni la existencia de los scripts de respaldo convierten el entorno real en determinable. Cualquier afirmación sobre producción, PITR o 3-2-1 requiere verificación posterior expresa.

**Compatibilidad con P1/P9/P10:** P8 no modifica el modelo de dominio ni los IDs. Los scripts de aprovisionamiento deben crear o verificar las tablas capaces de almacenar `technicalType`, `idPrefix`, `categoryId`, `attributesOwner`, `attributes` y las tablas de atributos/índice según PD-01; P1/P9/P10 no exigen cambiar las claves existentes de productos (`id`) ni de categorías (`pk`/`sk`). La tabla de índice solo se crea si P6 se aprueba.

**Dependencias M0–M7:** P8 bloquea el paquete previo a M0/M1 (E1 §16). M1 incluye aprovisionamiento y verificación de esquema (AC-28, AC-42). M6 exige P8, P5c/P6, dry-run y **copia verificada**; además el protocolo de PITR debe verificarse antes de M6. P5c/P6 no se autorizan por aprobar P8.

**Riesgos por alternativa:** scripts+PITR — falsa confianza si no se verifica el esquema o el PITR real; IaC — dependencia no disponible y desalineación con el modelo de ejecución actual; manual — deriva y ausencia de reproducibilidad. Riesgo transversal: backup en un único disco sin copia remota; pérdida simultánea de equipo y disco; restauración no ensayada; cobertura incompleta de tablas nuevas.

**Recomendación técnica (PROPUESTA, no aprobada):** scripts idempotentes con verificación de esquema existente y verificación de PITR por su API propia, con permisos mínimos, sin eliminar tablas con datos y con backup verificado que cubra las tablas de catálogo antes de M6. Mantener el estado **NO DETERMINABLE** del entorno real hasta verificación expresa. No se aprueba ni se ejecuta P8 en esta revisión.

**Referencias:** E1 §9.7, §10.3, §14, §15 AC-28/AC-42, §16, §17.2/§17.12; E3 §B/§E; E4 AC-42; 03 §9.7, §14, R17/R18; `infra/scripts/README.md`; `scripts/backup/README.md`; `scripts/backup/backup.config.psd1`; `backend/src/scripts/setup-table.ts`; `backend/scripts/backup/export-logical.mjs`; `backend/scripts/backup/export-identity.mjs`.

---

### 3.5 PD-01 — Ratificación de claves de tabla

> **Ratificado el 2026-12-21 (PD-01):** claves físicas `pk` y `sk` en minúsculas (`pk` HASH, `sk` RANGE); definición `pk = categoryId`, `sk = attributeId`; reserva global `pk = ATTRID#<attributeId>`, `sk = 'RESERVE'`; `categoryId`/`attributeId` se conservan como campos de dominio; tabla de atributos sin GSI ni TTL; tabla de índice condicionada a P6; verificación estricta con `DescribeTable` en M1; migración M4a sin cambiar claves físicas ni reescribir IDs; PITR sujeto a P8 y verificación real. `PK`/`SK` de E1/03 se interpretan como etiquetas lógicas. Contrato completo en `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` §2 y §5.

**Naturaleza:** no hay alternativas enumeradas en la documentación. Procede **ratificar o rechazar** la propuesta. `infra/scripts/README.md` declara que la tabla y sus claves dependen de PD-01 y que no se crea ninguna tabla en esta etapa.

**Propuesta a ratificar (E1 §4.2.2, §9.1; 03 §4.1, §4.2, §9.1):**

| Tabla | Estado | Claves / índice propuestos | Observaciones |
|---|---|---|---|
| `PRODUCTS_TABLE` | Existente | Clave `id` (HASH); GSI `category-price-index` (`category` HASH, `price` RANGE, proyección `ALL`); sin GSI nuevo | No se añade GSI a productos. `category: null` queda fuera del GSI disperso. |
| `CATALOG_CATEGORIES_TABLE` | Existente | `pk` / `sk`; sin GSI | Conserva categorías y asociaciones bilaterales. El código actual usa `pk`/`sk` en minúsculas. |
| `CATALOG_CATEGORY_ATTRIBUTES_TABLE` | Nueva | Definición: `PK = categoryId`, `SK = attributeId`. Reserva global: `PK = ATTRID#<attributeId>`, `SK = 'RESERVE'`. | En esta tabla **no** se usa `PK=CAT#...`/`SK=ATTR#...`; esos prefijos pertenecen exclusivamente a la tabla de índice. |
| `CATALOG_ATTRIBUTE_INDEX_TABLE` | Nueva, condicionada a P6 | `pk`/`sk`; incluye entradas de valor/presencia, SYNC, MANIFEST y snapshots de consulta; GSI sparse `sync-pending-index` con sharding `S` si P6 se aprueba | No existe si P6 se rechaza. No se crea ninguna tabla en esta revisión. |

**Consecuencias técnicas:** las definiciones de atributos y la reserva global comparten la misma tabla física con claves de partición distintas. La reserva `ATTRID#<attributeId>`/`RESERVE` es la que garantiza la unicidad global de `attributeId`; la clave `(categoryId, attributeId)` por sí sola no la garantiza (E1 §4.2.1–§4.2.2). La tabla de atributos usa el `categoryId` como partición, por lo que sirve igual para categorías semilla (`cat-<uuid4>`) y para categorías libres; no depende de `idPrefix`.

**Precisión resuelta por la ratificación (nombres físicos):** E1 escribe la clave de definición como `PK = categoryId`, `SK = attributeId` y la reserva como `PK = ATTRID#<attributeId>`, `SK = 'RESERVE'`, mientras que 03 §9.1 presenta la tabla con claves `categoryId` / `attributeId` y el repositorio actual usa `pk`/`sk` en minúsculas en `CATALOG_CATEGORIES_TABLE`. El Director ratificó `pk`/`sk` en minúsculas y la interpretación de `PK`/`SK` como etiquetas lógicas; para que definición y reserva convivan en la misma tabla, la definición almacena `categoryId` y `attributeId` como valores de las claves físicas y conserva ambos como campos de dominio. El script de M1 debe verificar `AttributeDefinitions`/`KeySchema` contra ese contrato.

**Compatibilidad con P1/P9/P10:** compatible. P1 añade campos a productos y categorías, no cambia la clave `id` de `PRODUCTS_TABLE` ni `pk`/`sk` de categorías. P9 no altera claves. P10 no reescribe IDs existentes ni cambia las claves físicas; los nuevos productos con prefijo `gen` o declarado siguen usando `id` como clave. Las categorías libres usan el mismo `categoryId` en la tabla de atributos.

**Dependencias M0–M7:** E1 §16 y E3 §C/§F sitúan PD-01/PD-02 junto a P8 antes de M0/M1; `infra/scripts/README.md` exige la ratificación antes de crear/verificar tablas y 03 §14/R17/D18 lo exige antes de M1. Afecta M1 (creación/verificación de tablas y AC-28), M2 (semilla de atributos), M4a (reserva global y altas de atributos), M4b (escritura dinámica) y M6 (tabla de índice solo si P6). No autoriza ninguna fase.

**Riesgos evaluados antes de la ratificación (si no se ratifica):** no podía congelarse el diseño físico de M1; los scripts podrían crear claves distintas de las verificadas por los contratos; la reserva global y la definición podrían acabar en tablas o particiones incoherentes; la tabla de índice podría crearse sin P6 o quedar fuera de la verificación. Si se ratifica sin congelar los nombres físicos, el riesgo es una tabla incompatible o una colisión de atributos de clave.

**Decisión del Director (2026-12-21):** PD-01 **RATIFICADA** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` (subpuntos PD-01.1–PD-01.8): claves `pk`/`sk` en minúsculas, definición y reserva en los términos ratificados, tabla de índice condicionada a P6, verificación estricta en M1, M4a sin cambiar claves físicas ni IDs y PITR sujeto a P8.

**Referencias:** E1 §4.2.1, §4.2.2, §9.1, §14, §16, §17; E3 §C/§F; E2 §B; E6 §E; 03 §4.1, §4.2, §9.1, §14, R17/D18; `infra/scripts/README.md` líneas 1–5; `backend/src/scripts/setup-table.ts`; `backend/src/schemas/catalog-category.ts`.

---

### 3.6 PD-02 — Ratificación del formato de `specs`

> **Ratificado el 2026-12-21 (PD-02):** `SpecValue = string | number | boolean | string[]` (sin `null`, sin objetos anidados ni arrays de elementos no string; rechazo de números no finitos) y `AttributeValue` con la misma forma estructural pero como contrato independiente; propietario inicial por canal de alta (`dynamic` con `attributes`, incluso `{}`; `legacy` con `specs`/V0/importación; existentes sin propietario explícito se leen como `legacy` con migración explícita antes de escrituras dinámicas; categorías libres con `category: null`, `specs: {}` y `dynamic`); `attributeSchemaVersion` obligatorio en `dynamic`, fijado en creación/promoción/recategorización, provenance histórica y ausente en `legacy`; ausencia = clave omitida; `false` y `0` presentes; `null` inválido; multiselect `[]` normalizado a ausencia antes de persistir; borrado omitiendo la clave del mapa completo de `attributes`; sin `undefined` persistido; PATCH de `attributes` como mapa completo con `expectedSchemaVersion` obligatorio; promoción `legacy → dynamic` atómica; `specs` inmutable en `dynamic`; no mezclar fuentes; `LEGACY_SPEC_MAP` constante por `TechnicalType` sin entrada para `category: null`; sin inferir tipo técnico desde prefijos de ID; compatibilidad V0/V1 y lectura tolerante según la precisión. Contrato completo en `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` §3 y §5.

**Naturaleza:** no hay alternativas enumeradas en la documentación. Procede **ratificar o rechazar** la propuesta. `infra/scripts/README.md` declara que el formato de `specs` depende de PD-02.

**Propuesta a ratificar (E1 §4.3–§4.4; 03 §4.3–§4.4):**

- `ProductRecord.specs: Record<string, SpecValue>`.
- Propietario único `attributesOwner: 'legacy' | 'dynamic'`.
- En `legacy`, `specs` es la fuente de verdad; `LEGACY_SPEC_MAP` proyecta `specs` a atributos equivalentes.
- En `dynamic`, `specs` no se consulta para resolver valores y no se escribe; queda congelado como histórico. No se escriben `attributes` en un producto `legacy` sin promover en la misma operación. La promoción `legacy → dynamic` es atómica y conserva los valores.
- Ausencia de clave en `attributes` = «No informado»; `false` es un valor presente; se prohíbe `null` dentro de `attributes`; un valor borrado elimina la clave; un atributo no aplicable no aparece.
- Campos de `specs` sin equivalente en `LEGACY_SPEC_MAP` quedan históricos; no se eliminan ni se presentan como atributo equivalente.
- La promoción `legacy → dynamic` es irreversible; el rollback funcional se hace con flags, no revirtiendo el propietario.

**Consecuencias técnicas:** en un producto `category: null` de una categoría libre, `specs` es `{}` y no se fabrican especificaciones. En los productos de las cuatro familias existentes, los valores históricos de `specs` deben seguir siendo legibles y preservarse. `LEGACY_SPEC_MAP` es una constante de código no editable; los pares exactos y el `semanticId` de la semilla se fijan en M2 con pruebas (E1 §17.8). El tipo `SpecValue` se usa en E1/03; quedó definido formalmente por PD-02.1 en la precisión ratificada y debe implementarse en M1/V1 sin reinterpretar PD-02.

**Compatibilidad con P1/P9/P10:**

- P1 A exige que `category: null` y `specs: {}` sean representables y que el lector V1 no los rechace. `specs: Record<string, SpecValue>` es compatible con el objeto vacío; los esquemas V0 por tipo son estrictos y no admiten `category: null`.
- P9 mantiene la verdad del tipo técnico en el producto; `LEGACY_SPEC_MAP` se indexa por `TechnicalType` para productos `legacy` de las cuatro familias. Un producto de categoría libre no tiene tipo técnico; no debe inventarse una entrada de `LEGACY_SPEC_MAP` para `null`.
- P10 no afecta al formato de `specs` ni a `attributesOwner`; el prefijo del ID es independiente de la proyección de especificaciones.
- **Vacío resuelto por la ratificación (PD-02.3–PD-02.5):** la documentación no explicitaba el `attributesOwner` inicial ni `attributeSchemaVersion` de un producto nuevo en categoría libre/técnica. Quedó ratificado que el propietario inicial se determina por el canal de alta: `dynamic` si el alta incluye `attributes` (incluso `{}`), `legacy` si usa `specs`/V0/importación; los existentes sin propietario explícito se leen como `legacy` con migración explícita antes de habilitar escrituras dinámicas; categorías libres nacen con `category: null`, `specs: {}` y `dynamic`. No se infiere por `categoryId`, `idPrefix` ni tipo técnico.

**Dependencias M0–M7:** PD-02 bloquea el paquete previo a M0/M1 (E1 §16; 03 §14/R17/D18). Condiciona el lector V1 y la preservación de `specs` en M1, la semilla y `LEGACY_SPEC_MAP` en M2, la escritura dinámica y la promoción en M4b (AC-10, AC-14), la proyección para búsqueda/comparación en M5 y el backfill/índice en M6 si se aprueban P5/P6. Sin PD-02 no se congela el formato ni se implementa la convivencia.

**Riesgos evaluados antes de la ratificación (si no se ratifica):** M1/M2 podrían fijar un formato de `specs` o un mapa no ratificados; mezclar `legacy` y `dynamic` produciría contradicciones; un lector estricto V0 rechazaría `category: null` y `specs: {}`; la falta de definición formal de `SpecValue` o del propietario inicial puede dejar huecos de validación o pérdida de campos históricos.

**Decisión del Director (2026-12-21):** PD-02 **RATIFICADA** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` (subpuntos PD-02.1–PD-02.12): `SpecValue` y `AttributeValue`, propietario inicial por canal de alta, reglas de `attributeSchemaVersion`, ausencia/`false`/`0`/`null`/multiselect vacío, PATCH completo con `expectedSchemaVersion`, promoción atómica, `specs` inmutable en `dynamic`, `LEGACY_SPEC_MAP` y compatibilidad V0/V1 según la precisión.

**Referencias:** E1 §4.3, §4.4, §14, §15 AC-10/AC-14, §16, §17.8; E3 §C/§F; E2 §B; E6 §E; 03 §4.3, §4.4, §14, R17/D18; `infra/scripts/README.md` líneas 1–5; `backend/src/schemas/product.ts` (esquemas de `specs` por tipo y unión discriminada estricta).

---

## 4. Coherencia global de P1/P9/P10

La siguiente comprobación es documental y de lectura del repositorio. No se ha ejecutado código ni se ha verificado producción.

### 4.1 Modelo de dominio y autoridad

| Aspecto | Estado con P1/P9/P10 aprobadas | Evidencia / referencia |
|---|---|---|
| Ejes separados | Tipo técnico (compatibilidad histórica: prefijo, GSI, `specs`, reglas heredadas) y categoría administrativa (atributos dinámicos, formulario, ficha, filtros, comparación) | E1 §3; 03 §3.1 |
| Tipo técnico | `product.category: TechnicalType \| null`; `CatalogCategoryRecord.technicalType: TechnicalType \| null` | E1 §3, §4.1, §4.3; 03 §3.1 |
| Verdad del tipo | `product.category`; la categoría solo se adopta al crear; no se recalcula al recategorizar | E1 §3, §4.3; P9 aprobada |
| Categorías libres | `technicalType: null`; producto con `category: null` y `specs: {}`; sin `specs` inventados | E1 §3, §4.3; 03 §3.1 |
| Autoridad de categoría | Asociación bilateral; `product.categoryId` es proyección | E1 §3, §4.3; 03 §8.8 |
| Propietario de atributos | `attributesOwner: 'legacy' \| 'dynamic'`; una sola fuente por producto | E1 §4.3; 03 §4.3 |

**Veredicto:** coherente. No hay contradicción entre P1, P9 y la asociación bilateral. La aprobación de P1 elimina la condición «pendiente P1/P9» que acompañaba a `category: null` en E1; las referencias que siguen diciendo «pendiente» son deuda documental (CR-01).

### 4.2 Categorías e identificadores

- **IDs de categoría:** el código actual define `CATEGORY_ID_PATTERN` para `cat-<uuid4>` y reserva `uncategorized` (`backend/src/schemas/catalog-category.ts` líneas 8–22). P10 no cambia estos IDs; `idPrefix` es un campo de la categoría para generar IDs de producto.
- **Prefijos semilla:** `lap/mon/per/com` coinciden con `PRODUCT_ID_PREFIX` de `admin-product.service.ts` (líneas 26–31) y con la semilla técnica de `catalog-category.ts` (líneas 173–182). Los productos semilla actuales conservan sus IDs `lap|mon|per|com-<uuid4>` o `lap|mon|per|com-<3 dígitos>`.
- **Categorías nuevas:** `idPrefix` por defecto `gen`; editable mientras `productCount = 0`; bloqueado cuando hay productos (`PATCH /admin/categories/:id` bloquea `slug`/`idPrefix` si `productCount > 0`, 03 §5.1/E1 §4.1). Los IDs existentes no se reescriben.
- **Categorías mixtas:** un producto puede conservar su prefijo original aunque se asocie a una categoría con otro `idPrefix`; no se repara ni se renombra.
- **Tensión detectada:** el `productIdSchema` actual solo acepta `lap`, `mon`, `per`, `com` y una de dos formas (UUIDv4 o tres dígitos) (`product.ts` líneas 10–15). No acepta `gen-...` ni prefijos declarados por el admin. Además, `tools.ts`/`schemas/tools.ts` reutilizan `productIdSchema` y el enum de categorías. Por tanto, P10 **rompe el esquema actual de productos y tools** en cuanto exista un producto con prefijo `gen` o declarado; M1 debe generalizar la validación de ID bajo el límite de 64 bytes UTF-8, sin `#` ni U+0000, y M5 debe dejar de inferir tipo/categoría por prefijo. Véase CR-02/CR-03.
- **Regla no explicitada:** la documentación no fija la gramática de los prefijos declarados, su unicidad ni si los prefijos semilla (`lap/mon/per/com`) y `gen` quedan reservados. R16 solo menciona validación contra IDs existentes. Debe cerrarse antes de M1/M4a para evitar prefijos ambiguos o colisiones semánticas (CR-04).

### 4.3 Productos, `specs` y atributos dinámicos

| Elemento | Estado y dependencia | Evidencia |
|---|---|---|
| `product.category` | Pasa a `TechnicalType \| null`; para productos existentes con las cuatro familias se conserva el valor | E1 §4.3; `product.ts` líneas 281–310 |
| `product.specs` | Se conserva como histórico en `legacy`; `Record<string, SpecValue>` en el contrato ratificado; prohibición de borrarlo o sobrescribirlo en `dynamic` | E1 §4.3; 03 §4.3; PD-02 ratificada |
| `attributesOwner` | Propietario único; en `dynamic` no se lee ni escribe `specs`; en `legacy` `specs` es verdad y `LEGACY_SPEC_MAP` proyecta | E1 §4.3; PD-02 ratificada |
| `attributes` | Solo en `dynamic`; prohibido `null`; ausencia = «No informado»; `false` y `0` presentes; multiselect `[]` normalizado a ausencia | E1 §4.3–§4.4; PD-02 ratificada |
| Formularios/filtros | Motor único, sin ramas por categoría; el esquema de la categoría gobierna atributos dinámicos | E1 §6; 03 §6 |
| Categorías libres | Deben poder tener atributos dinámicos aunque `technicalType` sea `null`; su producto asociado no necesita `specs` | P1 A; E1 §3, §4.1, §4.3 |
| Propietario inicial y versión | Resueltos por PD-02 ratificada: `dynamic` o `legacy` según el canal de alta; `attributeSchemaVersion` obligatorio en `dynamic` y ausente en `legacy`; categorías libres con `category: null`, `specs: {}` y `dynamic` | PD-02 ratificada (PD-02.3–PD-02.5) |

**Veredicto:** coherente con P1/P9/P10 y con PD-02 ratificada; `SpecValue`, propietario inicial y frontera V0/V1 quedaron fijados en la precisión ratificada.

### 4.4 Persistencia, asociación y atributos

- `PRODUCTS_TABLE` conserva clave `id` y GSI `category-price-index`; `setup-table.ts` lo confirma (líneas 39–59). No se añade GSI a productos.
- `CATALOG_CATEGORIES_TABLE` conserva `pk`/`sk` y las asociaciones bilaterales; `moveProduct` actualiza asociación directa, inversa y contadores en una transacción (`catalog-category.repository.ts` líneas 777–886). La proyección `product.categoryId` y la reconciliación se añaden en fases posteriores (M4b).
- La tabla de atributos nueva usa el `categoryId` como partición de definición y una partición `ATTRID#<attributeId>` para la reserva global; PD-01 ratificó claves físicas `pk`/`sk` en minúsculas, definición `pk = categoryId`/`sk = attributeId` y reserva `pk = ATTRID#<attributeId>`/`sk = 'RESERVE'`. Es compatible con categorías libres porque el `categoryId` existe para todas.
- La tabla de índice de atributos solo existe si P6 se aprueba; el GSI `category-price-index` no la sustituye.
- El aprovisionamiento actual (`setup-table.ts`) solo crea las dos tablas existentes y no verifica esquema; no crea las tablas nuevas. No se ha ejecutado ni modificado.

### 4.5 Compatibilidad V0/V1 y frontera de versión

- El esquema V0 `productSchema` es una unión discriminada por `category` con literales `laptop`, `monitor`, `peripheral`, `component`, `specs` específicos y `.strict()` en cada rama (`product.ts` líneas 281–310). `productCreateSchema` repite la unión estricta (líneas 493–522). `category: null`, un prefijo `gen`/declarado, `specs: {}` fuera de tipo y los campos nuevos (`categoryId`, `attributesOwner`, `attributes`, `attributeSchemaVersion`, etc.) **no pueden ser leídos por V0**.
- La frontera V0 documentada en E1 §10.2 ya incluye `category: null` (si A) y campos nuevos; la aprobación de P1 A convierte esa condición en firme. Además, P10 añade una ruptura concreta por ID (`gen-...`/prefijo declarado) que debe incluirse en las pruebas contractuales y en el gate de despliegue.
- V1 debe ser un lector tolerante (`.passthrough()` + `raw` de respaldo) que preserve campos desconocidos en lectura, PATCH y round-trip (E1 §10.1; AC-26/AC-27). Antes de la primera escritura nueva se exige gate de V0 y verificación de que no hay instancias V0 activas (E1 §10.1).
- El rollback a V0 solo es posible si ningún ítem de productos ni categorías viola los esquemas V0 versionados; el rollback funcional a V1 no elimina tablas nuevas ni campos (E1 §10.5).
- `specs` histórico no se elimina en ninguna fase, ni siquiera en M7 (E1 §10.3; 03 §10.1).

**Veredicto:** P1/P9/P10 amplían la frontera V1 de forma coherente con el diseño, pero **no son compatibles con V0** y exigen lector V1, gate de despliegue y pruebas contractuales antes de cualquier escritura.

### 4.6 Búsqueda, GSI y chatbot/tools

- `product.repository.ts` usa `CATEGORY_INDEX = 'category-price-index'` y consulta por `#category = :category` y rango de `price` (líneas 203, 1240–1280). El GSI es disperso: un producto con `category: null` no aparece en él. Los listados de categoría deben usar la asociación bilateral y `BatchGetItem` (patrón ya usado por `catalog-category.service.ts`), no el GSI.
- `backend/src/ai/tools.ts` define `search_products` con `category.enum` de los cuatro tipos y filtros fijos `cpu`, `ramGb`, `minRamGb`, `maxRamGb`, `screenInches`, `curved` (líneas 26–60). `backend/src/schemas/tools.ts` importa `categorySchema` y los mismos filtros fijos (líneas 1–33). Todo ello presupone cuatro tipos y specs conocidos.
- P1/P9/P10 exigen que M5 (AC-22) migre las tools a categorías/atributos reales: filtros por `categoryId`/atributos dinámicos, sin enum fijo de cuatro tipos, sin regex de ID limitada a cuatro prefijos y sin inferir tipo técnico desde el prefijo. Mientras no se haga, un producto `category: null`, un ID `gen-...`, una categoría libre o atributos nuevos no son consultables correctamente por el chatbot.
- El GSI `category-price-index` sigue siendo válido para las cuatro familias; no se requiere un GSI nuevo para categorías libres, pero la búsqueda de productos de categorías libres debe resolverse vía asociación/atributos y respetar `coverage` y las reglas de la Fase A/B (E1 §8.5, §9).

**Veredicto:** coherente en el diseño objetivo, con deuda de implementación obligatoria en M5 y dependencia de P5c/P6 para la búsqueda indexada.

### 4.7 Migración de productos y categorías existentes

- Los productos existentes (línea base reportada de 24 productos) conservan `category` en los cuatro tipos, sus `specs` y sus IDs `lap/mon/per/com`. P1/P9 no cambian esos valores; M1 debe leerlos con V1 y preservar campos desconocidos.
- La semilla actual `seed-categories.ts` crea categorías técnicas y asigna productos no asignados según `TECHNICAL_CATEGORY_SEED` (4 tipos) mediante `CatalogCategoryService`. Ese script presupone que todo producto tiene una de las cuatro categorías; con P1 A, los productos con `category: null` no deben asignarse a una categoría técnica por inferencia. El script deberá evolucionar en M2 sin ejecutarse en esta revisión.
- **Categorías existentes:** los registros actuales de `CATALOG_CATEGORIES_TABLE` solo tienen los campos de `CatalogCategoryRecord` (`id`, `name`, `normalizedName`, `isActive`, `isReserved`, `productCount`, `version`, `createdAt`, `updatedAt`) y no tienen `slug`, `idPrefix`, `technicalType`, `schemaVersion`, etc. La documentación no detalla cómo se migran las categorías semilla existentes, las categorías personalizadas que ya existieran ni `uncategorized` a los nuevos campos. M0 (N3) debe inventariar categorías personalizadas y asignaciones mixtas; M2 debe fijar la migración conservando `cat-<uuid4>`/`uncategorized` y sin reescribir IDs. Es una dependencia no cerrada (CR-12).
- **Backfill:** P5a (atributos), P5b (proyección `categoryId`) y P5c (índice) siguen separados y pendientes; nada de P1/P9/P10 autoriza un backfill. `specs` permanece histórico y no se elimina.

### 4.8 Resumen de coherencia

| Área | Veredicto | Condición / observación |
|---|---|---|
| Modelo de dominio y autoridad | Coherente | P1/P9 aprobadas; deuda documental por referencias «pendientes» |
| Categorías e IDs | Coherente con condiciones | IDs de categoría intactos; M1/M5 deben admitir `gen`/declarados y no inferir tipo por prefijo; gramática/reserva de prefijos a cerrar |
| `specs` y atributos dinámicos | Coherente | PD-02 ratificada; `SpecValue`, propietario inicial y `LEGACY_SPEC_MAP` (pares en M2) fijados en la precisión |
| Persistencia y asociación | Coherente | PD-01 ratificada; claves `pk`/`sk`; sin nuevos GSI en productos |
| Compatibilidad V0/V1 | Frontera confirmada | V0 no lee `category: null`, campos nuevos ni IDs `gen`/declarados; V1 tolerante y gate obligatorio |
| Búsqueda y chatbot | Coherente con deuda M5 | Tools actuales con enum/filtros fijos; AC-22 exige migración; `category-price-index` excluye `null` |
| Migración de existentes | Coherente con condiciones | M0/M2 deben detallar categorías existentes, `uncategorized` y productos sin categoría técnica |

---

## 5. Contradicciones, ambigüedades y dependencias no contempladas

Las siguientes observaciones se registran para que el Director decida con información completa. Ninguna se resuelve en esta revisión.

> **Actualización 2026-12-21:** CR-09, CR-10 y CR-11 quedan resueltos por la aprobación de P3, P2 y P4 respectivamente (§7.1). CR-05, CR-06 y CR-07 quedan resueltos por la ratificación de PD-02/PD-01 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` (§7.2). CR-08 permanece abierto: la aprobación de P8 no convierte el entorno real en determinable. La formulación de filas históricas se conserva como antecedente.

| ID | Tipo | Hallazgo | Impacto | Tratamiento propuesto (no aprobado) |
|---|---|---|---|---|
| **CR-01** | Deuda documental | E1 §17.5, E3 §B/§F, 03 §14 y el paquete de decisiones siguen marcando P1/P9/P10 como pendientes, mientras el Director ya las aprobó. | Riesgo de que M0/M1 se diseñen como si el modelo siguiera abierto. | Actualizar el registro documental en la próxima revisión autorizada; esta revisión solo registra la aprobación. |
| **CR-02** | Contradicción código/decisión | `productIdSchema` actual solo admite prefijos `lap/mon/per/com` y formas UUIDv4 o 3 dígitos (`product.ts` líneas 10–15); P10 autoriza `gen` y prefijos declarados. `productSchema` también es estricto y no admite `category: null`. | V0 y las tools actuales no pueden leer ni crear productos con los nuevos prefijos; la frontera V0 es más amplia de lo que algunos pasajes resumen. | M1: generalizar validación de IDs (≤64 bytes UTF-8, sin `#`/U+0000), lector V1 tolerante y pruebas contractuales específicas para `gen`/declarados y `category: null`. |
| **CR-03** | Contradicción semántica | El código actual asocia prefijo de ID a tipo técnico (`PRODUCT_ID_PREFIX`, `productIdSchema`, enum de tools). Con P9 la verdad es `product.category`; con P10 una categoría libre puede tener prefijo propio. | Un producto con prefijo `lap-` podría tener `category: null`; inferir tipo por prefijo produciría respuestas incorrectas en backend, búsqueda o chatbot. | Prohibir en M1/M5 toda inferencia de tipo/categoría desde el prefijo; usar `product.category`/asociación. Reservar o validar prefijos semilla en la política de `idPrefix` (CR-04). |
| **CR-04** | Vacío de contrato | P10 no define gramática de prefijos declarados, unicidad entre categorías ni reserva de `lap/mon/per/com`/`gen`; R16 solo menciona validación contra IDs existentes. | Colisiones semánticas, prefijos inválidos o IDs que confundan a herramientas y operadores. | Fijar gramática, longitud, unicidad y reserva antes de M1/M4a; sin inventar una decisión nueva en esta revisión. |
| **CR-05** | Vacío de contrato | `SpecValue` se usa en `Record<string, SpecValue>` pero no está definido formalmente en E1/03; V0 tiene cuatro esquemas de `specs` estrictos y específicos por tipo. | M1/V1 podría tipar de forma incompatible, rechazar valores históricos o perder campos sin equivalente. | Formalizar `SpecValue` y la preservación de `specs` en M1, y fijar `LEGACY_SPEC_MAP` en M2 (E1 §17.8), condicionado a PD-02. |
| **CR-06** | Vacío de contrato | No está explicitado el `attributesOwner` inicial ni `attributeSchemaVersion` de un producto nuevo, especialmente en categoría libre (`category: null`, `specs: {}`). | Si nace `legacy`, escribir `attributes` exige promoción; si nace `dynamic`, debe congelarse `specs: {}` como histórico. Afecta validación de requeridos y AC-10. | Definir en M1/M4b el valor inicial y la transición para altas nuevas, sin cambiar PD-02. |
| **CR-07** | Ambigüedad física | E1 escribe las claves de la tabla de atributos como `PK`/`SK` con valores `categoryId`/`attributeId`, mientras 03 §9.1 la describe con claves `categoryId`/`attributeId`; el repositorio usa `pk`/`sk` en minúsculas en categorías. | Una elección literal incorrecta impediría que la definición y la reserva global (`ATTRID#...`/`RESERVE`) convivieran en la misma tabla o chocaran con los campos del ítem. | Ratificar PD-01 congelando el nombre exacto y la caja de las claves físicas; el script de M1 debe verificar `AttributeDefinitions`/`KeySchema` contra ese contrato. |
| **CR-08** | Dependencia no contemplada / entorno | El respaldo lógico actual cubre `PRODUCTS_TABLE` e identidad (usuarios/sesiones), pero no se observa cobertura de `CATALOG_CATEGORIES_TABLE` ni de las tablas nuevas; el destino es un único disco `G:` sin nube/3-2-1; PITR no está verificado. `setup-table.ts` no verifica esquema si la tabla existe. | M6 exige «copia verificada» y verificación de esquema; hoy no hay evidencia de que las tablas nuevas estén respaldadas ni de que el entorno real tenga PITR. | Extender el alcance de backup/restore a las tablas de catálogo y verificar PITR por API antes de M6; implementar verificación de esquema en M1 (AC-28/AC-42). Mantener N4/P8 como **NO DETERMINABLE**. |
| **CR-09** | Contradicción normativa potencial | La alternativa de P3 «también al editar metadatos» contradice E1 §4.5 y AC-11; «backfill obligatorio» exige M6 y P5a, dry-run y copia verificada. | Elegir una de esas alternativas obligaría a modificar AC-09/AC-11 y el contrato de mutaciones, o a financiar/aprobar un backfill masivo no planificado. | Si el Director elige una alternativa distinta de la recomendada, registrar expresamente el ajuste de AC/contratos y las fases afectadas antes de implementar. |
| **CR-10** | Dependencia de contrato | P2 sigue pendiente, pero E1 §4.1 ya declara `schemaPublishedAt` y `schemaUpdatedBy` opcionales; la alternativa borrador exige estados, endpoint y doble versión que ajustan §5. | No puede cerrarse el contrato de M1/M4a ni el ETag/caché sin decidir P2; el borrador modifica el contrato de API y pruebas. | Resolver P2 en esta revisión; si es borrador, aprobar el ajuste expreso de §5/§6 y la semántica de publicación antes de M4a. |
| **CR-11** | Vacío funcional | La documentación de P4 solo indica que afecta navegación y fichas ya enlazadas; no define el comportamiento por alternativa en catálogo, alta, recategorización, ficha, búsqueda ni chatbot. El código actual rechaza destinos inactivos en `assignProduct`. | Riesgo de comportamiento distinto entre API pública, admin y chatbot; «visible con aviso» puede contradecir el rechazo actual si se permite asignar. | Al resolver P4, fijar la matriz de visibilidad y la regla de asignación en todos los puntos; no modificar el código en esta revisión. |
| **CR-12** | Dependencia de migración | No está detallado cómo migran las categorías existentes (semilla, personalizadas y `uncategorized`) a `slug`, `idPrefix`, `technicalType`, `schemaVersion`, etc.; `seed-categories.ts` presupone las cuatro familias. | M2 podría crear o transformar categorías de forma no idempotente, perder la correspondencia con categorías existentes o asignar mal productos `category: null`. | M0 (N3) inventaría categorías personalizadas y asignaciones mixtas; M2 define la migración conservando IDs, sin reescribirlos y sin inferir tipo. |
| **CR-13** | Dependencia de búsqueda | El GSI `category-price-index` es disperso y excluye `category: null`; `product.repository.ts` consulta por `category` y las tools actuales tienen el enum de cuatro tipos y filtros fijos. | Productos de categorías libres no aparecen en búsquedas por GSI ni pueden filtrarse correctamente por las tools actuales; AC-22/M5 está pendiente. | M5: migrar tools y filtros a categorías/atributos reales; usar asociación bilateral + `categoryId` para categorías libres; respetar Fase A/B y cobertura. |

---

## 6. Recomendaciones técnicas consolidadas y estado

> **Actualización 2026-12-21:** P2, P3, P4 y P8 fueron aprobadas por el Director con el alcance recomendado y se registran en §7.1. PD-01 y PD-02 fueron **RATIFICADAS** el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y se registran en §7.2. El paquete mínimo previo a M0/M1 está resuelto documentalmente; R8 sigue pendiente y M0–M7 no autorizadas.

| ID | Recomendación del ejecutor | Estado | Condición / efecto si el Director decide otra cosa |
|---|---|---|---|
| **P2** | Publicación inmediata con revisión y versión (`schemaRevision` en toda escritura; `schemaVersion` según §4.6). | **APROBADA** | Si se elige borrador, aprobar el ajuste de contratos §5 y el flujo de publicación antes de M1/M4a. |
| **P3** | Exigir requeridos solo al editar atributos o recategorizar; mantener la matriz §4.5 y AC-09/AC-11. | **APROBADA** | Metadatos o backfill exigirían modificar AC/contratos o activar M6/P5a/copia verificada. |
| **P4** | Ocultas en catálogo y alta; visibles en admin y fichas existentes. | **APROBADA** | «Solo alta» o «con aviso» requieren definir navegación pública, asignación y chatbot; el código actual rechaza asignar a inactivas. |
| **P8** | Scripts idempotentes con verificación de esquema y PITR por API; backup verificado que cubra las tablas de catálogo antes de M6. | **APROBADA** | IaC o manual no eliminan la necesidad de verificación ni convierten el entorno real en determinable. |
| **PD-01** | Claves físicas `pk`/`sk` en minúsculas; definición `pk=categoryId`, `sk=attributeId`; reserva `pk=ATTRID#<attributeId>`, `sk='RESERVE'`; `PK`/`SK` de E1/03 como etiquetas lógicas; tabla de atributos sin GSI ni TTL; tabla de índice condicionada a P6; verificación estricta en M1; M4a sin cambiar claves ni IDs; PITR sujeto a P8. | **RATIFICADA (2026-12-21)** | Contrato cerrado; subpuntos PD-01.1–PD-01.8. Cualquier cambio requiere nueva decisión expresa. |
| **PD-02** | `SpecValue = string \| number \| boolean \| string[]`; `AttributeValue` contrato independiente; propietario inicial por canal de alta (`dynamic` con `attributes`, `legacy` con `specs`/V0/importación); `attributeSchemaVersion` en `dynamic`; ausencia = clave omitida; `false`/`0` presentes; `null` inválido; `[]` normalizado a ausencia; PATCH completo con `expectedSchemaVersion`; promoción atómica; `specs` inmutable en `dynamic`; `LEGACY_SPEC_MAP` constante sin entrada para `null`. | **RATIFICADA (2026-12-21)** | Contrato cerrado; subpuntos PD-02.1–PD-02.12. Cualquier cambio requiere nueva decisión expresa. |

**Recomendaciones técnicas previas a la implementación (no son decisiones ni autorizaciones):**

1. El paquete mínimo de decisiones está resuelto documentalmente: P1/P2/P3/P4/P8/P9/P10 aprobadas y PD-01/PD-02 ratificadas. R8 sigue pendiente y M0–M7 no están autorizadas.
2. En M1: lector V1 tolerante; frontera V0 ampliada a `category: null`, `specs: {}`, campos nuevos e IDs `gen`/declarados; verificación de esquema en scripts conforme al contrato ratificado de PD-01; `SpecValue`/`AttributeValue` conforme a PD-02; pruebas contractuales CT-01–CT-14.
3. Antes de M4a/M4b: aplicar los contratos ratificados de PD-01/PD-02 y las reglas de P2/P3; cerrar la gramática/unicidad/reserva de `idPrefix` (CR-04) y cualquier dependencia no resuelta. Antes de M5: migrar tools a categorías/atributos reales.
4. Antes de M6: P8 y copia verificada que cubra todas las tablas implicadas, P5c/P6 si aplica, dry-run y verificación de PITR por API; no confundir TTL con PITR.

---

## 7. Resoluciones del Director

### 7.1 Decisiones ya aprobadas (registro)

| ID | Decisión aprobada | Fecha / referencia |
|---|---|---|
| **P1** | Alternativa A: `product.category: TechnicalType \| null`; categorías libres no fabrican `specs` | Aprobación registrada en esta revisión |
| **P9** | Verdad del tipo técnico en el producto (coherente con A) | Aprobación registrada en esta revisión |
| **P10** | `gen` por defecto, editable antes del primer producto e inmutable después; semilla `lap/mon/per/com`; IDs existentes no se reescriben | Aprobación registrada en esta revisión |
| **P2** | Publicación inmediata con revisión y versión (`schemaRevision` en toda escritura; `schemaVersion` según §4.6) | Aprobación registrada el 2026-12-21 |
| **P3** | Requeridos solo al editar atributos o recategorizar; se mantiene la matriz §4.5 y AC-09/AC-11 | Aprobación registrada el 2026-12-21 |
| **P4** | Categorías inactivas ocultas en catálogo y alta; visibles en administración y en fichas existentes | Aprobación registrada el 2026-12-21 |
| **P8** | Scripts idempotentes con verificación de esquema; backup verificado que cubra las tablas de catálogo antes de M6; PITR real verificado antes de M6 | Aprobación registrada el 2026-12-21 |

### 7.2 Decisiones ratificadas el 2026-12-21 (registro)

Ambas decisiones estaban pendientes de ratificación y fueron **RATIFICADAS** por el Director el **2026-12-21**, conforme a la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02` y al contrato contenido en `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` (§2, §3 y §5), sin reinterpretación, simplificación ni modificación de sus propuestas. Estados admitidos agotados para estas filas: `RATIFICADA` / `RECHAZADA` / `DIFERIDA`.

| ID | Pregunta / propuesta | Resolución del Director | Alternativa o alcance | Fecha | Observaciones |
|---|---|---|---|---|---|
| **PD-01** | Claves físicas y caja de `CATALOG_CATEGORY_ATTRIBUTES_TABLE` / `CATALOG_ATTRIBUTE_INDEX_TABLE` | **RATIFICADA** | `pk`/`sk` en minúsculas; definición `pk=categoryId`, `sk=attributeId`; reserva `pk=ATTRID#<attributeId>`, `sk='RESERVE'`; `PK`/`SK` de E1/03 como etiquetas lógicas; tabla de atributos sin GSI ni TTL; tabla de índice condicionada a P6; verificación estricta con `DescribeTable` en M1; M4a sin cambiar claves físicas ni IDs; PITR sujeto a P8 y verificación real | 2026-12-21 | Subpuntos PD-01.1–PD-01.8 ratificados conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` §2 y §5. Referencia: `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`. |
| **PD-02** | `SpecValue`, propietario inicial y reglas de ausencia/`false`/`null` | **RATIFICADA** | `SpecValue = string \| number \| boolean \| string[]` sin `null` ni objetos/arrays no string, rechazando no finitos; `AttributeValue` independiente; propietario inicial por canal de alta (`dynamic` con `attributes`, `legacy` con `specs`/V0/importación), existentes sin propietario leídos `legacy` con migración explícita; categorías libres `category: null`, `specs: {}`, `dynamic`; `attributeSchemaVersion` obligatorio en `dynamic` y ausente en `legacy`; ausencia = clave omitida; `false` y `0` presentes; `null` inválido; multiselect `[]` normalizado a ausencia; PATCH completo con `expectedSchemaVersion`; promoción atómica; `specs` inmutable en `dynamic`; `LEGACY_SPEC_MAP` constante sin entrada para `null`; sin inferir tipos por prefijos de ID; compatibilidad V0/V1 | 2026-12-21 | Subpuntos PD-02.1–PD-02.12 ratificados conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` §3 y §5. Referencia: `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`. |

### 7.3 Estado de R8 y de otras decisiones

- **R8:** no aprobado; pendiente de verificación independiente y aprobación del Director. No consta revisor independiente asignado; esta revisión no sustituye esa verificación.
- **P5a/P5b/P5c, P6, P7, P11 y P12:** continúan pendientes y fuera del alcance resolutivo de esta revisión única; no se modifican ni se presumen aprobadas. P6 sigue condicionando la creación de `CATALOG_ATTRIBUTE_INDEX_TABLE` (PD-01.5).
- **P8 aprobada — límite de alcance:** la aprobación no convierte el entorno real en determinable. El estado de backups y PITR sigue **NO DETERMINABLE** hasta verificación expresa por su API propia; la aprobación de P8 no autoriza M6 ni ejecuta ninguna comprobación.
- **PD-01/PD-02:** **RATIFICADAS** el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`; formalizadas documentalmente (§7.2). La ratificación desbloquea documentalmente la congelación de claves y formato prevista para M1, pero no autoriza M0–M7.
- **M0–M7:** no autorizadas.

---

## 8. Límites, no ejecución y estado final

- **Archivos creados/actualizados en esta tarea:** `TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01.md` y `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`; en la formalización documental de PD-01/PD-02 se actualizaron además solo referencias de estado en documentos de gobernanza dependientes (`infra/scripts/README.md`, `TECHSTORE-UNIVERSAL-CATALOG-DECISION-PACKAGE-01.md`, `TECHSTORE-UNIVERSAL-CATALOG-FAST-TRACK-PROPOSAL-01.md`, `TECHSTORE-UNIVERSAL-CATALOG-FAST-TRACK-EXECUTIVE-REPORT-01.md`) y se creó `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-FORMALIZATION-REPORT-01.md`.
- **Sin modificaciones fuera de alcance:** no se modificaron E1–E6, el documento base 03, código, pruebas, datos, tablas, índices, infraestructura, configuración, credenciales ni scripts.
- **Sin ejecución:** no se ejecutaron scripts, migraciones, pruebas, operaciones Git, despliegues ni M0–M7. No se creó ninguna tabla, índice, reserva ni dato.
- **Sin resoluciones implícitas:** P1, P2, P3, P4, P8, P9 y P10 están aprobadas según §7.1; PD-01 y PD-02 están ratificadas según §7.2; R8 no está aprobado; M0–M7 no están autorizadas. El entorno real, la cobertura de backups y PITR siguen NO DETERMINABLES.
- **Distribución AC preservada:** 56 AC únicas, 45 CONFORME / 11 CONFORME CON OBSERVACIÓN / 0 NO CONFORME (documental); ningún AC se declara cumplido en producción.
- **Estado final:** **PD-01 Y PD-02: RATIFICADAS POR DIRECCIÓN Y FORMALIZADAS DOCUMENTALMENTE.** / **R8: PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN.** / **M0–M7: NO AUTORIZADAS.**
