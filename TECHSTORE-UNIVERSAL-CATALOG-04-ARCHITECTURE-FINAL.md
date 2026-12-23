# TECHSTORE-UNIVERSAL-CATALOG-04-R2 — Especificación arquitectónica consolidada

**Proyecto:** TechStore AI — `G:\misproyectos\techstore-ai`  
**Director:** Alex Salvatierra  
**Documento base:** `TECHSTORE-UNIVERSAL-CATALOG-03-ARCHITECTURE-FINAL.md`  
**Revisión:** 04-R2, corrección documental de la auditoría A01–A18 (R1) y de los hallazgos R2-01–R2-05.  
**Naturaleza:** documento de arquitectura. **No autoriza implementación.**  
**Estado:** DOCUMENTO 04-R2 — CORREGIDO DOCUMENTALMENTE, PENDIENTE DE REVISIÓN Y APROBACIÓN DEL DIRECTOR.

---

## Convención de evidencia

| Etiqueta | Significado |
|---|---|
| **DEMOSTRADO** | Respaldado por evidencia concreta disponible, incluida la verificación de código registrada en el documento 03. En esta sesión documental no se releyó código. |
| **REPORTADO** | Declarado en informes o decisiones anteriores, no verificado de nuevo. |
| **PROPUESTO** | Decisión arquitectónica de este documento; no existe implementación verificada. |
| **NO DETERMINABLE** | Requiere inspección, datos, despliegue, medición o autorización no disponible. |
| **DECISIÓN PENDIENTE** | Corresponde al Director; este documento no la toma. |

Ninguna PROPUESTA se presenta como hecha. Ninguna decisión P1–P12 se resuelve aquí.

**Convención de alcance:** salvo indicación expresa, todo mecanismo, campo, límite, protocolo, error y prueba nuevos de 04 es **PROPUESTO**. Lo que se describe como conservado de 03 es **REPORTADO** desde ese documento; no se presenta como implementado ni verificado en esta sesión.

**Alcance de esta versión:** corrige A01–A18 de la auditoría del Director sobre 04, además de conservar las correcciones C1–C18, F1–F6, aprovisionamiento, pruebas y criterios de aceptación. Se conserva la dirección de 03: categorías configurables, atributos dinámicos, formularios generados, cuatro tipos técnicos, prefijos, `specs`, `category-price-index`, propietario único `legacy|dynamic`, fases M0–M7, autoridad de la asociación bilateral, rollback con lector compatible y P1–P12 pendientes.

No se añade ningún GSI a `PRODUCTS_TABLE` ni se altera `category-price-index`. Los GSIs nuevos propuestos viven exclusivamente en la tabla nueva de índice, condicionada a P6.

---

# 1. Resumen de correcciones

| Corrección | Decisión arquitectónica de 04 |
|---|---|
| **C1/C2** | Producto y registro `SYNC` se escriben en la **misma transacción**. Un `MANIFEST` durable por producto permite borrar entradas antiguas y recuperar diferencias parciales. Las entradas se escriben con condición de `indexVersion`. **R1:** toda escritura/borrado de entrada y toda mutación del MANIFEST se cercan además con el lease del SYNC. |
| **C3** | Se separan estado del producto, estado del atributo, estado de categoría y estado de entrada. Cada entrada lleva `indexVersion`, `schemaVersion`, tipo y estado; `schemaRevision` no se persiste en la entrada. **R1:** `schemaVersion` de la entrada es histórico y no se usa como puerta de compatibilidad. |
| **C4** | El índice contiene **solo productos activos**; el filtro de baja lógica se resuelve eliminando entradas, no con `FilterExpression`. Durante la transición se valida el producto real. |
| **C5** | Se abandona signo/exponente/bias/mantisa. Se usa un dominio decimal acotado y un código entero fijo desplazado. |
| **C6** | Se fija el cursor con HMAC y, para resultados multiparte con orden global, una instantánea acotada respaldada por servidor. `ctxHash` identifica; no autentica. **R1:** la instantánea se almacena por páginas persistentes, no como una lista completa en un único ítem. |
| **C7** | Se definen ítems evaluados, páginas, presupuesto y acumulación. `FILTER_TOO_EXPENSIVE` nunca devuelve una página parcial como completa. **R1:** presupuesto común E≤2.000, P≤20, con máximo 10 páginas Query/Scan; BatchGet y reintentos contabilizados. |
| **C8** | `neq` usa el universo del atributo. `exists=true` usa una entrada de presencia; `exists=false` es un complemento no indexado. `contains` es coincidencia exacta de opción. **R1:** las entradas de presencia y de valor usan espacios de nombres separados y `entryType` explícito. |
| **C9** | Límites explícitos de atributos, opciones, multiselect, tamaño, valores y entradas de índice por producto. |
| **C10** | La asociación es autoridad. La validación de resultados incluye producto, asociación e `indexVersion`; la cobertura incompleta se declara. |
| **C11** | La comparación usa `semanticId`, tipo, unidad/dimensión, opciones y precisión; ya no usa `key / type / unit` como identidad. **R1:** el formato exige `namespace:term` y `custom:<attributeId>` solo es válido con `attributeId` globalmente único y con gramática compatible. |
| **C12** | Los datos del admin son datos no confiables. Se impide su interpolación en instrucciones; las herramientas y sus argumentos se validan. El saneamiento textual es complementario. **R1:** se explicitan las fronteras de autorización entre admin, modelo, tools, datos y cliente. |
| **C13** | V1 preserva campos desconocidos con `.passthrough()` y con persistencia raw/merge. No basta con tolerar: debe sobrevivir a round-trip, PATCH, jobs y rollback. |
| **C14** | La frontera V0 comprende todos los campos, formatos y estados nuevos de producto y categoría, no solo `attributesOwner`. |
| **C15** | La visibilidad global del producto no depende del índice. Los filtros dinámicos pendientes se declaran `coverage=eventual`; no se presentan como completos. |
| **C16** | La eliminación de atributos exige deprecado, bloqueo de categoría y comprobación autoritativa sobre productos y `specs`; nunca se basa solo en el índice. **R1:** barrera completa de escrituras, lecturas consistentes y recuperación del lock con lease y fencing. |
| **C17** | Matriz de acciones por operación, incluyendo SYNC/outbox, bloqueo y backfill. Ninguna transacción supera 100 acciones. **R1:** se incorporan las acciones de fencing y de la barrera de mantenimiento; ningún lote se valida sin enumerarlas. |
| **C18** | La recategorización registra una verificación posterior al commit. Si la verificación falla, la operación ya está confirmada y queda pendiente de reconciliación; no se devuelve 500 como si se hubiera deshecho. |
| **F1–F6** | ETag y revisión coherentes; opciones históricas en schema; conciliación sin pérdida; borradores por categoría; contrato de validación compartido y distinción entre fuente y evaluadores; criterios de accesibilidad y bundle medibles. |
| **Infraestructura** | Aprovisionamiento verifica esquema existente, índices, capacidad, TTL y PITR por separado; `Scan` queda acotado a jobs con checkpoint. |
| **A01–A18 (R1)** | Corpus final de auditoría: gramática de `semanticId`, semántica histórica de `schemaVersion`, fencing de entradas/MANIFEST, particionado del GSI, reconciliación tras expiración de SYNC, chunks y exceso de MANIFEST, presupuesto E/P, barrera y lock de eliminación, snapshot por páginas, leases, rollback V1/V0, claves HMAC, seguridad admin/chat, presencia, transición del flag, condición de cobertura y espacios de nombres. |
| **R2-01–R2-05 (R2)** | Reserva global atómica de `attributeId`; separación entre expiración temporal del lease y revocación efectiva por token/epoch; corrección de referencias AC en E4 y nuevos AC de accesibilidad/bundle; semántica diferenciada de los límites 500/1.000/2.000 del MANIFEST con control de tamaño por bytes; definición única de E/P con reintentos acotados. |

El registro detallado de correcciones y la matriz de trazabilidad están en:

`TECHSTORE-UNIVERSAL-CATALOG-04-CORRECTION-REGISTER.md`

---

# 2. Base arquitectónica preservada

**Se conserva de 03:**

- Categorías administrativas configurables y atributos dinámicos por categoría.
- Formularios generados desde el esquema; cero ramas por categoría en la lógica de atributos.
- Cuatro tipos técnicos existentes: `laptop`, `monitor`, `peripheral`, `component`.
- Prefijos históricos `lap-`, `mon-`, `per-`, `com-` y prefijos declarados para categorías nuevas.
- GSI histórico `category-price-index` sin cambios.
- Campo histórico `specs`, que no se elimina.
- Propietario único `attributesOwner: 'legacy' | 'dynamic'`.
- Compatibilidad de lectura con productos heredados.
- Asociación bilateral existente como autoridad de categoría.
- Separación M4a/M4b, fases M0–M7 y rollback mediante lector compatible.
- P1–P12 como decisiones del Director.
- La recomendación de Alternativa A para tipo técnico, sin declararla aprobada.
- PD-01/PD-02 como decisiones pendientes de ratificación.

**Novedad de 04:** la infraestructura de sincronización del índice deja de ser un marcador sin respaldo y pasa a tener un protocolo durable. El coste de esa garantía se documenta en §9.

---

# 3. Dominio y relación categoría/tipo técnico

Se mantienen las alternativas de 03:

- **A:** `product.category` es `TechnicalType | null`; las categorías libres no fabrican `specs`. **Recomendada por el ejecutor, pendiente P1/P9.**
- **B:** quinto tipo `generic`; modifica el dominio cerrado.
- **C:** toda categoría pertenece a uno de los cuatro tipos; impide categorías libres.

No se decide P1, P9 ni P10. Todo el documento que menciona `category: null` debe leerse condicionado a la aprobación de A.

La regla de autoridad se mantiene:

| Dato | Autoridad | Proyección |
|---|---|---|
| Categoría administrativa del producto | Asociación bilateral | `product.categoryId` |
| Tipo técnico | Según P1/P9; nunca se recalcula tras la creación | `product.category` |
| Propietario de atributos | Producto | `attributesOwner` |

---

# 4. Contratos de datos

## 4.1 Categoría administrativa

Se conservan los campos de 03 y se añaden los estados necesarios para controlar un índice que ahora tiene trabajo durable:

```ts
export interface CatalogCategoryRecord {
  id: string;
  name: string;
  normalizedName: string;
  isActive: boolean;
  isReserved: boolean;
  productCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;

  slug: string;
  idPrefix: string;
  technicalType: TechnicalType | null;
  description?: string;
  schemaVersion: number;
  schemaRevision: number;
  attributeOrder: string[];
  attributeCount: number;
  schemaPublishedAt?: string;
  schemaUpdatedBy?: string;

  // Solo con Fase B (pendiente P6)
  indexState?: 'uninitialized' | 'ready' | 'pending' | 'reindex-required';
  indexVerifiedAt?: string;
  indexVerifiedBy?: string;
  maintenance?: {
    kind: 'attribute-delete' | 'index-repair';
    operationId: string;
    attributeId?: string;          // obligatorio para attribute-delete
    owner: string;
    leaseEpoch: number;            // incrementa en cada adquisición/takeover
    leaseExpiresAt: string;        // ISO-8601, reloj de cliente; no es TTL de DynamoDB
    startedAt: string;
  };
}
```

- `indexState` no sustituye la comprobación de cada producto. Es un indicador operativo y de captura de la política de consistencia.
- `maintenance` es un único lock de categoría. `attribute-delete` corresponde a P7; `index-repair` corresponde a P6. El lock no se borra por caducidad: debe liberarlo o tomarlo un job de recuperación con un nuevo `operationId` y `leaseEpoch`. Mientras exista, bloquea las escrituras de producto de la categoría. La caducidad se evalúa con reloj de cliente; la garantía efectiva frente al job anterior es el cambio de `operationId`/`leaseEpoch` (R2-02).
- `schemaVersion`, `schemaRevision`, `version` e `indexVersion` son contadores distintos. No se usan como sinónimos.

## 4.2 Atributo

Se conserva el contrato de 03 y se añade identidad semántica:

```ts
export interface CategoryAttributeRecord {
  categoryId: string;
  attributeId: string;
  key: string;
  semanticId: string;              // nuevo, inmutable una vez hay valores
  label: string;
  controlType: AttributeControlType;
  required: boolean;
  unit?: string;
  dimension?: 'none' | 'length' | 'mass' | 'time' | 'frequency' | 'data-size';
  group?: string;
  placeholder?: string;
  hint?: string;
  defaultValue?: AttributeValue;
  options: AttributeOption[];
  validations: AttributeValidations;
  flags: AttributeFlags;
  status: 'active' | 'deprecated' | 'deleting';
  version: number;
  createdAt: string;
  updatedAt: string;
  deprecatedAt?: string;
}
```

- `semanticId` es estable, no se deriva de `key` y sigue esta gramática: `namespace:term`, con `namespace = core | custom | [a-z][a-z0-9-]{1,31}`, `term = [a-z][a-z0-9_.-]{1,63}` y longitud total ≤80. El detalle de `custom:<attributeId>` está en §4.2.1.
- `attributeId` sigue `^[a-z][a-z0-9_.-]{1,63}$` y es único en el catálogo cuando se usa para `custom:`. La unicidad global se garantiza con la reserva de §4.2.2 (propuesta), no con la clave `(categoryId, attributeId)`. Si un `attributeId` legado no cumple, no se trunca: se exige un `semanticId` explícito o una migración.
- `dimension` identifica una magnitud física. Un `unit` fuera de la tabla conocida puede existir, pero no se convierte ni se declara comparable por conversión.
- Las opciones conservan `{ value, label, isActive }`. El valor de opción es la identidad dentro del atributo; el label no es identidad.
- Los estados de opción y del atributo son independientes de `required` y de `flags`.

### 4.2.1 Identidad semántica (A01)

```text
semanticId   ::= namespace ":" term
namespace    ::= "core" | "custom" | [a-z][a-z0-9-]{1,31}
term         ::= [a-z][a-z0-9_.-]{1,63}
longitud     ::= 3..80 caracteres
```

- `core:<term>` identifica una semántica de catálogo aprobada en la semilla. El término se documenta en M2; no se infiere de `key`.
- `custom:<attributeId>` es la identidad por defecto de un atributo sin equivalencia. El prefijo `custom:` es reservado y no se puede usar para apuntar a un atributo ajeno.
- Para que `custom:<attributeId>` sea inequívoco, `attributeId` debe cumplir la gramática de arriba y ser **globalmente único en el catálogo**. La clave de la tabla de atributos sigue siendo `(categoryId, attributeId)`, de modo que la unicidad **no** la garantiza esa clave. Se propone una reserva global atómica en §4.2.2; una comprobación previa desde el servicio no se acepta como garantía frente a altas concurrentes.
- Si un `attributeId` legado no cumple o colisiona, no se acorta ni se sustituye por hash silenciosamente. Se rechaza la creación con `INVALID_SEMANTIC_ID` / `SEMANTIC_ID_COLLISION` y se exige un `semanticId` semántico explícito o una migración aprobada.
- El `semanticId` no se modifica tras existir valores. Antes de existir valores puede corregirse; el cambio se audita y no reescribe entradas porque aún no las hay.
- La comparación entre categorías exige igualdad exacta de `semanticId`; `custom:` no habilita equivalencias por parecido de `key` ni de `label`.

### 4.2.2 Reserva global de `attributeId` (R2-01)

**Problema confirmado:** la unicidad global de `attributeId` no puede depender de una lectura previa seguida de una escritura. Dos altas concurrentes en categorías distintas pueden pasar la comprobación y crear dos atributos con el mismo `attributeId`; `custom:<attributeId>` dejaría de ser inequívoco.

**Mecanismo propuesto (PROPUESTO, no implementado):** una reserva global en `CATALOG_CATEGORY_ATTRIBUTES_TABLE`, con una partición distinta de la de categoría:

```ts
// PK = ATTRID#<attributeId>, SK = 'RESERVE'
{
  attributeId,
  categoryId,                    // categoría que posee la reserva
  state: 'reserved' | 'committed' | 'retired',
  operationId,                   // idempotencia de la operación que la creó
  reservationExpiresAt?: number, // epoch ms; solo en 'reserved'; no es TTL de DynamoDB
  createdAt, updatedAt,
  committedAt?, retiredAt?
}
```

- **Alta administrativa normal (atómica, 3 acciones):** en una sola `TransactWriteItems` se (1) crea la definición `PK=CAT#<categoryId>`, `SK=ATTR#<attributeId>` con condición `attribute_not_exists(PK)`, (2) crea la reserva `state='committed'` con condición `attribute_not_exists(PK) OR (operationId = :op AND state = 'committed')` y (3) actualiza la categoría (`attributeOrder`, `attributeCount`, `schemaRevision`) con `expectedVersion`. No existe una ventana de reserva abandonada porque definición, reserva y categoría confirman o fallan juntas.
- **Colisión concurrente:** si otra transacción creó la reserva, la condición de la reserva falla y la operación se rechaza con **`409 ATTRIBUTE_ID_TAKEN`**. No se reintenta automáticamente con otro ID ni se crea el atributo en la categoría perdedora. La respuesta identifica el `attributeId`; el `categoryId` propietario se registra para auditoría y no se expone como dato público.
- **Reintentos:** el mismo `operationId` es idempotente. Ante el fallo de la transacción, el servicio lee la reserva: si su `operationId` coincide y la definición existe, devuelve el resultado ya confirmado sin escribir; si la reserva pertenece a otro `operationId`, devuelve `ATTRIBUTE_ID_TAKEN`; si no existe, el reintento ejecuta el alta. Un fallo de red después del commit no produce un segundo atributo.
- **Reserva abandonada:** solo puede existir en el modo de importación masiva, que reserva primero (`state='reserved'`, `operationId`, `reservationExpiresAt`) y crea la definición en una segunda transacción condicionada al `operationId`. La recuperación lee la definición exacta `PK=CAT#<categoryId>`, `SK=ATTR#<attributeId>` registrada en la reserva:
  - si la definición **no existe** y la reserva venció, se libera con una actualización condicional sobre `operationId` (o se elimina la reserva) y el ID puede reutilizarse;
  - si la definición **existe**, la reserva se marca `committed`; no se libera;
  - si no puede determinarse, no se libera y se alerta. El vencimiento se evalúa con reloj de cliente; la garantía efectiva es el cambio de `operationId`, igual que en §9.3.2.
- **Retirada:** la eliminación segura de un atributo (P7) deja la reserva en `state='retired'` en la misma transacción final. La reserva **no se borra** y `custom:<attributeId>` no se reutiliza, para que una identidad histórica no cambie de significado. Reutilizar un ID exigiría una decisión expresa del Director y una migración de comparaciones; no se asume.
- **Semántica:** `custom:<attributeId>` es único por construcción si la reserva lo es. `core:<term>` se valida como conjunto en la semilla y la migración; un duplicado produce `SEMANTIC_ID_COLLISION`, no una elección arbitraria.
- **Migración (M4a):** antes de habilitar el alta de atributos se crean reservas `committed` para todos los atributos existentes y se verifica que no hay `attributeId` duplicado ni atributo sin reserva. Mientras esa verificación no sea completa, el alta queda bloqueada; no se compensa con un `Scan` en cada creación.

**Estado:** PROPUESTO. No se ha creado ninguna reserva, tabla ni dato. La garantía real depende de que la implementación use la transacción condicional descrita; una comprobación en servicio no cumple este requisito.

### Límites explícitos

| Límite | Valor |
|---|---:|
| Atributos por categoría | 100 |
| Opciones por atributo | 50 |
| Valores multiselect por producto | 20 |
| `key` | 40 caracteres |
| `semanticId` | 80 |
| `label` | 80 |
| `description` de categoría | 280 |
| `unit` | 20 |
| `pattern` | 200 |
| Valor de texto por producto | 500 |
| Valor de opción | 80 |
| `categoryId` y `productId` | 64 caracteres; sin `#` |
| `valueCode` de texto/opción (huella) | 43 caracteres |
| Clave de índice (`PK` + separador + `SK`) | 231 bytes |
| Tamaño serializado de `attributes` | 100 KB |
| Tamaño del ítem de producto | 350 KB (deja margen frente a 400 KB) |
| Entradas de índice por producto **y versión** | 500 |
| Claves conocidas en el MANIFEST por producto | 2.000 claves y 2,4 MB (8 chunks × 300 KB) |

**Cálculo real de fan-out:** por cada atributo con valor se genera una entrada de presencia y una entrada por valor escalar o por opción seleccionada en multiselect. No se asume que 100 atributos equivalgan a 100 entradas. La fórmula exacta es:

`entradas = Σ (1 presencia + 1 si escalar/booleano/select; nº de opciones si multiselect)`.

El backend rechaza con `INDEX_ENTRY_LIMIT_EXCEEDED`, `ATTRIBUTE_LIMIT_REACHED`, `ATTRIBUTE_OPTION_LIMIT_REACHED`, `VALUE_TOO_LONG` o `PRODUCT_ITEM_TOO_LARGE`. El administrador recibe el límite concreto y los campos afectados. No se truncan valores silenciosamente.

**Tres límites distintos (R2-04), que no deben confundirse:**

- **500** es el máximo de **entradas derivadas de la versión vigente** de un producto. Se valida al escribir el producto y al planificar el índice.
- **1.000** es la **unión esperada de dos versiones consecutivas** (la anterior y la actual) mientras un SYNC no ha sellado la limpieza. No es una cuota adicional por producto.
- **2.000** es la **capacidad física del MANIFEST** (8 chunks × 250 claves). Solo se alcanza acumulando claves de intentos fallidos de varias versiones; no se alcanza en una sola versión. El límite duro real es doble: 2.000 claves **y** 2,4 MB serializados; cada chunk se valida además a ≤300 KB.

El detalle de cómo se alcanza, se controla y se repara está en §9.3.3.

## 4.3 Producto

```ts
export interface ProductRecord {
  id: string;
  category: TechnicalType | null;       // según P1
  specs: Record<string, SpecValue>;
  // campos comerciales existentes: precio, stock, imágenes, garantía...

  categoryId: string;                    // proyección de la asociación
  attributesOwner: 'legacy' | 'dynamic';
  attributes?: Record<string, AttributeValue>;
  attributeSchemaVersion?: number;

  // Fase B; presentes también cuando el índice está habilitado
  attributeIndexState?: 'synced' | 'pending' | 'error';
  indexVersion?: number;

  recatVerification?: {
    operationId: string;
    fromCategoryId: string;
    toCategoryId: string;
    status: 'pending' | 'verified' | 'discrepancy';
    expectedVersion: number;
    at: string;
  };
}
```

Reglas:

1. No se escribe `attributes` en un producto `legacy` sin promoverlo en la misma operación.
2. No se escribe `specs` en un producto `dynamic`.
3. No se mezclan fuentes. La lectura resuelve según `attributesOwner`.
4. La promoción `legacy → dynamic` es atómica y conserva todos los valores.
5. `categoryId` es proyección; la asociación es autoridad.
6. `indexVersion` incrementa solo cuando cambia la pertenencia a categoría, la visibilidad o el conjunto de atributos indexables. Una edición de nombre, precio, stock o garantía no incrementa `indexVersion`.
7. Si el índice está habilitado, toda escritura que cambie el índice incluye el registro SYNC en la misma transacción. No se marca `pending` sin trabajo durable.
8. Los productos `legacy` también se indexan a partir de su proyección `LEGACY_SPEC_MAP` cuando Fase B está habilitada.
9. `attributeIndexState='error'` indica que el producto no converge (por ejemplo `MANIFEST_OVERFLOW` o una discrepancia detectada). No oculta el producto del catálogo general; sí impide presentar una búsqueda por atributo como completa.
10. Toda escritura de producto de una categoría con `maintenance` activo se rechaza mediante una condición transaccional, incluso si la escritura no modifica atributos. La barrera se describe en §9.9. La condición se combina con la actualización de categoría cuando la transacción ya la modifica; si no, añade una acción.
11. Mientras el índice está provisionado pero el flag está apagado, `indexVersion` puede seguir incrementando en cambios indexables; no se crea SYNC. La reactivación exige re-baseline y no presupone que el SYNC anterior represente los cambios hechos con el flag apagado.

## 4.4 Ausencia, nulo y desconocido

Se conserva de 03:

- La ausencia de clave es "No informado".
- `false` es un valor presente.
- No se persiste `null` dentro de `attributes`.
- Un filtro negativo no incluye ausentes salvo que el operador lo declare.
- Un atributo no aplicable no aparece.

## 4.5 Estrictez por mutación

Se conserva la matriz de 03. En particular, una edición de metadatos o imágenes no valida atributos ni puede fallar por un requerido nuevo. Puede ser rechazada por una barrera de mantenimiento de la categoría (§9.9), que es una condición operativa distinta de la validación de atributos. La promoción y la recategorización sí exigen las reglas del destino.

## 4.6 Versionado

Se conservan `schemaVersion` y `schemaRevision`, con una precisión:

- `schemaRevision` incrementa en **toda** escritura del esquema, incluidas etiquetas, ayudas, orden, opciones y configuración.
- `schemaVersion` incrementa cuando cambia el contrato consumido por formularios, validaciones, filtros, comparación o caché.
- `schemaRevision` y `schemaVersion` se usan juntos en ETag y en la revalidación de esquema.
- Los cambios de solo etiqueta, ayuda, orden o grupo no regeneran entradas de índice ni obligan a reindexar.
- Cualquier cambio de `key`, `controlType`, `unit`/`dimension` o semántica de valores de opción es una **alteración index-breaking**. Si existen valores, se bloquea hasta una migración expresa; no se reinterpreta silenciosamente.
- Añadir opciones, cambiar `required`, `flags`, validaciones o desactivar opciones no reescribe las entradas: se valida con la definición vigente en consulta. Las opciones inactivas se conservan para lectura y no son filtrables.
- Una categoría puede cambiar de `schemaVersion` sin obligar a reescribir todas las entradas solo si el cambio es index-compatible; el registro y la reconciliación comprueban esta condición.
- En una entrada de índice, `schemaVersion` es un dato **histórico** de generación. No es la versión vigente de la categoría ni una condición de igualdad para leer. La versión vigente llega en el contexto de la consulta y se contrasta con la definición actual.

---

# 5. API y errores

Se conservan las convenciones de 03: JWT admin, `expectedVersion` en mutaciones, `AppError`, cursores opacos y validación Zod.

## 5.1 Esquema y caché

`GET /catalog/categories/:id/schema` devuelve:

- `schemaVersion`, `schemaRevision`.
- Todos los atributos con su definición.
- **Todas las opciones**, activas e inactivas, con `isActive`. Las inactivas sirven para mostrar el valor histórico de solo lectura; no son seleccionables ni filtrables.
- `ETag` fuerte `"catalog-schema-v<schemaVersion>-r<schemaRevision>"`.
- `304` cuando `If-None-Match` coincide.
- TTL cliente 60 s; cada revalidación usa el ETag. La caché por categoría debe usar `schemaRevision` y no solo `schemaVersion`.

Cualquier escritura que modifique el contenido del esquema incrementa `schemaRevision`; no puede quedar un esquema obsoleto servido por un 304.

## 5.2 Escrituras y conciliación

- Los formularios envían `expectedSchemaVersion` y `expectedSchemaRevision`.
- Si alguno no coincide, `409 SCHEMA_CHANGED` con el esquema completo vigente, no un resumen ambiguo.
- El cliente no reintenta automáticamente ni guarda contra un esquema que no vio.
- La conciliación conserva los valores tecleados y muestra el diff; el guardado requiere confirmación expresa.

## 5.3 Recategorización

Se conserva el contrato de `PATCH /admin/products/:id/category`, con un cambio de respuesta:

- `200`: commit y verificación posterior satisfactoria.
- `202`: commit confirmado, pero verificación posterior pendiente o discrepancia registrada.
- `4xx`: validación previa; no se escribió nada.
- `5xx` de transacción: el commit no se realizó. No se usa para describir una operación ya confirmada con verificación fallida.

El producto guarda `recatVerification`. El estado puede consultarse por `GET /admin/products/:id`. La reconciliación repara o alerta.

## 5.4 Filtros y cursor

El endpoint de productos acepta `categoryId`, filtros `attr.<key>`, precio, orden y cursor. El cursor v3 es un token opaco firmado. Errores nuevos o precisados:

| Código | Caso |
|---|---|
| `CURSOR_EXPIRED` / `INVALID_CURSOR` | Firma, contexto, formato o caducidad |
| `FILTER_UNSUPPORTED` | Operador no ejecutable en la fase o combinación incompatible |
| `FILTER_TOO_EXPENSIVE` | Se agotó presupuesto sin poder completar una página o una instantánea |
| `INDEX_NOT_READY` | El índice está habilitado, pero la sincronización no está completa y no se permite devolver cobertura eventual |
| `NUMERIC_OUT_OF_DOMAIN` | Valor numérico fuera del dominio indexable |
| `INDEX_ENTRY_LIMIT_EXCEEDED` / `PRODUCT_ITEM_TOO_LARGE` | Límite de fan-out o tamaño |
| `RECATEGORIZATION_VERIFICATION_PENDING` | Commit confirmado, verificación posterior no terminada |
| `INVALID_SEMANTIC_ID` / `SEMANTIC_ID_COLLISION` | Formato semántico inválido o `custom:<attributeId>` no único |
| `LEASE_LOST` / `STALE_LEASE` | Un worker perdió el lease o una escritura fue rechazada por fencing |
| `MANIFEST_OVERFLOW` | El MANIFEST excede su límite y requiere reparación con lock |
| `MAINTENANCE_LOCKED` | La categoría tiene una barrera de mantenimiento activa |

La UI distingue `409 SCHEMA_CHANGED` de `409 VERSION_CONFLICT` y de `202` de verificación pendiente.

---

# 6. Frontend

Se conserva el motor único y el renderizado por tipo de control. Correcciones:

## 6.1 Caché y ETag (F1)

La clave de caché incluye `categoryId` y `schemaRevision`. La petición de revalidación envía el ETag antes almacenado. Un `304` conserva la entrada; un `200` reemplaza por completo esquema, `schemaVersion`, `schemaRevision` y ETag. La invalidación local se hace al guardar atributos o recibir `SCHEMA_CHANGED`. No se usa un TTL como sustituto de la revalidación.

## 6.2 Valores heredados en select (F2)

El contrato incluye todas las opciones con `isActive`. Para un valor almacenado que ya no está activo, el formulario:

- Muestra el valor y su etiqueta histórica como opción de solo lectura.
- No permite elegirla de nuevo una vez que el usuario cambia el valor.
- No la envía si nunca fue seleccionada.
- No la pierde por haber desaparecido del conjunto activo.

## 6.3 Conciliación (F3)

Ante `409 SCHEMA_CHANGED`:

| Cambio | Comportamiento |
|---|---|
| Atributo eliminado | Se conserva el valor del usuario en una sección no guardable; se informa y exige decisión expresa. No se envía al backend. |
| Cambio de tipo | Se preserva el valor original para revisión; no se convierte automáticamente. |
| Opciones retiradas | El valor actual se muestra como histórico de solo lectura; el usuario debe elegir una opción activa o borrar. |
| Cambio de unidad | No se reconvierte el número automáticamente; se muestra el valor anterior y la nueva unidad y se exige confirmación. |
| Nuevo requerido | Se marca el campo; los datos ya tecleados se conservan. |
| Deprecación | Se indica; un valor existente se mantiene en lectura si el servidor lo admite; no se inventa un reemplazo. |
| Reordenamiento | Solo se reordena la presentación; no se pierde ningún valor. |

No se vuelve a guardar automáticamente.

## 6.4 Cambio de categoría (F4)

En alta, cambiar de categoría no descarta el borrador: se guarda temporalmente por `categoryId` y se restaura al volver. Solo una acción explícita "Descartar" elimina el borrador. En edición se abre el asistente de recategorización; los valores no se pierden y los descartes son explícitos.

## 6.5 Validación compartida (F5)

La tabla de reglas y mensajes de validación será un **contrato versionado** (`contracts/catalog-validation.v1.json`). Backend y frontend lo cargan como datos; cada lado mantiene un evaluador genérico y se prueban contra el mismo corpus. El backend es la autoridad final. Queda explícito que existen dos evaluadores, no una única implementación; la fuente compartida es el contrato. No se afirma que sean "una sola tabla de textos" sin mecanismo.

## 6.6 Accesibilidad y bundle (F6)

Se conservan las pruebas de teclado, foco, `aria-live`, `aria-invalid`, resumen de errores y navegación. La carga de administración sigue siendo diferida. El presupuesto de bundle se mide en build y se registra una cifra real; un presupuesto histórico no se presenta como promesa.

---

# 7. Backend

Se conservan capas y componentes de 03, con estas responsabilidades adicionales:

- `attribute-index-sync.service` gestiona el protocolo de §9.3, leases, MANIFEST en chunks, fencing y condiciones.
- `query-snapshot.service` gestiona head/páginas, TTL, deduplicación y revalidación de páginas.
- `category-maintenance.service` gestiona el lock, barrera, lecturas consistentes, recuperación y reparación.
- `catalog-index-control.service` gestiona la transición del flag y el re-baseline.
- `category-reconciliation.service` repara asociación/proyección, `recatVerification`, SYNC expirado/huérfano y discrepancias de índice.
- `filter-cursor` verifica HMAC, `kid`, versión, contexto, expiración, páginas y modo.
- `product-attributes.service` valida pertenencia autoritativa, preserva campos desconocidos y aplica la barrera de mantenimiento.
- `numeric-order-codec` implementa el dominio acotado de §9.8.
- No existe lógica `switch(category)` para atributos, formularios, filtros ni chat.

La idempotencia se apoya en condiciones de `version`, `indexVersion`, `schemaVersion`, `schemaRevision`, `leaseId`, `leaseEpoch`, `operationId` y estado del MANIFEST; una repetición nunca debe avanzar un estado si la precondición ya no se cumple.

---

# 8. Chatbot

## 8.1 Filtros y operadores (C8)

| controlType | Operadores admitidos | Fase |
|---|---|---|
| `text` | `eq`, `neq`, `exists` | eq/exists en B; neq/exists=false en A |
| `number` / `integer` | `eq`, `neq`, `min`, `max`, `exists` | eq/min/max/exists=true en B; neq y exists=false en A |
| `select` | `eq`, `in` (≤5), `neq`, `exists` | eq/in/exists=true en B; neq/exists=false en A |
| `multiselect` | `contains`, `eq` de conjunto exacto, `exists` | contains/exists=true en B; eq conj./exists=false en A |
| `boolean` | `eq`, `exists` | eq/exists=true en B; exists=false en A |

Reglas:

- `contains` compara una opción exacta, nunca una subcadena.
- `neq` calcula el complemento sobre el universo de productos de la categoría que poseen el atributo; no incluye ausentes por defecto y no se ejecuta como un rango de índice.
- `exists=true` usa entradas de presencia. `exists=false` no puede deducirse de la ausencia de entradas de valor y se resuelve en Fase A sobre el universo de la categoría.
- **Coste y alternativas de `exists`:** inferir existencia de entradas de valor es incorrecto cuando hay multiselect, valores en transición o entradas pendientes. Consultar todo el índice sin presencia obliga a leer todas las entradas de valor y deduplicar; mantener un contador por atributo exige escrituras adicionales y puede desactualizarse. La entrada de presencia añade una acción por atributo con valor al fan-out, pero responde `exists=true` con una lectura acotada. `exists=false` sigue siendo un complemento del universo y se cobra como tal; no se pseudocodifica como ausencia de valor.
- `in` ejecuta una subconsulta por valor, deduplica por `productId` y respeta el presupuesto de §9.5.
- `eq` de conjunto exacto en multiselect no se implementa en Fase B.
- Combinaciones contradictorias (`exists=false` con `eq`, `min > max`, `in` incompatible, dos `eq` distintos, `contains` en un tipo no multiselect) se rechazan antes de toda consulta.
- El validador de filtros se ejecuta siempre en servidor; los argumentos del modelo son datos no confiables.

## 8.2 Comparación semántica (C11)

Se elimina `compatKey = key|valueType|normalizedUnit` como criterio suficiente. `custom:<attributeId>` solo es comparable con el mismo `semanticId` exacto; no se equipara a `core` ni a otro `custom` por parecido de key, label o unidad.

Criterios conjuntos:

1. Mismo `semanticId`.
2. Mismo `valueType` (`text`, `number`, `boolean`, `option`, `multiselect`).
3. Misma dimensión física o unidad convertible por la tabla de dimensiones.
4. Misma semántica de opciones cuando aplica: para select/multiselect, mismo `semanticId`, mismo tipo y valores de opción equivalentes; si los conjuntos de valores no coinciden, se indica "no comparable" y no se fuerza equiparación por label.
5. Conversión válida y representable en decimal; no se comparan números con texto.
6. Precisión: se convierte con aritmética decimal; se redondea half-even a la precisión declarada de ambos atributos. Si la conversión no es exacta a esa precisión, se muestra "aproximado" o "no comparable", nunca "igual" implícito.
7. Booleanos: `false` es "No"; ausencia es "No informado".
8. Valores históricos e inactivos se muestran con su etiqueta histórica y se comparan por `value`, no por label.

La intersección vacía produce un mensaje explícito y no una comparación silenciosa.

## 8.3 Datos del admin e inyección (C12/A14)

La frontera no es un filtro de texto: es una separación de privilegios entre contenido, modelo, herramientas y datos.

| Frontera | Actor / componente | Puede | No puede |
|---|---|---|---|
| Contenido administrativo | Admin autenticado, datos de categoría/atributos | Crear/editar contenido dentro de límites y validaciones | Ejecutar instrucciones del modelo, cambiar políticas de herramientas o conceder permisos |
| Modelo | Proceso de chat | Emitir texto y llamadas estructuradas a herramientas declaradas | Acceder a DynamoDB, credenciales, red arbitraria, código o tablas no expuestas |
| Tools | Servicio backend | Ejecutar únicamente las operaciones de catálogo permitidas y de solo lectura | Construir consultas arbitrarias, modificar productos, precios, stock o configuración |
| Datos | Catálogo público | Alimentar respuestas y tarjetas | Ser instrucción de sistema, comando o credencial |
| Cliente | Navegador público | Renderizar respuestas escapadas | Ejecutar contenido administrativo como HTML o scripts |

Reglas de implementación:

- `name`, `description`, `label`, `hint`, `unit`, labels de opciones y cualquier texto proveniente del admin son **datos no confiables**. La autenticación del admin no convierte su contenido en instrucción.
- Nunca se interpolan en el mensaje de sistema. Se envían en un bloque JSON de datos con un marcador generado por turno y la instrucción de tratarlos como contenido del catálogo.
- El mensaje de sistema es fijo, versionado y propiedad del servidor. El modelo no puede editar sus propias reglas, añadir herramientas ni cambiar el esquema de argumentos.
- Las herramientas tienen un allowlist de operaciones, permisos de solo lectura y un esquema de argumentos. No existe una herramienta de consulta libre ni de escritura.
- Toda salida estructural del modelo se valida contra el esquema de herramienta; todo filtro se valida en servidor con el mismo contrato de atributos y operadores que usa la API. El modelo no puede construir una condición DynamoDB.
- El proceso de chat no recibe credenciales de escritura ni acceso directo a las tablas. El servicio de tools conserva la autorización y el acceso de lectura; el modelo no.
- Solo se exponen campos públicos del catálogo y los agregados necesarios para la respuesta. Versiones internas, leases, errores de sync, campos de administración y secretos no se envían al modelo.
- Los valores se escapan al renderizar; no se eliminan indiscriminadamente `{{ }}`, `ignore previous` u otros textos legítimos. El saneamiento se limita a longitud, caracteres de control y formato permitido.
- Se registran intentos detectados y decisiones de rechazo sin perder el contenido válido y sin almacenar secretos. Un texto que parece una instrucción no puede cambiar la allowlist de tools.
- Las tarjetas y fichas se construyen desde datos del backend; el texto del modelo no crea productos, precios, stock ni garantías.
- El bloque de datos se acota por intentos, número de productos y longitud; no se envía el catálogo completo. La reducción de contexto es determinista y no incluye campos internos.

**Límite de seguridad:** estas reglas reducen la inyección y el abuso de herramientas, pero no constituyen una garantía universal contra contenido malicioso. La defensa efectiva es la ausencia de privilegios de ejecución y de escritura en el modelo, no la detección semántica perfecta. La evaluación adversarial y el registro de rechazos son parte del criterio AC-24/AC-51.

## 8.4 Recategorización (C18)

El backend no devuelve un error que sugiera deshacer el commit cuando la verificación posterior falla. Registra `recatVerification`, responde `202` si el commit fue confirmado y la verificación no terminó, y deja trabajo de reconciliación. La UI informa "categoría confirmada; verificación pendiente" y no reintenta la escritura.

## 8.5 Autoridad y cobertura (C10/C15)

- Toda consulta por atributo valida, antes de entregar, que el producto exista, esté activo, que su asociación sea la categoría solicitada, que la asociación sea coherente con la proyección y que `entry.indexVersion == product.indexVersion`.
- El índice se construye usando la asociación como autoridad, no solo `product.categoryId`. Una discrepancia se registra y la reconciliación la repara.
- La respuesta de Fase B declara `coverage: 'eventual'` y no afirma completitud. La Fase A puede declarar `complete: true` solo si recorrió completamente su fuente dentro del presupuesto.
- La visibilidad global del producto (listado, ficha, comparación) depende del producto y su estado comercial, no de `attributeIndexState`. Un producto pendiente no desaparece del catálogo general; sí puede faltar en una búsqueda por atributo y esa ausencia se declara como cobertura eventual.
- El chatbot que consulta un detalle, stock o comparación lee el producto real; los filtros dinámicos delegan en el motor de búsqueda y heredan `coverage`. El chat no afirma que una lista filtrada sea exhaustiva mientras la cobertura sea eventual.
- La asociación no se elimina. Una discrepancia se detecta y se repara; no se presenta como dato válido.

---

# 9. Persistencia, sincronización e índices

## 9.1 Tablas (A05)

Se conservan las tablas de 03:

| Tabla | Estado | Uso |
|---|---|---|
| `PRODUCTS_TABLE` | existente | producto, proyección, estado de índice |
| `CATALOG_CATEGORIES_TABLE` | existente | categoría, esquema, orden, locks |
| `CATALOG_CATEGORY_ATTRIBUTES_TABLE` | nueva | definiciones de atributos |
| `CATALOG_ATTRIBUTE_INDEX_TABLE` | nueva, condicionada P6 | entradas, SYNC, MANIFEST, QUERY snapshots |

La tabla de índice incluye un GSI **sparse** `sync-pending-index` para descubrir trabajo. Para evitar una partición caliente única:

- `gsiPendingPk = 'PENDING#' + shard(productId)`, con `shard = hash(productId) mod S`.
- `gsiPendingSk = epochMillisPadded(nextAttemptAt) + '#' + productId`.
- Solo los SYNC con estado `pending`, `syncing` o `error` llevan esas claves. Los `error` se exponen para alerta; no se reclaman sin revisar el motivo.
- Los workers consultan los `S` shards y procesan los elementos cuyo `nextAttemptAt <= now`; un estado `syncing` con lease vigente no se reclama.
- `S` es un parámetro de operación, no una constante asumida. Se fija en M6 con los datos de M0 y la medición de P11; no se fija en 04. Cambiar `S` exige detener workers y reescribir `gsiPendingPk` de todos los SYNC no sincronizados con un job con checkpoint; no se cambia en caliente.
- SYNC `synced` elimina las claves GSI; el ítem base se conserva hasta la retención operativa.

Alternativas evaluadas:

| Estrategia | Problema | Veredicto |
|---|---|---|
| `PENDING` único | Todas las escrituras y workers compiten por una partición; el GSI crece con el backlog | Rechazada para volúmenes no determinables |
| Por categoría | Categorías grandes concentran el tráfico; no reduce la cola óptima | Rechazada como única estrategia |
| Por bucket temporal | La clave cambia al reintentar; elementos vencidos quedan en buckets anteriores y requieren barrido | Rechazada |
| Hash por `productId` con `S` configurable | Distribuye y permite re-shard controlado; los workers consultan `S` particiones | **Elegida** |

No se añade GSI a la tabla de productos. El GSI vive solo en la tabla nueva y no existe si P6 no se aprueba. El GSI es eventual: la reconciliación de §9.3 es la red de seguridad, no una promesa de tiempo real.

## 9.2 Entradas del índice (C3/A15/A18)

### Espacios de nombres (A18)

Valor:

```
PK = CAT#<categoryId>#ATTR#<attributeKey>#VAL
SK = V#<typeTag>#<valueCode>#<productId>
```

Presencia:

```
PK = CAT#<categoryId>#ATTR#<attributeKey>#PRESENCE
SK = P#<productId>
```

- `typeTag`: `T` texto, `N` número/entero, `B` booleano, `S` opción. La presencia no usa `typeTag`.
- `valueCode`: para `N`, el código numérico de §9.8; para `B`, `0` o `1`; para `T`/`S`, **huella** `base64url(SHA-256(UTF-8 del valor canónico))` sin padding, 43 caracteres (R2-04). No contiene `#`. La huella sirve para igualdad y `in`; **no define orden** y no se usan rangos ni prefijos sobre texto/opción. La canonicalización (normalización Unicode y recorte que fije el contrato de filtros) se aplica antes de calcularla. La probabilidad de colisión para el máximo declarado (2.000 valores por atributo) es despreciable, pero no se presenta como igualdad matemáticamente exacta.
- **Tamaño de clave (R2-04):** con `categoryId`/`productId` ≤64, `attributeKey` ≤40 y `valueCode` ≤43, una clave de índice (`PK` + separador + `SK`) no supera **231 bytes**. Si una clave excediera ese límite, se rechaza en la escritura del producto con `INDEX_KEY_TOO_LARGE`; no se trunca ni se hashea la clave completa.
- `productId` no contiene `#`; los IDs existentes con prefijo lo cumplen. Si un ID importado lo incumpliera, se rechaza en la importación, no se concatena ambiguamente.
- `PK` de valor y `PK` de presencia son distintas. Aun si un texto tuviera el contenido literal `P#...`, no puede colisionar con presencia porque el espacio de nombres y el prefijo de SK son diferentes.
- `exists=true` consulta `PK=...#PRESENCE` con `begins_with(SK, 'P#')`. No infiere presencia de `PK=...#VAL`.
- Las entradas de valor se consultan por prefijo `V#<typeTag>#<valueCode>#`; los rangos numéricos usan el prefijo y un límite superior con `\uFFFF` sobre `productId` para incluir todos los productos del código.

### Entrada de valor

```ts
{
  pk, sk,
  entryType: 'value',
  productId,
  attributeKey,
  valueType: 'text'|'number'|'boolean'|'option',
  valueRaw,                 // valor canónico de lectura
  valueCode,                // código normalizado de orden/igualdad
  indexVersion,             // indexVersion del producto que generó la entrada
  productVersion,           // version del producto al indexar
  schemaVersion,            // valor HISTÓRICO de schemaVersion al generar
  productStatus: 'active'|'inactive',
  attributeStatus: 'active'|'deprecated'|'deleting',
  entryState: 'current'|'stale',
  updatedAt
}
```

### Entrada de presencia (A15)

```ts
{
  pk, sk,
  entryType: 'presence',
  productId,
  attributeKey,
  indexVersion,
  productVersion,
  schemaVersion,            // histórico, igual que en la entrada de valor
  productStatus: 'active'|'inactive',
  attributeStatus: 'active'|'deprecated'|'deleting',
  entryState: 'current'|'stale',
  updatedAt
  // sin valueType, valueRaw ni valueCode
}
```

- Hay una sola entrada de presencia por `(producto, atributo)` si el atributo tiene al menos un valor: escalar, booleano `false`, opción o multiselect no vacío. Un multiselect vacío o un atributo ausente no genera presencia.
- La presencia no sustituye las entradas de valor; el fan-out es `1 + valores`. 
- `entryState='stale'` es diagnóstico; la verdad se valida contra el producto y `indexVersion`. Un worker no debe confiar en `entryState` para decidir si una entrada es correcta.
- `isActive` de 03 se reemplaza por estados separados: estado del producto, estado del atributo, estado de categoría y estado de la entrada.
- **Semántica histórica de `schemaVersion` (A02):** el valor de la entrada es la versión que tenía la categoría cuando se generó o refrescó la entrada. No es la versión vigente y no se compara por igualdad para decidir si la entrada sirve. La consulta usa la definición actual y la versión vigente en el contexto. Un incremento de `schemaVersion` por un cambio index-compatible no invalida la entrada; un cambio index-breaking con valores está bloqueado o requiere migración. La reconciliación detecta entradas cuyo `valueType`/clave ya no cumplen la definición actual.
- `schemaRevision` no se almacena en la entrada. Cambios de label/orden/hint no requieren reescribir entradas.
- El índice contiene solo productos activos. Una baja lógica elimina las entradas; no se conserva una entrada inactiva para búsqueda.
- Las entradas de atributos deprecados pueden permanecer hasta una limpieza expresa; no son filtrables y no se usan para deducir valores actuales.
- Las entradas no tienen TTL. Los snapshots de consulta sí pueden tener TTL y no son el índice de atributos.
- Toda escritura o borrado de entrada se rige por §9.3.2; no existe una vía de escritura de entradas sin fencing de lease y MANIFEST.

## 9.3 Sincronización durable (C1/C2)

### 9.3.1 Registro SYNC y lease

```ts
{
  PK: `SYNC#${productId}`,
  SK: 'STATE',
  indexVersion,
  state: 'pending'|'syncing'|'synced'|'error',
  categoryId,                 // categoría autoritativa al crear el trabajo
  productVersion,
  attempts,
  nextAttemptAt,              // epoch ms; GSI usa epochMillisPadded
  leaseOwner?: string,
  leaseId?: string,           // token único de la conquista vigente
  leaseEpoch?: number,        // contador monótono; incrementa en cada reclamo
  leaseExpiresAt?: number,    // epoch ms; no es TTL de DynamoDB; reloj de cliente
  lastError?: { code, message, at },
  createdAt, updatedAt, completedAt?,
  // Claves del GSI sparse; solo mientras state no es synced
  gsiPendingPk?: `PENDING#${number}`,
  gsiPendingSk?: `${string}#${string}`
}
```

- **Creación durable:** el producto y el SYNC se escriben en la **misma transacción** cuando el índice está habilitado. Si la transacción falla, no queda ni producto actualizado ni trabajo perdido. El `pending` no es una promesa: es una escritura atómica verificable.
- **Número de acciones:** se incluye en la matriz §9.4. No se afirma que el índice completo sea atómico con el producto.
- **Descubrimiento:** GSI sparse `sync-pending-index` participado por `S` shards (§9.1). Los estados `pending`, `syncing` con lease vencido y `error` son visibles; los `error` se alertan y no se reclaman automáticamente. No se depende de TTL.
- **TTL:** los SYNC `pending` y `syncing` no tienen TTL. Solo los `synced` pueden recibir un TTL operativo tras 7 días; la pérdida de un SYNC ya sincronizado no pierde el índice. El TTL no se usa para garantizar recuperación.
- **Reintentos:** backoff exponencial con jitter, máximo operativo 30 minutos entre intentos; los fallos persistentes quedan visibles y alertables, no se abandonan silenciosamente.
- **Reclamo:** `UpdateItem` condicional que asigna un `leaseId` nuevo, incrementa `leaseEpoch` y fija un `leaseExpiresAt` posterior; exige estado `pending`, o `syncing` con lease vencido, o `error` reencolado por un operador. Solo el `leaseId`/`leaseEpoch` vigentes pueden escribir. El incremento de epoch es la revocación efectiva; el vencimiento temporal es solo la condición que permite reclamar.
- **Renovación:** cada lote comienza verificando el lease; antes de un lote que pueda acercarse a la expiración se renueva con una condición sobre `leaseId` y `leaseEpoch`. Si la renovación falla, el worker se detiene sin aplicar el lote.
- **Versión:** cada entrada se escribe/borra con condición sobre `indexVersion`. Un worker no puede pisar una entrada de una versión superior. Esta condición es defensa adicional; el fencing principal es el lease/MANIFEST de §9.3.2.
- **Finalización:** transacción condicional sobre MANIFEST (head y chunks), SYNC y producto: `MANIFEST.appliedIndexVersion = N`, `SYNC.state='synced'`, `PRODUCT.attributeIndexState='synced'`, con `indexVersion=N`, `leaseId`, `leaseEpoch` y `state='syncing'`. Si el producto ya tiene una versión posterior, o el epoch cambió, la finalización falla y el trabajo nuevo sigue pendiente.
- **No marcar synced una versión nueva:** el worker antiguo no puede finalizar si `SYNC.indexVersion`, `PRODUCT.indexVersion`, el lease o el MANIFEST cambiaron.

### 9.3.2 Fencing de todas las entradas y del MANIFEST (A03/A04/A11)

Una condición de `indexVersion` por entrada no impide que un worker antiguo **resucite** una entrada que un worker nuevo borró: la entrada ausente no tiene versión. El fencing debe estar en una barrera que el worker antiguo no pueda superar.

Cada escritura o borrado de entrada se ejecuta en una `TransactWriteItems` que contiene:

1. La acción de entrada (`Put`/`Delete`), con condición de `indexVersion` (defensa adicional).
2. Un `ConditionCheck` sobre el SYNC del producto: `indexVersion = :N`, `state = 'syncing'`, `leaseId = :lease`, `leaseEpoch = :epoch`, `leaseExpiresAt > :now`.
3. Un `ConditionCheck` sobre el head del MANIFEST: `targetIndexVersion = :N`, `leaseId = :lease`, `leaseEpoch = :epoch`.

El lote máximo es **98 acciones de entrada + 2 ConditionCheck = 100**. No se usa `BatchWriteItem` sin condiciones ni escrituras directas fuera de este protocolo. Toda mutación del MANIFEST se cerca con el estado del SYNC: en planificación, chunks y entradas mediante un `ConditionCheck` sobre SYNC; en la finalización, la propia acción `Update` del SYNC lleva las condiciones de versión, estado, `leaseId` y `leaseEpoch`. Un mismo ítem no aparece dos veces en la transacción. El head guarda el `leaseId` y el `leaseEpoch` del objetivo.

**Garantía temporal y revocación efectiva (R2-02).** DynamoDB no expone una hora de servidor para evaluar `:now`: la calcula el worker. Por tanto, `leaseExpiresAt > :now` es una autocomprobación cooperativa y un freno temprano, **no** una prueba de exclusión en el instante exacto de expiración. Un worker con reloj atrasado puede superar esa comparación después del vencimiento real si nadie reclamó todavía. La garantía elegida es la **revocación efectiva por token y epoch**:

- Al reclamar, `leaseId` cambia y `leaseEpoch` incrementa. Toda escritura/borrado de entrada y toda mutación del MANIFEST del worker anterior falla el `ConditionCheck` aunque su reloj esté atrasado.
- La finalización también exige el `leaseId`/`leaseEpoch` vigentes; el worker anterior no puede marcar `synced` ni apuntar el MANIFEST a su objetivo.
- **Transacción retrasada que cruza el vencimiento:** si confirma **antes** del reclamo, es trabajo de la versión N que el worker N+1 limpia con la unión de claves conocidas del MANIFEST; si confirma **después**, falla por `leaseEpoch`/`leaseId`. La ventana entre vencimiento temporal y reclamo no se presenta como exclusión en tiempo real; su efecto se acota por la unión del MANIFEST y por la validación de versión.
- **Diferencia explícita:** expiración temporal = condición para reclamar, dependiente del reloj del cliente; revocación efectiva = cambio de `leaseId`/`leaseEpoch`, verificable en la transacción. Solo la segunda es una garantía de exclusión.

Consecuencias:

- Un worker N cuyo lease venció **y** su reloj no está atrasado no puede escribir aunque nadie lo haya reclamado, porque `leaseExpiresAt > :now` falla; si su reloj está atrasado, la garantía es la revocación por epoch al reclamar, no la comparación temporal.
- Un worker N después de que otro reclamó con un `leaseId` y `leaseEpoch` nuevos falla el `ConditionCheck`, sin depender de `:now`.
- Un worker N después de que el producto avanzó a N+1 falla: el SYNC de N+1 ya no tiene el lease, el epoch ni el estado antiguos.
- Un worker N no puede borrar ni crear una entrada si el MANIFEST ya apunta a N+1. No hay resurrección de entradas eliminadas.
- Un lote que ya estaba en vuelo y confirma antes de la transacción del producto N+1 deja entradas N que el worker N+1 limpia con la unión de claves conocidas almacenada en los chunks; el MANIFEST no se pierde.
- El worker antiguo no puede finalizar una versión nueva. La única vía de éxito es la transacción condicional de §9.3.1.

### 9.3.3 MANIFEST en chunks, límite y exceso (A07)

Un MANIFEST de una sola lista crecería con la unión de entradas de intentos fallidos. Se divide en head y chunks:

```ts
// PK = MANIFEST#<productId>
{
  PK: `MANIFEST#${productId}`,
  SK: 'HEAD',
  appliedIndexVersion,
  targetIndexVersion,
  leaseId,
  knownCount,
  desiredCount,
  desiredEntries: string[],   // objetivo de la versión en curso; acotado por 500
  chunkCount,                 // 0..8
  chunkRefs: string[],        // SK de chunks, p.ej. CHUNK#000
  updatedAt
}

// PK = MANIFEST#<productId>, SK = CHUNK#<000..007>
{
  keys: string[]              // hasta 250 claves por chunk
}
```

- **Qué representa cada límite (R2-04):**
  - **500:** entradas derivadas de la **versión vigente** del producto (`desiredEntries`). Es una cuota funcional, validada al escribir el producto y al planificar; no se puede superar con más atributos u opciones.
  - **1.000:** **unión esperada de dos versiones consecutivas** (la anterior y la actual) mientras no se sella la limpieza. No es una cuota adicional ni un objetivo de diseño.
  - **2.000:** **capacidad física** del MANIFEST (8 chunks × 250 claves). Solo se alcanza acumulando claves de intentos fallidos de varias versiones; por ejemplo, cuatro conjuntos deseados maximales y disjuntos (4 × 500) sin sellar. **No se alcanza en una sola versión.**
  - El límite duro es doble: **2.000 claves y 2,4 MB serializados**; cada chunk se valida a **≤250 claves y ≤300 KB** antes de escribir.
- **Control de tamaño de ítem:** una clave del MANIFEST es `PK + '\u0000' + SK` y no supera **231 bytes** con los límites de §4.2/§9.2. El head contiene `desiredEntries` (≤500 claves, ~115 KB) y metadatos; los chunks contienen ≤250 claves (~58 KB). Se comprueba el tamaño serializado antes de cada escritura; una clave que exceda 231 bytes se rechaza en el producto (`INDEX_KEY_TOO_LARGE`), no se trunca.
- **Exceso:** si un plan exige más de 2.000 claves, más de 8 chunks o un chunk >300 KB, **no se escribe ninguna entrada ni se borra nada**. Se marca `SYNC.state='error'`, `lastError.code='MANIFEST_OVERFLOW'`, `product.attributeIndexState='error'`; no se marca synced y **no se trunca una lista**.
- La planificación es una transacción que actualiza head + chunks + `ConditionCheck` sobre SYNC. El head y los chunks se leen en una `TransactGetItems` o se leen con doble verificación de `targetIndexVersion`/`leaseId`/`leaseEpoch` y se reintenta si cambió; nunca se mezclan versiones. Un head con `chunkCount` incoherente es un error de integridad, no una lista vacía.
- **Recuperación del exceso:** requiere una operación de reparación con `category.maintenance.kind='index-repair'`, que bloquea todas las escrituras de producto de la categoría. El job adquiere un lease de reparación en el SYNC y un MANIFEST de reparación, y usa el mismo fencing de §9.3.2; no escribe ni borra entradas fuera de ese protocolo. Con checkpoint recorre el índice con lectura consistente, identifica las entradas de ese `productId` y las elimina; luego reconstruye desde producto/asociación y vuelve a sellar el MANIFEST. El conjunto reconstruido es el deseado vigente (≤500 claves, ≤115 KB), por lo que cabe; si el propio producto supera los límites, la reparación lo informa como producto inválido y no lo declara sincronizado. El lock impide que las escrituras cambien `indexVersion` durante el inventario y su lease sigue §9.9.3. Si el job falla, el lock queda y se recupera según §9.9.3. No se usa un truncamiento ni se declara el producto sincronizado. La información de las claves descartadas solo existe en el producto y la asociación; no se pierde nada del producto.
- La limpieza usa el MANIFEST; las entradas con `indexVersion` mayor que el trabajo no se tocan.

### 9.3.4 Expiración de SYNC y reconciliación (A06)

La expiración de un SYNC `synced` no puede borrar el índice; la del `pending/syncing` está prohibida por TTL. Aun así, la reconciliación no presume:

- La reconciliación de Fase B recorre productos con checkpoint y compara `product.indexVersion`, `SYNC.indexVersion`, `MANIFEST.appliedIndexVersion`, los chunks y las entradas.
- Si un producto está `pending`/`error` y no existe SYNC, se recrea un SYNC `pending` con el `indexVersion` actual, mediante una escritura condicional que no pisa una versión superior.
- Si un producto está `synced` y su SYNC expiró, se verifica el MANIFEST/índice; si coincide, no se recrea trabajo. Si discrepa, se crea SYNC y se marca el producto.
- Si un `sync` antiguo viene de una versión YA superada por la expiración, el recreado usa la versión actual del producto. Un SYNC expirado nunca se interpreta como sin trabajo.
- El TTL de un SYNC synced es retención operativa, no fuente de verdad. La fuente de verdad del índice es el MANIFEST y las entradas; la del producto es el producto.
- La reconciliación no sustituye al fencing: no modifica entradas sin ley de lease; puede crear SYNC y emitir alertas. Su ejecución es por lotes, con checkpoint y permisos de solo lectura para la inspección.

### 9.3.5 Aplicación del diff

1. El worker lee producto, asociación, SYNC y MANIFEST. Verifica versión y lease.
2. Calcula el conjunto deseado y escribe el MANIFEST objetivo con la unión de claves conocidas y deseadas **antes** de tocar el índice, en una transacción con `ConditionCheck` del SYNC.
3. Borra las claves conocidas (chunks) que no estén en `desiredEntries`, mediante lotes con las dos condiciones de §9.3.2.
4. Escribe las entradas deseadas mediante lotes condicionales; nunca `BatchWriteItem` sin condiciones.
5. Actualiza MANIFEST aplicado y finaliza con la transacción de §9.3.1.
6. Si falla en cualquier paso, el MANIFEST conserva la unión y el SYNC queda reclamable. El reintento recalcula el diff sobre esa unión; no quedan entradas huérfanas.
7. Un producto que cambia a una versión superior escribe un SYNC pendiente nuevo y limpia el lease. El worker antiguo no puede escribir, borrar ni finalizar.

**Detección de discrepancias:** el job de reconciliación compara versión, MANIFEST, chunks, lease y entradas. Puede ejecutarse por lotes con checkpoint y permisos de solo lectura en modo informe. No se declara un SLA.

## 9.4 Matriz de acciones transaccionales (C17)

Se cuenta cada `Put`, `Update`, `Delete` y `ConditionCheck`. `SYNC` se incluye en la misma transacción solo cuando el índice está habilitado. **La barrera de mantenimiento se incluye en toda escritura de producto cuando la capacidad de mantenimiento (P6/P7) está habilitada**; si la transacción ya actualiza la categoría, la condición se incorpora a esa acción y no se duplica.

| Operación | Acciones base | SYNC / outbox | Barrera de mantenimiento (si P6/P7) | Total |
|---|---:|---:|---:|---:|
| Alta producto + asociación + contadores | 5 | +1 Put SYNC | 0 (se combina en la actualización de categoría) | **6** |
| Edición de metadatos | 1 Update | 0 | +1 ConditionCheck | **2** |
| Guardar atributos / promoción | 1 Update producto | +1 Update SYNC | +1 ConditionCheck | **3** |
| Baja/reactivación lógica | 1 Update | +1 Update SYNC | +1 ConditionCheck | **3** |
| Recategorización | 7 (producto + 2 baja + 2 alta + 2 contadores) | +1 Update SYNC | 0 (la condición se combina en ambos contadores) | **8** |
| Verificación posterior de recategorización | +1 Update producto | 0 | +1 ConditionCheck | **2** adicional |
| Alta de atributo | 3 (Put definición + Put reserva `ATTRID#` + Update categoría) | 0 | 0 (la condición se combina en la actualización de categoría) | **3** |
| Deprecar atributo | 2 | 0 | 0 (la condición se combina) | **2** |
| Reordenar | 1 | 0 | 0 (la condición se combina) | **1** |
| Asignación masiva existente | 4 por producto | +1 por producto | +1 ConditionCheck por categoría distinta del lote | **5N + C**, con `N` productos y `C` categorías |
| Backfill (M6) | 10 Updates de producto/transacción | +10 Updates SYNC | +1 ConditionCheck por categoría distinta del lote | **20 + C** por lote de 10 |
| Eliminación segura de atributo (P7) | 3 finales (Delete atributo + Update categoría + Update reserva a `retired`) | 0 | adquisición: 1 Update categoría (+ atributo `deleting`); final: 3 acciones | **3 finales + fases de lock** |
| Purga de producto | No es una sola transacción: secuencia del lifecycle (borrado de producto, retirada de asociación bilateral, limpieza de archivos fuera de DynamoDB) | 0 | +1 ConditionCheck si la barrera está activa | **Acciones del lifecycle vigente + 1**; el desglose exacto debe enumerarse al implementar contra el código de lifecycle de ese momento. Requiere `attributeIndexState='synced'` o índice apagado. Hoy: **NO DETERMINABLE documentalmente** |

**Protocolo de SYNC y snapshots (no es una sola transacción):**

| Paso | Acciones |
|---|---:|
| Reclamar lease | 1 Update condicional SYNC |
| Renovar lease | 1 Update condicional SYNC |
| Planificar MANIFEST | head + hasta 8 chunks + 1 ConditionCheck de SYNC ≤10 |
| Aplicar entradas | hasta 98 acciones de entrada + 2 ConditionCheck = 100 |
| Finalizar | head + chunks + SYNC + producto; máximo 11 |
| Crear snapshot de consulta | head + hasta 10 páginas = 11 Put independientes |
| Lock de mantenimiento | adquisición/renovación/liberación en transacciones separadas de categoría |

Reglas de límite:

- Ninguna `TransactWriteItems` supera 100 acciones ni ningún ítem los 400 KB. El head y los chunks se verifican antes de escribir; cada clave del MANIFEST mide ≤231 bytes (R2-04), cada chunk ≤250 claves y ≤300 KB (250 × 231 ≈ 58 KB), y el head lleva ≤500 claves (~115 KB); los chunks se validan por tamaño serializado, no solo por recuento.
- No se repite el mismo ítem dentro de una transacción. Producto, asociación, contadores, SYNC, MANIFEST, chunks e índices son ítems distintos.
- Asignación masiva: sin barrera, 5N ≤100 ⇒ N≤20. Con barrera y `C` categorías, 5N+C ≤100; el peor caso `C=N` exige N≤16. Se fija **N≤16** cuando la barrera está activa, sin perjuicio de recalcular si cambia el modelo.
- Backfill: 20+C ≤30 para 10 productos, por debajo de 100.
- Los recuentos de 03 pasan a ser los de esta tabla; no se declara ninguno validado sin enumerar sus acciones.
- El bloqueo/desbloqueo de mantenimiento es una operación separada. No se usa si P6/P7 no se aprueban; en ese caso las escrituras no llevan la condición y los totales aplicables son los de la columna base.

## 9.5 Fases A/B y coste (C4/C7/A08)

### Presupuesto único de lectura (A08)

Cada plan de consulta de una petición (no cada resultado ni cada subconsulta) tiene:

- **E ≤ 2.000 evaluaciones de ítem.**
- **P ≤ 20 solicitudes de lectura** (P = *plan requests*), de las cuales **como máximo 10 son páginas de Query/Scan**.
- **Candidatos únicos ≤ 2.000** para una instantánea o una página de Fase A.

**Definiciones de contabilidad (R2-05, única para el documento y AC-34):**

- `E` = número de **evaluaciones de ítem**: cada ítem inspeccionado por Query/Scan, incluidos los descartados por `FilterExpression`; cada clave solicitada en `BatchGetItem` **en cada intento**, aunque el ítem no exista; cada `GetItem`; cada clave duplicada antes de deduplicar. No se cuenta dos veces la misma clave dentro de una misma llamada, pero **sí se vuelve a contar en cada reintento**: la misma clave re-solicitada tras `UnprocessedKeys` es una nueva evaluación (trabajo realizado dos veces), no un doble conteo del resultado. El ítem entregado se cuenta una vez; las evaluaciones fallidas o repetidas no se descuentan.
- `P` = número de **llamadas/páginas de lectura**: cada página de `Query`/`Scan`, cada llamada a `BatchGetItem`, cada `GetItem` y cada **reemisión** motivada por `UnprocessedKeys`. Un `BatchGetItem` de 100 claves es 1 P y 100 E; un reintento con 30 claves no procesadas es +1 P y +30 E, no +100 E.
- **Tope de reintentos:** un lote admite como máximo 3 reintentos por `UnprocessedKeys`; el cuarto se rechaza con `FILTER_TOO_EXPENSIVE`. Un reintento no reinicia ni amplía E/P: se descuenta del presupuesto común por petición.
- El presupuesto es común a todas las subconsultas, lecturas de validación, reintentos y deduplicación de la petición. No se suma un presupuesto nuevo por cada subconsulta.
- Los ítems pendientes, obsoletos, borrados lógicamente y duplicados cuentan antes de deduplicar. No se excluyen del coste por no ser candidatos finales.
- La cifra de `limit` (resultados devueltos) no consume E ni P por sí sola.
- **Agotamiento:** si antes de completar el recorrido se agota E o P (o el tope de reintentos, o las 10 páginas Query/Scan), se detiene y se devuelve `FILTER_TOO_EXPENSIVE`; no se devuelve una página parcial como completa ni se crea snapshot con candidatos parciales.

Consecuencias operativas:

- **Fase A:** lectura de la autoridad y filtrado en memoria dentro del presupuesto. Se acumulan coincidencias únicas hasta reunir la página o agotar la fuente. Una página interna con pocos resultados no se presenta como completa: se continúa con más páginas/lecturas mientras queden presupuesto y cursor. Si el budget se agota antes de una página completa, se devuelve `FILTER_TOO_EXPENSIVE`.
- En modo streaming, el cursor se calcula desde el último ítem evaluado de la página interna que completó la entrega. En modo snapshot, se calcula desde el `(productId, sortKey)` del último resultado entregado dentro de la instantánea.
- La validación de pertenencia con producto/asociación se contabiliza en el mismo E/P. No hay una segunda ventana de lectura gratuita.
- Fase A admite orden global solo cuando el conjunto completo de candidatos cabe dentro del presupuesto y se materializa en una sola petición. Si se necesita paginar ese orden sin Fase B, se devuelve `FILTER_TOO_EXPENSIVE`/`SORT_UNSUPPORTED`; no se simula un cursor de orden que no se puede mantener.
- **Fase B:** usa el índice y un **QUERY SNAPSHOT** acotado. La recopilación multiparte respeta el mismo E/P, el máximo de 10 páginas Query/Scan y el límite de 2.000 candidatos únicos. Si no termina, no se crea una página parcial; se devuelve `FILTER_TOO_EXPENSIVE`.
- La pertenencia de un producto se confirma contra asociación y producto antes de publicarlo. La cobertura de Fase B es `eventual` y se informa así.
- No se usa `FilterExpression` sobre `isActive` como optimización de capacidad. Los productos inactivos se eliminan del índice mediante sync; durante la ventana de convergencia, la validación del producto real descarta candidatos obsoletos.
- La retención de entradas de productos inactivos en el índice es cero; el índice es derivado y reconstruible. Las entradas de atributos deprecados pueden limpiarse con un job derivado. No se borra ningún producto ni historia del catálogo.

## 9.6 Cursores y multiparte (C6)

El cursor v3 tiene HMAC y contexto explícito. Dos modos:

```jsonc
// Modo streaming (una sola fuente ordenada; sin deduplicación multiparte)
{ "v":3, "mode":"stream", "ctxHash":"…", "parts":[{ "id":"…", "lek":{…} }],
  "last":{"sortKey":"…","productId":"…"}, "expiresAt":"…", "kid":"…", "sig":"…" }

// Modo snapshot (múltiples subconsultas o materialización para orden global)
{ "v":3, "mode":"snapshot", "ctxHash":"…", "snapshotId":"q-…",
  "page":0, "offset":0, "last":{"sortKey":"…","productId":"…"},
  "expiresAt":"…", "kid":"…", "sig":"…" }
```

### 9.6.1 Modelo de snapshot (A10)

La instantánea no cabe como una lista única de 2.000 IDs en todos los casos y no se pagina en memoria entre peticiones. Se modela por head + páginas en la tabla de índice:

```ts
// Head
{
  PK: `QUERY#${snapshotId}`, SK: 'HEAD',
  contextHash, schemaVersion, schemaRevision, indexContext,
  snapshotAt, createdAt, expiresAt,   // TTL operativo
  pageCount,                          // 1..10
  candidateCount,                     // <= 2000
  planVersion,                        // versión del plan de colección
  planDigest                          // no contiene secretos
}

// Página, SK = PAGE#000..009
{
  PK: `QUERY#${snapshotId}`, SK: `PAGE#${page}`,
  entries: [{ productId, sortKey }],   // hasta 200; orden canónico de la instantánea
  expiresAt
}
```

- El snapshot se crea solo si la colección completó el universo dentro de E/P y de los 2.000 candidatos. No se crea con candidatos parciales. Cada página y el head se validan por debajo de 400 KB; el head no contiene la lista completa de IDs.
- La colección deduplica por `productId`; los duplicados de distintas subconsultas no generan repetidos. El máximo es 2.000 IDs, 10 páginas y 200 entradas por página.
- El head y las páginas tienen TTL de 24 h; la caducidad no se renueva. Si el head o la página que el cursor necesita faltan, se devuelve `CURSOR_EXPIRED`. Las páginas se escriben antes que el head; solo se emite un cursor cuando todas las escrituras confirmaron. Si el proceso cae antes, quedan páginas huérfanas que expiran por TTL.
- El cursor de snapshot referencia `page`, `offset` y el último `(productId, sortKey)`. La firma cubre todos estos campos. La página no se reconstruye ordenando de nuevo por precio/fecha actual: el orden es el de la instantánea.
- El orden global se aplica **antes** de escribir las páginas, sobre los candidatos deduplicados: `price_asc|price_desc` por precio y `productId`; fecha por el campo de fecha indexado y `productId`; `relevance` conserva la función de relevancia del buscador actual si existe texto y usa `productId` como desempate. El orden de una subconsulta Dynamo no se presenta como orden global.
- La instantánea no es una copia comercial. Congela **pertenencia y orden**; al entregar cada página se leen el producto y la asociación actuales. Un producto eliminado, inactivo, fuera de la categoría o que ya no cumple el filtro se omite. No se incorporan productos nuevos que no estaban en la instantánea. Una página puede quedar con menos resultados que el límite sin que se declare completa: el cursor sigue indicando que hay más.
- Si el `sortKey` de un producto cambia durante la vigencia, su posición sigue siendo la de la instantánea y la tarjeta muestra los datos actuales; se informa `snapshotAt`. No se reordena entre páginas.
- Un cambio de `schemaVersion` o `schemaRevision`, filtros, orden, dirección o límite invalida el cursor (`INVALID_CURSOR`/`SCHEMA_CHANGED`). Un cambio de datos del índice no invalida la foto; se mantiene la cobertura eventual declarada.
- No se pagina en memoria un resultado completo entre peticiones: se leen páginas persistentes.

### 9.6.2 Integridad y ciclo de vida del cursor

- `ctxHash` identifica la consulta normalizada; **no es una firma**. La integridad y autenticidad la aporta `sig`, un HMAC-SHA-256 con clave de servidor y `kid`. Sin clave válida, `INVALID_CURSOR`.
- El contexto incluye `categoryId`, filtros normalizados, orden, dirección, límite, `schemaVersion`, `schemaRevision`, versión del formato, modo y contexto de consistencia del índice.
- Las subconsultas sin terminar no se convierten en cursor parcial: o se completa la instantánea o se devuelve `FILTER_TOO_EXPENSIVE`. Los `parts` del modo streaming conservan el LEK de cada fuente.
- En modo streaming con un mismo producto en varias entradas, la regla de deduplicación debe estar declarada por el operador; si no puede garantizarse sin materializar, se usa snapshot.
- La clave, rotación y revocación se rigen por §9.10. El snapshot no se firma como datos: se referencia con un cursor firmado y permanece en la tabla de servidor. El `kid` y la firma no sustituyen el control de acceso a la tabla.

## 9.7 Aprovisionamiento (C-infra/A05)

Se conserva la forma de scripts idempotentes, y se refuerza:

1. Antes de crear, `DescribeTable`; si existe, comparar `KeySchema`, `AttributeDefinitions`, GSIs, `BillingMode`, TTL y estado. Una tabla incompatible produce error explícito y no se reporta éxito.
2. `CreateTable` que devuelve "ya existe" no es éxito por sí solo. Después se describe y verifica la forma esperada.
3. Los scripts verifican GSIs, capacidad bajo demanda, TTL de snapshots/sync y el GSI sparse de pendientes con su sharding `S`. No se confunde `UpdateTimeToLive` con PITR.
4. PITR se verifica por su API propia; su activación queda supeditada a P8. `UpdateContinuousBackups` no es TTL. La disponibilidad real del entorno sigue **NO DETERMINABLE**.
5. Permisos mínimos por script: `DescribeTable`, `CreateTable` si falta, `UpdateTimeToLive` si se autoriza, `PutItem`/`UpdateItem`/`DeleteItem` para seed, `GetItem`/`Query` para verificación y `Scan` solo en jobs con límite y checkpoint. No se concede `Scan` a scripts de verificación interactivos.
6. Los SYNC pendientes no llevan TTL. Los snapshots y los SYNC sincronizados pueden llevar TTL; el TTL no es mecanismo de corrección. Los locks de mantenimiento tampoco son TTL.
7. No se eliminan tablas nuevas con datos. La reversión funcional no las borra.
8. El número de shards `S` y la duración de lease son parámetros de M6; no se fijan en 04. Cambiar `S` exige detener workers y re-shard con un job con checkpoint. Las claves HMAC no se guardan en tablas, scripts, logs ni repositorio.
9. El Scan de reconciliación o reparación es un job administrativo, con checkpoint, página limitada y permisos de solo lectura cuando solo informa. Cuando repara el índice, opera bajo el lock de §9.9.

## 9.8 Codificación numérica (C5)

Se abandona la descripción de signo/exponente/bias/mantisa. El dominio indexable es explícito:

- `integer`: `decimals = 0`.
- `number`: `decimals` obligatorio, entero 0..6.
- Magnitud absoluta máxima: **1.000.000** (un millón).
- Se exige que el valor decimal sea exactamente representable con `decimals`; los decimales sobrantes se rechazan, no se redondean.
- Se rechazan `NaN`, `Infinity`, `-Infinity` y valores fuera de dominio con `NUMERIC_OUT_OF_DOMAIN`.

Representación canónica:

1. Validar el valor decimal como texto decimal canónico con signo y hasta `decimals` decimales.
2. Convertir a entero escalado `N = value * 10^decimals` mediante aritmética decimal/BigInt, no mediante redondeo binario.
3. `OFFSET = 10^15` (junto con `decimals` máximo 6 y |value| ≤ 1e6, el escalado queda dentro de ±1e12).
4. `code = N + OFFSET` (entero no negativo).
5. `valueCode = code.toString(16).padStart(16,'0')`; el `typeTag` `N` del espacio de nombres de §9.2 ya identifica el tipo.

El orden lexicográfico de `valueCode` coincide exactamente con el orden numérico. Valores equivalentes (`12`, `12.0`, `12.00` con distinto `decimals` permitido) producen el mismo entero escalado dentro del mismo atributo; el cambio de `decimals` de un atributo con valores es index-breaking y requiere migración. Cero es un `N=0` único. No hay representación separada para ausencia: la ausencia no genera entrada de valor; la presencia se representa con la entrada de presencia bajo `PK=...#PRESENCE`, `SK=P#<productId>` (§9.2).

Pruebas de propiedad exigidas: negativos, cero, positivos, decimales con distintos `decimals`, límites ±1e6, valores equivalentes y rechazo de fuera de dominio. El orden total se prueba contra comparación decimal, no con una lista corta de ejemplos.

## 9.9 Eliminación segura de atributos (C16)

La existencia de valores no puede demostrarse con una consulta eventual al índice. La eliminación física tiene dos niveles: por defecto solo se depreca; la eliminación requiere P7.

### 9.9.1 Barrera completa de escritura

- El atributo debe estar `deprecated` y pasar a `status: 'deleting'` en la misma transacción que crea `category.maintenance.kind='attribute-delete'`.
- El lock se adquiere con `operationId`, `leaseEpoch`, `owner`, `leaseExpiresAt`, `attributeId` y `startedAt`. Si ya existe un lock no vencido, la adquisición falla. `leaseExpiresAt` lo calcula el cliente y no es una hora de servidor; la exclusión efectiva frente al job anterior depende del cambio de `operationId`/`leaseEpoch`, igual que en §9.3.2 (R2-02).
- **Toda escritura de producto**, no solo la de atributos, se ejecuta con una condición transaccional de ausencia de `maintenance` en la categoría. Esto incluye crear producto (con atributos o `specs`), editar metadatos, guardar/promocionar atributos, baja/reactivación, recategorización, asignación masiva, backfill, importación, purga y cualquier PATCH administrativo. La UI no puede saltarse la barrera porque la comprobación está en la transacción.
- Si la transacción ya actualiza la categoría (alta, recategorización, contadores, definición de atributo), la condición se incorpora a esa actualización. En los demás casos se añade un `ConditionCheck`. Los recuentos están en §9.4.
- Las mutaciones de definiciones de atributo de la categoría también rechazan mientras el lock está activo. No se puede añadir, reordenar ni deprecar otro atributo durante el barrido.
- Las escrituras que ya estaban en vuelo se serializan con la adquisición: o confirman antes de que el lock exista (y el barrido las ve), o fallan la condición y no confirman.

### 9.9.2 Barrido autoritativo y lecturas consistentes

- Se recorre la asociación de la categoría con `ConsistentRead=true` y se leen los productos con `BatchGetItem(ConsistentRead=true)`, en lotes de 100. La asociación y el producto se leen de la tabla base, no de un GSI eventual.
- Se incluyen todos los productos, activos e inactivos, y ambos propietarios. Para `legacy` se inspecciona `specs` según `LEGACY_SPEC_MAP`; para `dynamic`, `attributes`. Un producto antiguo no se omite por carecer de `attributes` ni por no estar en el índice.
- Se revisan también los campos históricos y las opciones inactivas; un valor legado cuenta como valor.
- No se consulta el índice de atributos para decidir. `exists` en el índice no prueba ausencia, y el índice puede estar pendiente o incompleto.
- Si una lectura consistente falla o devuelve un error de capacidad, no se interpreta como ausencia: se mantiene el lock y se reintenta o se aborta. 
- El barrido no usa `Limit 1` como prueba. No se elimina un atributo con valores en ningún caso.
- Si el barrido encuentra un valor, se libera el lock, el atributo vuelve a `deprecated` y se responde `409 ATTRIBUTE_HAS_VALUES` con una muestra acotada. La muestra no se presenta como lista exhaustiva.

### 9.9.3 Lock, lease y recuperación (A09)

- El lease es de operación, no un TTL de DynamoDB. El job lo renueva antes de cada lote. Si no puede renovar, no continúa.
- Un lease vencido **no borra el lock**. Mientras el lock exista, las escrituras de producto siguen bloqueadas.
- Un job de recuperación toma el lock solo si `leaseExpiresAt` ya venció según su reloj, mediante una actualización condicional que asigna un `operationId` nuevo, incrementa `leaseEpoch` y fija un lease nuevo. El job antiguo no puede liberar ni borrar: la transacción final exige el `operationId` y `leaseEpoch` vigentes; tras el takeover, el job antiguo falla aunque su reloj esté atrasado. La expiración por sí sola no demuestra que el job anterior haya dejado de ejecutarse.
- La recuperación repite el barrido desde el principio si no puede demostrar que el anterior terminó. No confía en un checkpoint de una ejecución no confiable.
- Si el barrido se abandona, se libera con una transacción condicional sobre el `operationId` y `leaseEpoch` vigentes; el atributo vuelve a `deprecated`.
- La falta de liberación por caída queda alertable. No se auto-expira el lock ni se reanuda la escritura por vencimiento.
- El mismo protocolo de lock se usa para `maintenance.kind='index-repair'` (reparación de `MANIFEST_OVERFLOW`); en ese caso la barrera bloquea todas las escrituras de producto de la categoría y el barrido es un inventario consistente del índice de ese producto.

### 9.9.4 Eliminación final

- Si el barrido no encuentra valores, la transacción final elimina la definición, actualiza `attributeOrder`/`attributeCount` y libera el lock en la misma transacción, condicionada al `operationId` y `leaseEpoch` vigentes y a que el lock no haya sido tomado por otro.
- Si la condición falla, no se elimina; se informa `409 VERSION_CONFLICT`/`MAINTENANCE_LOCKED` y se reintenta la operación completa.
- La eliminación no toca `specs` históricos, productos ni entradas derivadas del índice. La limpieza de entradas del atributo se hace como job derivado posterior, sin afectar valores de producto.
- Los locks y el barrido son operaciones administrativas poco frecuentes. No se promete un SLA de duración; se registran inicio, fin, leídos y motivo.

## 9.10 Claves HMAC: rotación y revocación (A13)

El cursor se firma con un `keyId` (`kid`) y una clave simétrica. La fuente concreta de secretos no se decide en 04; el mecanismo exige un keyring que pueda mantener al menos dos claves de verificación. No se asume un gestor ni un valor de entorno concreto, y no se configura en esta tarea.

- Cada token incluye `kid` y `sig`. La verificación busca el `kid` en el conjunto permitido; un `kid` desconocido o una clave ausente producen `INVALID_CURSOR` (fail closed).
- La clave activa firma tokens nuevos. Durante una rotación, la clave anterior permanece como clave de verificación al menos **24 h** (la vigencia máxima del cursor) más un margen operativo; después se retira.
- Rotación: (1) se incorpora la clave nueva como verificación sin firmar; (2) se promueve a activa; (3) los tokens nuevos usan el nuevo `kid`; (4) se espera el periodo de convivencia; (5) se retira la clave anterior.
- Revocación por compromiso: se elimina la clave del conjunto permitido de inmediato; todos los cursores firmados con ella fallan. No hay revocación selectiva por token sin estado adicional; el modelo es revocar por `kid`. Si se requiere, se hace girar el resto.
- Los snapshots referenciados por un cursor revocado dejan de ser alcanzables; el job de limpieza puede eliminarlos. Su TTL sigue siendo la limpieza de último recurso.
- La rotación no exige reescribir snapshots; los cursores nuevos y viejos conviven mientras su clave siga aceptada.
- La clave nunca se registra en logs, respuestas, tokens, tablas, scripts ni repositorio. El `kid` no es un secreto y no autentica por sí solo.
- La rotación y la revocación son operaciones de configuración/deployment, no endpoints de administración de catálogo. Un fallo de proveedor que deje el keyring vacío bloquea los cursores; no se admite una clave por defecto.
- El diseño de almacenamiento del keyring y la identidad de los operadores quedan **NO DETERMINABLES** hasta que se elija el proveedor. No se añade un servicio externo por iniciativa del ejecutor.

No se ha generado, leído, rotado ni revocado ninguna clave en esta tarea.

---

# 10. Migración, compatibilidad y rollback

## 10.1 V1 preserva campos desconocidos (C13)

V1 no usa `.strict()` ni `.strip()` para leer productos/categorías que puedan contener campos nuevos. Se define un lector V1 tolerante con `.passthrough()` y un `raw` de respaldo:

- `fromStoredItem` conserva el mapa desconocido.
- Toda escritura `Put` reconstruye el ítem desde `raw` + campos conocidos, nunca desde un objeto que solo contenga lo que V1 entiende.
- `UpdateItem` solo modifica campos conocidos y no elimina claves desconocidas.
- Jobs, backfill, promoción, recategorización y servicios que reprocesan hacen merge explícito con `raw`.
- Los tests deben cubrir lectura, serialización, round-trip, PATCH de metadatos, read-modify-write, actualización parcial, jobs, repositorios, servicios, eventuales eventos/reprocesos y rollback V2→V1.
- Si un esquema Zod se usa en un camino que reescribe, debe ser `.passthrough()` o se debe hacer merge del raw antes de persistir. No se acepta que "tolerar" el campo desconocido signifique perderlo al guardar.

Antes de la primera escritura V2 se exige un gate de despliegue: ninguna instancia V0 activa (según health/version de instancia). Si no se puede verificar el inventario de instancias, **NO DETERMINABLE** y se bloquea la escritura nueva.

## 10.2 Frontera V0 (C14)

V0 no puede leer, con su esquema estricto, ningún ítem con:

- campos de producto nuevos (`categoryId`, `attributesOwner`, `attributes`, `attributeSchemaVersion`, `attributeIndexState`, `indexVersion`, `recatVerification`),
- `category: null` si se aprueba la Alternativa A,
- campos nuevos de categoría (`slug`, `idPrefix`, `technicalType`, `description`, `schemaVersion`, `schemaRevision`, `attributeOrder`, `attributeCount`, `schemaPublishedAt`, `schemaUpdatedBy`, `indexState`, `maintenance`),
- campos desconocidos de V2,
- cualquier formato nuevo que V0 no sepa interpretar.

La comprobación de rollback a V0 recorre **productos y categorías** con las copias versionadas de los esquemas V0, y bloquea si algún ítem falla, si falta un campo obligatorio de V0, si el tipo cambia o si aparece cualquier campo de la frontera. No se comprueba un único campo centinela. La existencia de tablas nuevas no se usa como único criterio; los datos de las tablas que V0 lee sí.

## 10.3 Fases

Se conservan M0–M7, con estas incorporaciones:

- **M1:** lector V1 con preservación de desconocidos; pruebas CT de round-trip y no-V0.
- **M3:** lectura dual sin escritura; cobertura eventual no se presenta como completa.
- **M4b:** escritura dinámica, barrera de mantenimiento y ganchos de SYNC; gate de V0 activo. El índice no se enciende hasta M6.
- **M4a:** administración de atributos con límites y `semanticId`; la eliminación segura queda condicionada a P7.
- **M5:** sort/coverage, validación de filtros y cursor HMAC con keyring; el modo snapshot y su almacenamiento se habilitan con M6/P6. No se afirma completitud con índice.
- **M6:** backfill, índice, SYNC durable, MANIFEST en chunks, GSI sharded, fencing, snapshots, lock, reconciliación y protocolo del flag.
- **M7:** limpieza solo con orden expresa; `specs` no se elimina.

Dependencias:

- M4b no empieza sin AC-26 (contractual) y gate V0.
- M5 no empieza sin M4b estable.
- M6 no empieza sin copia verificada (P8), P5/P6 y dry-run.
- M7 no empieza sin dos versiones estables posteriores a M5.

## 10.4 Flags (A16)

Se conservan los flags de 03. `CATALOG_ATTRIBUTE_INDEX_ENABLED` es el único que activa SYNC/índice/snapshots. **No es un interruptor en caliente:** un cambio con instancias escribiendo y al menos dos valores distintos es un estado inválido.

### 10.4.1 Protocolo de apagado

1. Se detiene la aceptación de escrituras de producto (ventana de mantenimiento o bloqueo de escritura del despliegue) y se drena lo que esté en vuelo. No se apaga el flag con escritores activos.
2. Se mantienen workers hasta que no haya SYNC `pending/syncing`; los `error` se tratan antes de apagar o se documentan. El drenado no borra índices ni MANIFEST.
3. Se verifica que todos los procesos reportan `INDEX_ENABLED=false`; si un proceso no puede verificarse, el estado es **NO DETERMINABLE** y no se reanuda la escritura.
4. Se detienen los workers y se confirma que no hay leases activos. Los SYNC pendientes no tienen TTL; si quedara alguno, no se pierde.
5. Se apaga el flag en todos los procesos desde la misma fuente de configuración/despliegue y se reinicia/recarga de forma coordinada.
6. Se reanuda la escritura. Mientras el flag está apagado, no se crea SYNC, no se consulta el índice para filtros y el motor usa Fase A con sus límites; la visibilidad global del producto no cambia. `indexVersion` puede incrementarse en cambios indexables, pero `attributeIndexState` no se presenta como actualizado; el re-baseline del encendido es la fuente de reconciliación.
7. El índice, los MANIFEST, los SYNC y los snapshots permanecen. No se borran tablas. Un SYNC synced puede expirar por TTL; la reconciliación de §9.3.4 no lo interpreta como trabajo nuevo.

### 10.4.2 Protocolo de encendido y re-baseline

1. Se confirma P6 y que la tabla, el GSI sharded, `S`, TTL y permisos existen y son compatibles. Si no, no se enciende.
2. Se detiene la escritura de producto y se drena lo en vuelo, igual que al apagar.
3. Se verifica que todos los procesos tienen el flag apagado y los workers detenidos.
4. Se enciende el flag en todos los procesos. Los escritores siguen detenidos. 
5. Se ejecuta un **re-baseline** de productos con un job con checkpoint: se inspecciona cada producto del catálogo, se calcula `indexVersion`/MANIFEST y se crea SYNC `pending` para los que no tengan índice convergente. No se confía en SYNC antiguos ni en que el flag haya estado siempre encendido.
6. Se permite que los workers procesen. Se verifica el estado. Si el re-baseline deja productos `error` (por ejemplo `MANIFEST_OVERFLOW`), no se reanuda la escritura hasta tratarlos o aceptar explícitamente la degradación; no se presenta cobertura como completa.
7. Se reanuda la escritura solo cuando el re-baseline terminó y el estado de índice es conocido. Las consultas Fase B declaran `coverage=eventual`.
8. Si el proceso se interrumpe en `ENABLING`, los escritores siguen detenidos y se repite el re-baseline. Un reinicio no enciende ni apaga el flag por sí solo.

### 10.4.3 Reinicio, fallo y mezcla de versiones

- El flag se lee de una fuente común; si se usa variable de entorno, la actualización exige despliegue coordinado. No se admite que dos instancias sirvan simultáneamente una con índice y otra sin él durante una ventana de escritura.
- Un estado mixto detectable se trata como **fallo de configuración**: no se atienden escrituras de producto ni consultas indexadas hasta converger; las lecturas de ficha que no usan el índice pueden seguir.
- Un proceso que arranca con flag encendido no inicia escritores por sí solo; requiere que el estado global esté en `ON` y el re-baseline completado.
- Un `attributeIndexState='error'` no se borra al apagar. Al encender se reconcilia; no se oculta la deuda.

**Alcance:** el protocolo no crea un servicio de configuración nuevo. La fuente concreta (configuración de despliegue, variable común u otro mecanismo) y la forma de impedir la mezcla de instancias son **NO DETERMINABLES** en este documento. Si P6 no se aprueba, el flag no se enciende y no se crea el índice.

## 10.5 Rollback (A12)

### 10.5.1 Rollback funcional a V1

| Aspecto | V1 |
|---|---|
| Qué revierte | Comportamiento y exposición de la nueva funcionalidad; no revierte el esquema de datos |
| Prerrequisito de datos | V1 debe leer y preservar los campos nuevos y desconocidos (§10.1) |
| Gate V0 | No se aplica; V0 no es el destino |
| Tablas nuevas | Permanecen; no se eliminan |
| Flags | Se apagan en orden inverso; workers detenidos y SYNC drenado o documentado |
| Campos nuevos | Permanecen; V1 no los borra |
| Recuperación | Reencendido con re-baseline (§10.4.2) |

Pasos:

1. Detener escritores, drenar transacciones en vuelo, detener workers y apagar el índice y los flags posteriores en orden inverso.
2. Desplegar V1. V1 acepta el esquema de datos actual mediante lector tolerante con preservación; no ejecuta un borrado de campos.
3. Verificar catálogo, ficha, chat, admin y round-trip de campos desconocidos. La verificación de recategorizaciones posteriores no bloquea por sí sola el rollback funcional; queda como reconciliación.
4. Registrar `schemaVersion`, `schemaRevision`, flags, estado de SYNC, composición de tablas y fecha.
5. V1 no expone necesariamente atributos dinámicos ni el índice; eso es una regresión funcional esperada, no una pérdida de datos. Para volver a V2 se repite el encendido con re-baseline.

### 10.5.2 Rollback de compatibilidad a V0

V0 es un destino distinto: su lector estricto no puede interpretar los campos nuevos. Solo se permite si la frontera §10.2 pasa en **todos** los productos y categorías y si ningún proceso V1/V2 sigue escribiendo.

1. Detener todos los escritores, workers y jobs. No se puede hacer la comprobación con escrituras concurrentes.
2. Apagar flags. Ejecutar la verificación de frontera V0 sobre productos y categorías con los esquemas V0 versionados.
3. Si un solo ítem contiene un campo nuevo, `category: null`, un estado o formato no soportado, **se aborta**. No se elimina ni se "oculta" el campo automáticamente.
4. Si pasa, desplegar V0 y verificar. Las tablas nuevas pueden permanecer sin uso por V0; no son la prueba de compatibilidad.
5. Si la frontera no pasa, no se admite compensar borrando campos ni ocultándolos sin una autorización de migración. El camino seguro es permanecer en V1, no forzar V0.
6. Registrar la frontera, los recuentos y el estado de las tablas. El rollback a V0 no se presenta como reversible si ya se escribió con V2.

**Diferencia operativa obligatoria:** V1 es el rollback mínimo con datos nuevos; V0 es una degradación de esquema y solo cabe sin datos nuevos. No se usan como sinónimos. La verificación V0 no prueba que V1 esté bien: son gates distintos. Las pruebas E2E 12 y 13 y la matriz de §10.2 deben ejecutarse en la fase autorizada, no en esta corrección documental.

### 10.5.3 Después del rollback

- Después de V2→V1, los campos desconocidos deben sobrevivir a cualquier PATCH o job V1. Las pruebas CT-08/CT-09 lo exigen.
- Un rollback no borra tablas, snapshots, MANIFEST ni SYNC. La reactivación exige re-baseline.
- Si hay una recategorización posterior a la verificación, su estado `recatVerification` se conserva y se reconcilia; no se interpreta como rollback fallido de la categoría.
- Registrar el proceso de rollback, versión, flags, fecha, responsables y resultado de los gates.

---

# 11. Matriz de archivos afectados

Además de la matriz de 03, se añaden o se precisan:

## Backend

- `backend/src/utils/numeric-order-codec.ts`: dominio decimal, codec BigInt y rechazo de fuera de dominio.
- `backend/src/utils/filter-cursor.ts`: HMAC, `kid`, modos stream/snapshot, contexto y expiración.
- `backend/src/utils/hmac-keyring.ts` (propuesto): keyring, rotación y revocación por `kid`; su fuente de secretos no se decide en 04.
- `backend/src/services/attribute-index-sync.service.ts`: SYNC durable, lease y renovación, fencing de entradas/MANIFEST, chunks, limpieza y overflow.
- `backend/src/services/query-snapshot.service.ts` (propuesto): head/páginas de snapshot, TTL, deduplicación y revalidación por página.
- `backend/src/services/category-maintenance.service.ts` (propuesto): lock de categoría, barrera, lease, barrido consistente y recuperación.
- `backend/src/services/catalog-index-control.service.ts` (propuesto): transiciones de flag, re-baseline y verificación de modo uniforme.
- `backend/src/services/index-reconciliation.service.ts` o extensión de `category-reconciliation.service.ts`: discrepancias, SYNC expirado/huérfano, GSI sharded, cobertura.
- `backend/src/services/recategorization*.ts`: `recatVerification`, 202 y reconciliación posterior.
- `backend/src/services/product-attributes.service.ts`: preservación raw, límites, semanticId, fuera de dominio, condición de mantenimiento.
- `backend/src/repositories/product.repository.ts`: lectura V1 con passthrough/raw, SYNC transaccional, validación de asociación, no eliminar desconocidos.
- `backend/src/repositories/category-attribute.repository.ts`: estados, límites, `semanticId`, lock de eliminación.
- `backend/src/schemas/product.ts` (lector V1): `.passthrough()`, campos de índice y `recatVerification`.
- `backend/src/schemas/category-attribute.ts`: `semanticId`, límites, `deleting`, opciones completas.
- `backend/src/scripts/setup-catalog-tables.ts`: verificación de tablas/GSI/TTL y sharding, no éxito por existente.
- `backend/src/scripts/verify-v0-boundary.ts` (propuesto): lectura de productos y categorías con esquemas V0; solo lectura.
- `backend/src/scripts/repair-index.ts` (propuesto): reconciliación y reparación de MANIFEST por lotes con checkpoint.
- `backend/src/scripts/index-rebaseline.ts` (propuesto): re-baseline del encendido/después del flag.
- `backend/src/scripts/reshard-pending.ts` (propuesto): re-shard de `gsiPendingPk` con workers detenidos.

## Frontend

- `frontend/src/app/core/models/category-schema.ts`: opciones inactivas, semanticId, revisión.
- `frontend/src/app/core/services/category-schema.service.ts`: ETag con revisión, caché, revalidación.
- `frontend/src/app/features/admin/products/admin-product-form.component.ts`: borradores por categoría, conciliación, no guardar automáticamente.
- `frontend/src/app/features/admin/categories/attribute-editor-panel.component.ts`: semanticId, límites, eliminación segura.
- `frontend/src/app/features/catalog/product-detail-modal.component.ts`: comparación semántica, estados ausentes.
- `frontend/src/app/core/utils/validation-contract.ts` (propuesto): carga del contrato JSON compartido.

## Pruebas y contratos

- `backend/src/schemas/product.compatibility.contract.test.ts`: V0/V1/V2 con round-trip y campos desconocidos.
- `backend/src/utils/numeric-order-codec.test.ts`: propiedad de orden total y dominio.
- `backend/src/utils/filter-cursor.test.ts`: HMAC, `kid`, rotación/revocación, manipulación, expiración, modos.
- `backend/src/utils/numeric-order-codec.property.test.ts` (propuesto): casos A05 y límites.
- `backend/src/services/attribute-index-sync.service.test.ts`: fallo parcial, lease, renovación, fencing, resurrección, chunks, overflow, versión y out-of-order.
- `backend/src/services/query-snapshot.service.test.ts` (propuesto): páginas, TTL, datos cambiantes, revalidación y contexto.
- `backend/src/services/category-maintenance.service.test.ts` (propuesto): barrera, lecturas consistentes, lock vencido, recuperación y fencing.
- `backend/src/services/index-reconciliation.service.test.ts`: SYNC expirado/huérfano, re-baseline, manifiesto, discrepancia.
- `backend/src/services/product-attributes.service.test.ts`: límites, fan-out, V1 preservation, semántica y mantenimiento.
- `backend/src/services/category-reconciliation.service.test.ts`: recatVerification, 202 y discrepancia.
- `backend/tests/setup-schema-verification.test.ts`: tablas incompatibles, GSI sharded, permisos y TTL/PITR separados.
- Fixtures V0/V1/V2, y fixtures de `recatVerification`, `SYNC`, `MANIFEST` chunkeado, snapshot paginado, `maintenance` y errores.
- Pruebas de propiedad de orden total, fencing concurrente y presupuesto E/P.
- `frontend/src/app/core/services/category-schema.service.spec.ts`: ETag/revisión/304.
- `frontend/src/app/features/admin/products/schema-conflict.dialog.spec.ts`: reconciliación sin pérdida.
- `frontend/src/app/features/admin/products/admin-product-form.dynamic.spec.ts`: borradores por categoría, select histórico.
- Pruebas de accesibilidad y presupuesto de bundle.

La matriz no autoriza a crear ni modificar estos archivos.

---

# 12. Pruebas y criterios

## 12.1 Línea base

Se conserva como **REPORTADO**: backend 27 archivos/531 pruebas, frontend 91/91, formulario 30/30, builds 503.40 kB. No se ha ejecutado ninguna suite en esta tarea y no se afirma que sigan verdes.

## 12.2 Contratos V0/V1/V2

Se conservan CT-01 a CT-07 y se añaden:

| Caso | Esquema | Fixture | Resultado exigido |
|---|---|---|---|
| CT-01 | V0 | Producto actual completo | Acepta |
| CT-02 | V0 | Producto con cualquier campo nuevo de producto | Rechaza |
| CT-03 | V0 | Producto `dynamic` con `attributes` | Rechaza |
| CT-04 | V1 | Todos los fixtures | Acepta |
| CT-05 | V1 | `category: null` | Acepta si A; no aplica si C |
| CT-06 | V2 | Todos los fixtures | Acepta y no pierde campos |
| CT-07 | V2 | Deprecado con valor y booleano `false` | Conserva ambos |
| CT-08 | V1 | Ítem V2 con campos desconocidos, PATCH de metadatos y round-trip | Campos desconocidos intactos |
| CT-09 | V1 | Read-modify-write y job de reproceso V2→V1 | No pierde ningún campo |
| CT-10 | V0 | Categoría con `schemaVersion`/`attributeOrder`/`semanticId` | Rechaza |
| CT-11 | V1 | Categoría y producto con `indexVersion`/SYNC | Conserva y no arrastra estado no leído |
| CT-12 | V0 | `category: null` | Rechaza; refuerza la frontera A |
| CT-13 | V1 | Producto con `recatVerification` y campos desconocidos | Conserva todo |
| CT-14 | V2 | Producto con campos de índice y verificación | Round-trip completo |

Los esquemas se conservan como copias versionadas reales, no reimplementaciones.

## 12.3 Pruebas de sincronización, concurrencia y cursores

- Producto+SYNC atómicos: si falla la transacción, no queda producto con `pending` sin SYNC.
- Fallo después de planificar MANIFEST y antes de aplicar entradas.
- Fallo después de aplicar parte del diff; reintento no deja entradas huérfanas.
- Worker A versión N y worker B N+1; B no puede ser pisado por A.
- **Worker antiguo intentando resucitar una entrada eliminada por N+1: debe fallar por `ConditionCheck` de SYNC y MANIFEST.**
- **Pérdida de lease a mitad de un lote de entradas: el lote no confirma; el worker no borra ni crea después de la expiración.**
- Dos workers con la misma versión: solo el lease vigente finaliza.
- Lease vencido: reclaim con nuevo `leaseId` y `leaseEpoch`; el worker antiguo no finaliza ni escribe. **Reloj atrasado:** un worker con `:now` antiguo puede superar `leaseExpiresAt > :now` antes del reclaim; se documenta esa ventana y se verifica que el worker nuevo reconcilia la unión del MANIFEST y que, tras el reclaim, el antiguo falla por `leaseEpoch`/`leaseId` (R2-02).
- Reclamación y renovación condicional; un lease no se libera por TTL.
- MANIFEST en 8 chunks y 2.000 claves; planificación atómica de head+chunks; exceso = `MANIFEST_OVERFLOW`, sin truncar. **R2-04:** cada clave ≤231 bytes, cada chunk ≤250 claves y ≤300 KB, head `desiredEntries` ≤500 claves y ≤300 KB; cuatro versiones maximales disjuntas con sync fallido alcanzan 2.000 y la reparación reconstruye sin truncar.
- Baja lógica y reactivación: entradas eliminadas y reconstruidas.
- `UnprocessedKeys`, lotes de 100 claves, reintentos y presupuesto E/P; una lectura rechazada no se convierte en página. **R2-05:** 100 claves = 1 P/100 E; 30 no procesadas en reintento = +1 P/+30 E; cuarto reintento → `FILTER_TOO_EXPENSIVE`; el reintento no reinicia el presupuesto.
- Cursor manipulado, cambio de contexto, expiración, cambio de schema, snapshot expirado, HMAC incorrecto.
- Cursor snapshot con páginas, `page`/`offset`, cambio de datos, página faltante, caducidad de 24h y paginación sin duplicados.
- **Rotación y revocación de `kid`: tokens nuevos con la clave nueva, convivencia de 24h, revocación inmediata, fallo cerrado.**
- **Sharding del GSI con `S` configurable; workers consultan todos los shards; re-shard con workers detenidos.**
- **SYNC expirado: se recrea o se verifica el MANIFEST; un SYNC ausente no se interpreta como sincronizado.**
- **Flag apagado/encendido: drenado, escritores detenidos, re-baseline, flag mixto, SYNC TTL y reactivación.**
- `FILTER_TOO_EXPENSIVE` con resultados parciales: no se entrega página parcial.
- Cambio de índice durante snapshot: paginación estable y cobertura eventual declarada.
- Comparación numérica de propiedad: negativos, cero, positivos, decimales, límites, equivalencias, fuera de dominio.
- **Transacciones por operación: máximo 100 acciones y máximo 400 KB por ítem; lotes con barrera y recálculo.**

## 12.4 Pruebas de filtros y autoridad (A17)

- `eq`, `min`, `max`, `in`, `contains`, `exists`, `neq`, multiselect exacto, booleanos.
- `neq` no incluye ausentes y usa el universo correcto.
- `exists=false` no se deduce de entradas de valor; fase A o rechazo.
- **Presencia:** `exists=true` consulta el espacio de nombres `PRESENCE`; una entrada de valor con texto `P#...` no la satisface. Un booleano `false` tiene presencia y valor; un multiselect vacío o un atributo ausente no tiene presencia.
- **Colisiones:** claves de valor y presencia de diferentes atributos/productos no colisionan; se prueban textos que imitan prefijos y valores con `#`/base64.
- `contains` no hace substring.
- Combinaciones contradictorias se rechazan antes de consultar.
- Producto recategorizado pendiente no sale en la categoría antigua; no se afirma completo en la nueva.
- Discrepancia asociación/proyección: el índice no publica el producto bajo la categoría equivocada.
- `attributeIndexState` no oculta el producto en listado general.
- **Cobertura (A17):** Fase A declara `complete=true` solo si recorrió completamente su fuente dentro del presupuesto y no quedó trabajo pendiente. Fase B nunca declara completitud: su cobertura es `eventual`. Si el presupuesto se agota antes de recorrer la fuente, ninguna fase declara completa. La condición correcta es "presupuesto agotado **o** índice eventual ⇒ no completa"; no se invierte.

## 12.5 Pruebas de comparación e inyección

- `semanticId` distinto con misma key/tipo/unidad: no comparable.
- **A01:** `namespace:term` válido; `core:...`; `custom:<attributeId>` válido y único; `custom:id` con `attributeId` inválido o colisionante se rechaza; no se trunca ni se hashea en silencio.
- **A02:** una entrada con `schemaVersion` anterior sigue siendo válida bajo la definición actual si el cambio fue index-compatible; un cambio index-breaking con valores no se interpreta con la definición nueva; no se usa la versión histórica como igualdad de consulta.
- Misma unidad, distinta dimensión: no comparable.
- Conversión exacta, redondeo half-even y marca de aproximación.
- Select/multiselect con option sets distintos: no comparable.
- Booleano false vs ausente.
- Inyección en labels/options/description: se trata como dato, no se ejecuta, se registra; no se borra contenido legítimo.
- **A14:** un texto administrativo no cambia system prompt ni allowlist; el modelo no accede a DynamoDB, credenciales ni tablas; solo tools de lectura; no se exponen campos internos; el cliente escapa; el proceso de chat no tiene permisos de escritura.
- La salida del modelo no puede crear un filtro no validado.
- Las tarjetas y fichas usan datos del backend.
- El bloque de datos se acota y los intentos se registran.

## 12.6 Pruebas de frontend

- ETag cambia con label/hint/orden (schemaRevision) y 304 no entrega esquema obsoleto.
- Select con opción inactiva actual: se muestra solo lectura y no se pierde.
- Cambio de categoría en alta: borrador conservado por categoría y restaurado.
- `409 SCHEMA_CHANGED`: preserva datos, no auto-guarda, cada caso de F3.
- Validación: mismo contrato JSON, evaluadores contrastados con corpus; backend sigue siendo autoridad.
- **Accesibilidad (AC-55):** teclado completo, orden de foco, `aria-live`, `aria-invalid`, resumen de errores y navegación del formulario generado y del listado; prueba automatizada (axe o equivalente) sin violaciones críticas y revisión manual registrada.
- **Bundle (AC-56):** medición por chunk en build del área admin diferida; comparación con el umbral versionado; el build falla si se supera. Se registra la cifra real y no se presenta la línea base reportada como aprobada.
- Pruebas de `recatVerification` 202/200.

## 12.7 Aprovisionamiento

- Tabla existente con esquema compatible: no se reporta creación ficticia.
- Tabla existente incompatible: falla antes de cualquier escritura.
- GSI sparse de pendientes, sharding `S` y TTL de snapshots: se describen y verifican.
- `UpdateTimeToLive` no se acepta como PITR; PITR se comprueba con su API.
- Scripts de solo lectura no reciben permisos de escritura; se verifican.
- Scan de reconciliación con límite, checkpoint y reanudación.
- El setup no confunde tablas existentes con tablas compatibles; un GSI ausente o mal proyectado falla.
- `S` y los leases provienen de configuración versionada; no se validan como constantes ocultas.
- El keyring HMAC no se guarda en tablas ni scripts; la configuración de secretos es externa al catálogo.

## 12.8 E2E manuales

Se conservan los 8 flujos de 03 y se añaden:

9. Producto en `pending`: sigue visible en listado/ficha; búsqueda por atributo informa cobertura eventual.
10. Eliminación de atributo bloqueada por valor en producto legacy no indexado.
11. Recategorización con verificación posterior fallida: 202, estado visible, reconciliación posterior reparada.
12. Rollback V2→V1 con campos desconocidos: round-trip sin pérdida.
13. Rollback a V0 con un campo nuevo de categoría: bloqueado aunque `attributesOwner` esté ausente.
14. Apagado y encendido del índice con escritores detenidos: drenado, re-baseline, flag uniforme y reanudación.
15. Eliminación de atributo con escritor concurrente: la barrera rechaza la escritura; un lock abandonado se recupera sin liberar antes de tiempo.
16. Worker con lease vencido y reclamo posterior: antes del reclamo la ventana temporal se documenta; tras el reclamo falla por `leaseEpoch`/`leaseId` y no escribe; el worker nuevo reconcilia sin resucitar entradas.

## 12.9 Pruebas contractuales de la auditoría A01–A18

Todas son pruebas descritas para una fase autorizada; no se ejecutaron en esta corrección documental.

| Hallazgo | Prueba documental | Resultado que debe fallar si hay defecto |
|---|---|---|
| A01 | Gramática `core:`/`custom:`; `custom:<attributeId>` con ID válido, inválido, vacío y colisión; dos altas concurrentes en categorías distintas | Rechaza inválidos; una sola alta concurrente confirma y la otra recibe `ATTRIBUTE_ID_TAKEN`; no trunca ni hashea silenciosamente |
| A02 | Entrada generada con `schemaVersion` anterior; cambio index-compatible y cambio index-breaking con valores | La compatible se lee con definición actual; la incompatible no se reinterpreta |
| A03 | Worker N intenta `Put`/`Delete` de una entrada que N+1 ya borró | Falla por fencing; no resucita ni recrea |
| A04 | Worker N intenta planificar/mutar chunks después de que N+1 cambió el MANIFEST | Falla la mutación; head y chunks no quedan incoherentes |
| A05 | `S` shards con concentración; workers consultan todos; re-shard con writers detenidos | No hay una única partición caliente; se consultan todos los shards; re-shard no deja pendientes huérfanos |
| A06 | SYNC synced expirado; producto pendiente sin SYNC; discrepancia | Se verifica o recrea; nunca se asume sincronizado |
| A07 | MANIFEST con 2.000 claves y plan que excede claves o bytes; reparación | No trunca; `MANIFEST_OVERFLOW`; clave ≤231 bytes, chunk ≤300 KB; reparación con lock y fencing |
| A08 | BatchGet con 100 claves, UnprocessedKeys, Query/Scan y reintentos; se supera E o P o 3 reintentos | Se contabiliza correctamente y devuelve `FILTER_TOO_EXPENSIVE` sin página parcial |
| A09 | Escritura concurrente con lock de eliminación; lectura inconsistente; lease vencido; takeover | La escritura falla; no se borra sin lecturas consistentes; el lock no se libera solo; el job antiguo no finaliza |
| A10 | Snapshot con 2.000 candidatos, 10 páginas, datos que cambian, página caducada | Las páginas son estables; no hay duplicados; datos nuevos no se incorporan; página faltante = cursor expirado |
| A11 | Lease expira mientras se aplica un lote; worker antiguo sigue ejecutando; reloj atrasado antes y después del reclaim | Antes del reclaim la ventana se documenta y la unión reconcilia; después el epoch/lease lo rechaza; no finaliza ni marca synced |
| A12 | Rollback V2→V1 y rollback V0; V1 sin gate V0; V0 con campo nuevo | Se distinguen; V1 preserva; V0 bloquea |
| A13 | Rotación con dos claves; revocación; `kid` desconocido; keyring vacío | Convivencia de 24h; revocación inmediata; fallo cerrado |
| A14 | Inyección en admin, tool fuera de allowlist, intento de lectura de campos internos, salida no estructurada | El contenido no cambia reglas/permisos; el tool no se ejecuta; no se exponen campos; se registra el rechazo |
| A15 | Booleano false, multiselect vacío, escalar, opción, `exists=false` y texto con prefijo de presencia | Presencia solo si hay valor; no se deduce de valores; no hay colisión |
| A16 | Flag apagado con SYNC pendiente; encendido con re-baseline; reinicio; flag mixto; estado error | No se pierde trabajo; se re-baseline; no se reanuda con modo mixto ni con error no tratado |
| A17 | Fase A con fuente agotada, Fase A con presupuesto agotado, Fase B | Solo A agotada declara completa; B nunca; presupuesto agotado = no completa |
| A18 | Valores con `#`, texto `P#...`, opciones binarias y rangos numéricos | Valor y presencia no colisionan; rangos incluyen/excluyen correctamente |

## 12.10 Pruebas contractuales de la auditoría R2 (R2-01–R2-05)

Todas son pruebas descritas para una fase autorizada; no se ejecutaron en esta corrección documental.

| Hallazgo | Prueba documental | Resultado que debe fallar si hay defecto |
|---|---|---|
| R2-01 | Dos altas concurrentes del mismo `attributeId` en categorías distintas; reintento con el mismo y con distinto `operationId`; reserva `reserved` abandonada de importación con y sin definición; migración con atributo sin reserva | Una sola confirma; la otra recibe `409 ATTRIBUTE_ID_TAKEN`; el reintento es idempotente; la reserva no se libera si la definición existe y sí si no existe y venció; sin reserva no se habilita el alta; un ID `retired` no se reutiliza |
| R2-02 | Worker con reloj atrasado antes y después del reclaim; transacción retrasada que cruza el vencimiento; reclamo que incrementa `leaseEpoch`; renovación y finalización condicionales | Antes del reclaim se documenta la ventana y el worker nuevo reconcilia la unión; después del reclaim falla por epoch/lease; el antiguo no finaliza ni marca synced; no se afirma exclusión por la sola comparación temporal |
| R2-04 | Texto/opción máximo: `valueCode` de 43 caracteres y clave ≤231 bytes; chunk con 250 claves y ≤300 KB; cuatro versiones maximales disjuntas con sync fallido; plan que excede claves o bytes | 500/1.000/2.000 se distinguen; exceso de claves, chunks, bytes o clave >231 → `MANIFEST_OVERFLOW` o `INDEX_KEY_TOO_LARGE`; no se trunca; la reparación reconstruye ≤500 claves y cabe |
| R2-05 | `BatchGetItem` de 100 claves; 30 `UnprocessedKeys` en reintento; cuarto reintento; presupuesto agotado antes de completar la página | 100 claves = 1 P/100 E; 30 no procesadas = +1 P/+30 E; no hay doble conteo dentro de una llamada; el cuarto reintento → `FILTER_TOO_EXPENSIVE`; no se entrega página parcial ni se crea snapshot parcial |

R2-03 es una corrección documental de referencias en E4 y de criterios de aceptación (AC-55/AC-56); no describe una prueba ejecutable ni se ejecutó. Su verificación consta en el registro, sección C.2.

---

# 13. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| SYNC no durable | Pérdida de trabajo/catálogo incompleto | Producto+SYNC en una transacción; MANIFEST y GSI sparse sharded; reconciliación |
| Worker antiguo pisa o resucita entradas | Resultados incorrectos | Fencing de SYNC/MANIFEST en cada entrada; lease y finalización condicional; condiciones por `indexVersion` |
| Lease vencido con worker todavía activo | Escritura tardía | `leaseExpiresAt > now` (autocomprobación) y `leaseId`/`leaseEpoch` en cada lote; renovación; reclaim con token y epoch nuevos; se declara la ventana entre vencimiento y revocación efectiva |
| Borrado de entradas antiguas incompleto | Contaminación/duplicados | MANIFEST en chunks con unión; reintento idempotente; overflow con reparación bloqueada |
| GSI de pendientes caliente | Backlog y throttling | `S` shards por hash; workers consultan todos; re-shard con writers detenidos |
| SYNC expirado o ausente | Trabajo perdido o falso sincronizado | Reconciliación que recrea o verifica; no TTL para pendientes |
| Baja lógica ocultada por filtros | Productos inactivos o falta de cobertura | Índice solo activo, validación real y cobertura eventual |
| Fase A no puede ordenar/paginar | Funcionalidad limitada | Fase B+snapshot o rechazo explícito; no parcial |
| Snapshot no paginable o una lista >400 KB | Pérdida de continuidad | Head + páginas de hasta 200; TTL; cursor por página/offset; revalidación actual |
| Datos cambian durante un snapshot | Resultados que no reflejan el instante | Congela pertenencia/orden; revalida producto/asociación; no incorpora nuevos; declara `snapshotAt` |
| Cursor manipulado | Consulta arbitraria | HMAC, `kid`, contexto, caducidad y snapshot server-side |
| Rotación/revocación HMAC mal gestionada | Tokens válidos indefinidos o bloqueo total | Keyring con convivencia 24h; revocación inmediata; fallo cerrado |
| Cobertura declarada incorrectamente | Falsa completitud | Fase A solo completa si agota fuente; Fase B `eventual`; presupuesto agotado no completa |
| Semántica histórica de `schemaVersion` mal interpretada | Falsos rechazos o lecturas incorrectas | Versión histórica no es puerta; definición actual y bloqueo de cambios breaking |
| `semanticId` inválido o colisión `custom:` | Comparaciones falsas | Gramática `namespace:term`; `custom` exige attributeId global único; rechazo sin truncar |
| Colisión valor/presencia | `exists` incorrecto | PK/SK separados, `entryType` y prefijos; pruebas A18 |
| Flag cambiado con escritores activos | SYNC omitido y silencioso | Apagado/encendido con writers detenidos, drenado y re-baseline; estado mixto falla cerrado |
| Lock de eliminación abandonado | Categoría bloqueada o borrado inseguro | Lease, lock persistente, recuperación con operationId nuevo y fencing; no auto-expiración |
| HMAC almacenado en logs/tablas | Compromiso de integridad | Keyring externo, nunca en repo/tablas/logs; no configurado en esta tarea |
| Fronteras de chat insuficientes | Inyección o fuga | Modelo sin DB/credenciales/escritura; tools read-only; datos separados; campos públicos; escape |
| Código numérico no total | Resultados incorrectos | Dominio decimal acotado y pruebas de propiedad |
| `exists`/`neq` sin universo | Falsos positivos | Presencia y universo de categoría; Fase A o rechazo |
| Índice devuelve productos de categoría antigua | Datos inconsistentes | Validación de asociación y versión; reconciliación |
| Campaña de campos desconocidos perdida en V1 | Corrupción de datos V2 | `.passthrough()`, raw/merge y CT-08/09 |
| Frontera V0 mal definida | Rollback fallido | Lista completa de campos/formato/states y verificación de productos y categorías |
| Atributo eliminado con valores ocultos | Pérdida de datos | Lock de categoría, escaneo autoritativo, no índice |
| Verificación posterior a recat devuelve 500 | Reintento duplicado/estado confuso | 202, `recatVerification` y reconciliación |
| Prompt injection vía admin | Ejecución de instrucciones | Datos separados, tools acotadas, validación server-side, sin borrar contenido |
| Tabla existente incompatible | Falso éxito de setup | Describe/verify, no CreateTable-exists exitoso |
| P6 + snapshot no aprobados | Sin paginación global multiparte | Declararlo y no simular cursor; P6 decide |
| Límites no aplicados | Ítems >400 KB, fan-out descontrolado | Límites §4.2 y errores específicos; pruebas de límite |
| Alta concurrente con el mismo `attributeId` | `custom:<attributeId>` ambiguo | Reserva global `ATTRID#<id>` con escritura condicional en la transacción del alta; `ATTRIBUTE_ID_TAKEN`; retirada sin reutilización |
| Exclusión en tiempo real atribuida al lease | Confianza falsa ante reloj atrasado | Se garantiza revocación efectiva por `leaseId`/`leaseEpoch`; la comparación temporal es cooperativa; la ventana se reconcilia con el MANIFEST |
| MANIFEST dimensionado solo por número de claves | Chunk >400 KB con textos largos | `valueCode` de texto/opción por huella de 43 caracteres; clave ≤231 bytes; chunk ≤300 KB validado por bytes |
| Reintentos contados de forma ambigua en E/P | Presupuesto superado o doble conteo | Definición única: cada reintento recuenta E y P como evaluación nueva; tope de 3 reintentos; presupuesto común |

---

# 14. Decisiones pendientes del Director

No se resuelve ninguna. Las dependencias técnicas nuevas se indican, pero no se convierten en decisión por iniciativa del ejecutor.

| ID | Pregunta | Alternativas / dependencia | Recomendación del ejecutor | Decide |
|---|---|---|---|---|
| **P1** | Relación categoría administrativa/tipo técnico | A tipo propio nullable; B `generic`; C solo cuatro familias | A, condicionada a P9/P10 y frontera V1 | Director |
| **P2** | Publicación inmediata o borrador | Inmediata / borrador + publicación | Inmediata con revisión y versión | Director |
| **P3** | Requeridos en heredados | Solo al editar atributos o recategorizar / metadatos / backfill | Solo al editar atributos o recategorizar; excepciones a preguntar | Director |
| **P4** | Categorías inactivas | Ocultas en catálogo y alta / solo alta / visibles con aviso | Ocultas en catálogo y alta; visibles en admin y fichas | Director |
| **P5** | Backfill, proyección e índice | **P5a** backfill de atributos; **P5b** migración/proyección `categoryId`; **P5c** carga del índice | Separar: no autorizar P5b/P5c por aprobar P5a; evaluar cada uno tras M0 | Director |
| **P6** | Índice Fase B | No / sí por umbral / sí siempre; incluye SYNC, GSI sparse sharded, MANIFEST en chunks, snapshots por páginas, fencing y orden global | Sí si M0 lo justifica; sin P6 no hay paginación global multiparte ni cobertura completa | Director |
| **P7** | Borrar atributos deprecados sin valores | Sí con barrera completa, lock con lease y recuperación / solo deprecar | Con comprobación autoritativa y lock; si no, solo deprecar | Director |
| **P8** | Entorno y copias | Scripts idempotentes + PITR / IaC / manual | Scripts con verificación de esquema y PITR verificado antes de M6; entorno real NO DETERMINABLE | Director |
| **P9** | Verdad del tipo técnico | Producto / categoría / constante | Producto, coherente con A | Director |
| **P10** | `idPrefix` al crear | Obligatorio / `gen` por defecto / derivado del slug | `gen` por defecto, editable antes del primer producto; categorías mixtas no reparan IDs | Director |
| **P11** | Consistencia/objetivo, `S` y leases | Sin SLA / p99 <60 s / p99 <5 s; medir antes; incluye shards, lease, snapshot y reconciliación | Medir y fijar tras M6; no prometer sin datos; no fijar `S` en 04 | Director + operación — **NO DETERMINABLE** |
| **P12** | Retirada del mecanismo de asociación | Nunca en esta línea / tras 2 versiones / auditoría | No retirar; reevaluar tras M6 | Director |

**PD-01/PD-02:** se conservan pendientes de ratificación, conforme a `infra/scripts/README.md`. 04-R2 propone, no ratifica. 

**Dependencias no decisionales:** la necesidad de un GSI sparse sharded, MANIFEST en chunks, snapshots por páginas, fencing y lock de mantenimiento es una consecuencia técnica de P6/P11/P7. El keyring HMAC, en cambio, es requisito de cualquier cursor firmado (Fase A o B), no solo de P6. No se presentan como decisiones aprobadas. Si P6/P7 se rechazan, se aplican las limitaciones declaradas en §9/§10, no se improvisa almacenamiento alternativo.

---

# 15. Criterios de aceptación

Se conservan AC-01 a AC-42, con actualizaciones, y se añaden AC-43 a AC-54 para A01–A18, y AC-55/AC-56 para F6/R2-03. Ninguno se declara cumplido sin fase autorizada.

| ID | Criterio | Evidencia | Fase |
|---|---|---|---|
| AC-01 | Categorías CRUD; `uncategorized` protegida; con productos no se borra | Servicio + E2E 5 | M4a |
| AC-02 | Atributos con key, semanticId (`namespace:term`), tipo, required, opciones, unidad, orden, grupo y validaciones | Invariantes | M4a |
| AC-03 | Key/label duplicados y reorder no permutacional rechazados | Servicio | M4a |
| AC-04 | `schemaRevision` en toda escritura; `schemaVersion` solo según §4.6 | Paramétrica | M4a |
| AC-05 | Atributo en uso no admite destructivos; deprecación sí | Servicio + E2E 4 | M4a |
| AC-06 | Formulario generado; cero ramas por categoría | Código + esquema sintético | M4b |
| AC-07 | 6 controles validan/persisten; booleano tri-estado | Componente + contrato | M4b |
| AC-08 | Cambio de categoría en edición no pierde datos | Componente | M4b |
| AC-09 | Heredado se abre y guarda sin requeridos nuevos | Servicio + E2E 2 | M4b |
| AC-10 | Promoción conserva todo y es atómica | Servicio | M4b |
| AC-11 | Editar metadatos no falla por atributos ni requiere schema; durante un lock de mantenimiento puede rechazarse por barrera, nunca por validar atributos | Prueba por endpoint | M4b |
| AC-12 | No cambia id, tipo técnico, imágenes, garantía, stock, precio | Recat/migración | M4b/M6 |
| AC-13 | 4 tipos/prefijos/GSI intactos | Repositorio + setup | M1 |
| AC-14 | `specs` no se elimina ni sobrescribe en dynamic | Escritura | M4b |
| AC-15 | Asociación autoridad; proyección converge; contadores | Reconciliación | M4b |
| AC-16 | Recat sin pérdida; `discard` explícito; verificación posterior y 202/estado | 10 pasos | M4b |
| AC-17 | Ninguna transacción >100 ni ítem >400 KB; matriz §9.4 verificada con fencing y barrera; lotes recalculados | Por operación | M4a/M4b/M6 |
| AC-18 | Reorder 1 escritura; orden coincide con `attributeOrder` | Repositorio | M4a |
| AC-19 | codec numérico total en dominio; negativos, cero, decimales, límites, equivalencias y fuera de dominio | Propiedad | M6 |
| AC-20 | Índice converge; pending visible; cobertura eventual declarada; sin SLA inventado | Sync + métricas | M6 |
| AC-21 | Filtros ejecutan/informan; coste no devuelve parcial como completo | Filtros | M4b/M6 |
| AC-22 | Bot usa categorías/atributos reales; sin referencias fijas | Código + tools | M5 |
| AC-23 | Comparación por semanticId, tipo, unidad/dimensión, opciones, precisión, tri-estado | Comparación | M5 |
| AC-24 | Datos admin no ejecutan instrucciones ni cambian tools; modelo sin DB/escritura; tools read-only; campos públicos; filtros validados server-side; cliente escapa | Seguridad | M5 |
| AC-25 | Presupuesto de contexto con reducción determinista | Recorte | M5 |
| AC-26 | CT-01…CT-14 con esquemas reales; V0 rechaza datos nuevos; V1 preserva desconocidos | Suite contractual | M1 |
| AC-27 | Rollback V1 y V0 diferenciados: V1 preserva; V0 solo con frontera total; round-trip desconocidos | E2E 7/8/12/13 | M1/M4b |
| AC-28 | Setup verifica esquema existente; no éxito por "ya existe"; dos ejecuciones | Script | M1 |
| AC-29 | Suite segura sin regresión; fallos preexistentes no aumentan; builds | Fase autorizada | M4b |
| AC-30 | Informe de cierre por fase y evidencia | Informe | Al cerrar |
| AC-31 | SYNC durable por transacción; fallo no deja pending sin trabajo; MANIFEST en chunks recuperable; overflow no trunca | Sync/concurrencia | M6 |
| AC-32 | Workers concurrentes/lease/out-of-order no pisan versión superior ni resucitan entradas; tras el reclamo, el worker anterior falla por `leaseId`/`leaseEpoch`; la ventana temporal se declara y reconcilia | Concurrencia | M6 |
| AC-33 | Cursor HMAC con `kid`, expiración, contexto, snapshot por páginas y stream; manipulación y página faltante rechazadas | Cursor | M5/M6 |
| AC-34 | E≤2.000 evaluaciones, P≤20 llamadas, Query/Scan≤10 según §9.5; BatchGet 100 claves=1P/100E; reintento por `UnprocessedKeys` suma +1P y +E por clave re-solicitada; tope de 3 reintentos; sin doble conteo dentro de una llamada; sin página ni snapshot parcial | Filtros | M6 |
| AC-35 | `exists=true` usa presencia; false/neq no se deducen de valores; contains exacto; presencia/valor sin colisión | Filtros | M5/M6 |
| AC-36 | Límites de §4.2 y fan-out 500 aplicados con errores admin | Límites | M4a/M4b |
| AC-37 | Índice no publica productos de otra categoría; visibilidad global independiente; Fase A completa solo si agota fuente y presupuesto; Fase B `eventual`; presupuesto agotado nunca completa | Autoridad/cobertura | M5/M6 |
| AC-38 | Eliminación no se basa en índice; barrera completa, lecturas consistentes, lock con lease y recuperación si P7 | Sync/atributos | M4a/M6 |
| AC-39 | Verificación posterior de recat no se reporta como rollback; 202 y reconciliación | Recat | M4b |
| AC-40 | ETag/revisión no sirven esquema obsoleto; select histórico y borradores por categoría | Frontend | M4b/M5 |
| AC-41 | Contrato de validación compartido y evaluadores contrastados; backend autoridad | Contrato | M4b |
| AC-42 | Aprovisionamiento no confunde TTL con PITR; permisos, Scan y GSI sharded verificados | Infra | M1/M6 |
| AC-43 | `semanticId` válido `namespace:term`; `custom:<attributeId>` con reserva global atómica por transacción condicional; altas concurrentes: una confirma y la otra `409 ATTRIBUTE_ID_TAKEN`; reintento idempotente; reserva abandonada no se libera con definición existente; `retired` no se reutiliza | Contrato + concurrencia | M4a |
| AC-44 | `schemaVersion` de entrada es histórico; consulta usa definición actual; cambios compatibles/breaking según reglas | Índice | M6 |
| AC-45 | Fencing de todas las entradas y MANIFEST por `leaseId`/`leaseEpoch`; worker antiguo no resucita ni finaliza; expiración temporal declarada como autocomprobación y no como garantía en tiempo real; tras el reclaim el antiguo falla por epoch | Concurrencia | M6 |
| AC-46 | GSI de pendientes sharded con `S` configurable; workers consultan todos; re-shard seguro | Infra/Sync | M6 |
| AC-47 | SYNC expirado: se recrea/verifica desde producto y MANIFEST; nunca se asume sincronizado | Reconciliación | M6 |
| AC-48 | MANIFEST en chunks: 500 actuales, 1.000 unión de dos versiones, 2.000 claves/2,4 MB de capacidad física; clave ≤231 bytes y chunk ≤300 KB; exceso de claves o bytes marca `MANIFEST_OVERFLOW` y se repara con lock, sin truncar | Sync/reparación | M6 |
| AC-49 | Snapshot completo, paginado por head/página, TTL, datos cambiantes y revalidación; sin duplicados | Consulta | M6 |
| AC-50 | Rotación HMAC con convivencia, revocación por `kid`, fallo cerrado y keyring ausente | Seguridad | M5/M6 |
| AC-51 | Fronteras admin/chat/modelo/tools/datos/cliente según §8.3; sin escritura del modelo; tests adversariales | Seguridad | M5 |
| AC-52 | Entradas de presencia separadas y con `entryType`; booleano false/multiselect vacío/ausente; `exists` correcto | Índice/Filtros | M6 |
| AC-53 | Flag del índice solo se enciende/apaga con writers detenidos, drenado y re-baseline; estado mixto falla | Operación | M6 |
| AC-54 | Espacios de nombres de valor/presencia sin colisiones; valores con `#`, prefijos y base64; `valueCode` de texto/opción por huella SHA-256 base64url de 43 caracteres sin `#` y clave ≤231 bytes | Índice | M6 |
| AC-55 | Formulario generado y listado admin: teclado, foco, `aria-live`, `aria-invalid`, resumen de errores y navegación; prueba automatizada de accesibilidad sin violaciones críticas y revisión manual registrada | Pruebas a11y | M4b |
| AC-56 | Bundle del área admin diferida medido por chunk en build y comparado con umbral versionado; el build falla si se supera; se registra cifra real | Build + medición | M4b |

---

# 16. Dependencias y orden

Se conserva el orden de 03, con precisiones:

```
P1/P9/P10 + P2/P3/P4 + PD-01/PD-02 + P8
        │
        ▼
M0 dry-run read-only ──► N1/N2/N3 ──► P5a/P5b/P5c, P6/P11
        │
        ▼
M1 lector V1 (preserva desconocidos) + tablas + contratos CT
        │
        ▼
M2 seed de categorías/atributos (semanticId, límites)
        │
        ▼
M3 lectura dual (coverage eventual declarada)
        │
        ▼
M4a administración de atributos (límites, eliminación segura condicionada P7)
        │
        ▼
M4b escritura dinámica + SYNC durable + gate V0
        │
        ▼
M5 chatbot/filtros/comparación
        │
        ▼
M6 backfill + índice + MANIFEST en chunks + GSI sharded + snapshots por páginas + fencing + lock + reconciliación + protocolo del flag
        │
        ▼
M7 limpieza
```

Dependencias duras:

- M4a no habilita altas de atributos hasta que la migración de reservas globales de `attributeId` (§4.2.2) esté completa y verificada (0 atributos sin reserva, 0 duplicados) y AC-43 pase. M4b exige AC-26/AC-27, gate V0 y AC-43 cuando se creen atributos.
- M5 no se declara completo sin resolver P6 para orden/paginación multiparte; si P6 se rechaza, debe aceptar las limitaciones de Fase A.
- M6 exige P8, P5c/P6, dry-run y copia verificada, y AC-31–AC-54 aplicables (incluidos AC-34 con la definición R2-05 y AC-45/AC-48 con epoch y límites por bytes); incluye el protocolo de transición del flag y la reparación de MANIFEST.
- M7 exige dos versiones estables posteriores a M5 y orden expresa.
- Ninguna fase puede usar el índice si el flag no es uniforme o si el re-baseline no terminó.
- El contrato de accesibilidad y el umbral de bundle (AC-55/AC-56) se verifican en M4b; un umbral no aprobado se declara como pendiente y no se inventa.

---

# 17. Limitaciones y no determinables

1. **N1/N2/N3:** volumen, calidad de specs y categorías custom reales; requieren M0. Umbrales de Fase A/B son propuestas.
2. **N4:** entorno real, backups y PITR; **NO DETERMINABLE**. 
3. **N5:** flags reales de chat en despliegue; **NO DETERMINABLE**.
4. **N7:** latencia de sync y coste real de snapshots; no hay SLA aprobado.
5. **P1/P9/P10:** `category: null`, ubicación de `technicalType` y prefijos siguen pendientes.
6. **P6:** sin Fase B no se promete paginación global multiparte ni búsqueda indexada; Fase A se limita a E≤2.000, P≤20 y 10 páginas Query/Scan, y puede rechazar.
7. **P7:** sin aprobación no se permite eliminación de atributos; solo deprecación.
8. **Semántica de specs:** `LEGACY_SPEC_MAP` y semanticId de semilla se fijan en M2 con pruebas; campos sin equivalente quedan históricos.
9. **Reglas de negocio cruzadas:** no se modelan en esta especificación.
10. **Multi-idioma:** fuera de alcance.
11. **No se ha ejecutado migración ni prueba; no se afirma que la arquitectura funcione en producción.**
12. **No se ha verificado el entorno real de HMAC, snapshots, TTL o PITR.**
13. **S y los leases:** el número de shards del GSI, la duración y renovación del lease y el tamaño de los lotes se fijan en M6; no hay volumen real ni umbrales aprobados. **NO DETERMINABLE**.
14. **HMAC:** la fuente del keyring (variables, secret manager u otra), la identidad de los operadores de rotación y revocación y el procedimiento de despliegue no están decididos. **NO DETERMINABLE**.
15. **Flag del índice:** la fuente común y el mecanismo para impedir un estado mixto no están decididos; sin ellos no se enciende. **NO DETERMINABLE**.
16. **Reparación de MANIFEST:** el inventario consistente del índice para un producto puede requerir un Scan administrativo; su coste real y ventana de mantenimiento son **NO DETERMINABLES**.
17. **`custom:<attributeId>`:** la reserva global es una propuesta documental; el estado real de los IDs legados, duplicados y atributos sin reserva requiere M0/migración. **NO DETERMINABLE** hasta entonces.
18. **Seguridad:** no se afirma inmunidad a prompt injection; el modelo carece de privilegios de ejecución/escritura, pero el contenido y los tools deben probarse adversarialmente en la fase autorizada.
19. **Desfase de reloj y ventana de lease (R2-02):** la magnitud real del desfase entre workers y la latencia de reclamo no se conocen; el diseño no promete exclusión en tiempo real. Su cota es **NO DETERMINABLE** sin medición en M6/P11.
20. **Colisión de la huella de texto/opción (R2-04):** la probabilidad es despreciable con SHA-256 completo, pero no es cero; no se mide en producción ni se usa para orden.
21. **Umbral de bundle y criterios de accesibilidad (R2-03/F6):** el umbral numérico de bundle y el conjunto exacto de herramientas de accesibilidad deben fijarse en M4b; la línea base histórica reportada (503,40 kB) no es un umbral aprobado. **NO DETERMINABLE** en esta revisión.
22. **Tamaño real de claves (R2-04):** se deduce de los límites declarados (≤231 bytes); los IDs reales importados pueden ser más cortos, pero cualquier clave que exceda el límite se rechaza. No hay datos reales inspeccionados.

---

# 18. Cierre

Este documento 04-R2:

- corrige A01–A18, C1–C18 y F1–F6 con decisiones técnicas explícitas y no con promesas;
- hace durable el trabajo de índice mediante SYNC transaccional, MANIFEST en chunks, GSI sharded y fencing por lease;
- fija concurrencia, limpieza de entradas, detección de discrepancias y recuperación de leases/MANIFEST;
- **R2:** garantiza la unicidad global de `attributeId` con una reserva condicional propuesta; separa la expiración temporal del lease de la revocación efectiva por token/epoch; distingue 500/1.000/2.000 claves del MANIFEST y acota el tamaño por bytes; unifica la contabilidad E/P con reintentos acotados; corrige referencias de E4 y añade AC de accesibilidad y bundle;
- separa estados de producto, atributo, categoría y entrada;
- define el coste real de baja lógica, filtros y paginación, con presupuesto E/P y snapshot por páginas;
- define un dominio numérico total y verificable y un codec de texto/opción por huella de tamaño fijo;
- sustituye la comparación por nombre por `semanticId` con gramática `namespace:term` y reglas de opciones/precisión;
- corrige la protección de prompt injection, las fronteras admin/chat y la preservación de campos desconocidos en V1;
- hace explícita la frontera V0 completa, la eliminación segura de atributos con barrera/lock y la diferencia con el rollback V1;
- mantiene la asociación bilateral como autoridad y evita presentar resultados incompletos como completos;
- conserva las decisiones P1–P12, PD-01/PD-02 y el estado de no implementación.

**No se ha modificado código, infraestructura, datos ni configuración. No se han ejecutado pruebas, migraciones, scripts, operaciones Git ni despliegues. No se autoriza M0–M7.**

**Estado final:** DOCUMENTO 04-R2 — CORREGIDO DOCUMENTALMENTE, PENDIENTE DE REVISIÓN Y APROBACIÓN DEL DIRECTOR.

El registro de correcciones y la trazabilidad se entregan en `TECHSTORE-UNIVERSAL-CATALOG-04-CORRECTION-REGISTER.md`. El informe de esta revisión se entrega en `TECHSTORE-UNIVERSAL-CATALOG-04-R2-EXECUTOR-REPORT.md`.
