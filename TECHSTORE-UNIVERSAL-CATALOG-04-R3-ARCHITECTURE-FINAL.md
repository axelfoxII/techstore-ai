# TECHSTORE-UNIVERSAL-CATALOG-04-R3 — Especificación arquitectónica consolidada

**Proyecto:** TechStore AI — `G:\misproyectos\techstore-ai`  
**Director:** Alex Salvatierra  
**Documento base:** `TECHSTORE-UNIVERSAL-CATALOG-03-ARCHITECTURE-FINAL.md`  
**Revisión anterior:** 04-R2 (`TECHSTORE-UNIVERSAL-CATALOG-04-ARCHITECTURE-FINAL.md`)  
**Revisión:** 04-R3 con cierre focalizado R4, corrección documental R5, corrección focalizada R6 (F-01/O-01; F-01-R5-01, F-01-R5-02, O-01-R5-01), corrección focalizada R7 (F-01-R6-01), corrección focalizada R8 (F-01-R7-01, F-01-R7-02, F-01-R7-03, F-01-R7-04, O-01-R7-01, O-02-R7-01) y actualización normativa documental 2026-12-21 (PD-01/PD-02 ratificadas), corrección documental de H-01–H-10 de la auditoría independiente R2, conservando las correcciones de R1 y R2.  
**Naturaleza:** documento de arquitectura. **No autoriza implementación.**  
**Estado:** PROPUESTA — CORRECCIÓN DOCUMENTAL COMPLETADA, PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN DEL DIRECTOR.  
**Actualización normativa documental 2026-12-21:** **PD-01 y PD-02 RATIFICADAS** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`; R8 sigue pendiente de verificación independiente y aprobación; M0–M7 no autorizadas.  
**Hash SHA-256 previo a la actualización 2026-12-21:** `71307FFB6028DF1D6EC87D1F2330ACD8191B41D8E709A4210F5FDE004F84E77D`.

---

## Convención de evidencia

| Etiqueta | Significado |
|---|---|
| **DEMOSTRADO** | Respaldado por evidencia concreta disponible, incluida la verificación de código registrada en el documento 03. En esta sesión documental no se releyó código. |
| **REPORTADO** | Declarado en informes o decisiones anteriores, no verificado de nuevo. |
| **PROPUESTO** | Decisión arquitectónica de este documento; no existe implementación verificada. |
| **NO DETERMINABLE** | Requiere inspección, datos, despliegue, medición o autorización no disponible. |
| **DECISIÓN PENDIENTE** | Corresponde al Director; este documento no la toma. |

Ninguna PROPUESTA se presenta como hecha. Las decisiones aprobadas (P1, P2, P3, P4, P8, P9, P10) y las ratificadas el 2026-12-21 (PD-01, PD-02) se conservan y no se reabren; las decisiones pendientes (P5a, P5b, P5c, P6, P7, P11, P12) no se resuelven aquí.

**Convención de alcance:** salvo indicación expresa, todo mecanismo, campo, límite, protocolo, error y prueba nuevos de 04 es **PROPUESTO**. Lo que se describe como conservado de 03 es **REPORTADO** desde ese documento; no se presenta como implementado ni verificado en esta sesión.

**Alcance de esta versión:** corrige A01–A18 de la auditoría del Director sobre 04, conserva las correcciones C1–C18, F1–F6, R2-01–R2-05, aprovisionamiento, pruebas y criterios de aceptación, y corrige los hallazgos H-01–H-10 de la auditoría independiente del paquete 04-R2. Se conserva la dirección de 03: categorías configurables, atributos dinámicos, formularios generados, cuatro tipos técnicos, prefijos, `specs`, `category-price-index`, propietario único `legacy|dynamic`, fases M0–M7, autoridad de la asociación bilateral, rollback con lector compatible, decisiones aprobadas P1, P2, P3, P4, P8, P9 y P10, PD-01/PD-02 ratificadas el 2026-12-21 y decisiones pendientes P5a, P5b, P5c, P6, P7, P11 y P12. Incluye el cierre focalizado R4, la corrección documental R5 (F-01/O-01), la corrección focalizada R6 (F-01-R5-01, F-01-R5-02, O-01-R5-01), la corrección focalizada R7 (F-01-R6-01), la corrección focalizada R8 (F-01-R7-01, F-01-R7-02, F-01-R7-03, F-01-R7-04, O-01-R7-01, O-02-R7-01) y la actualización normativa documental de 2026-12-21 que incorpora PD-01/PD-02 ratificadas, que no reabren D-01, D-03, D-04 ni D-05. **R3 no reabre las decisiones aprobadas (P1, P2, P3, P4, P8, P9, P10) ni las ratificadas (PD-01, PD-02), no resuelve los pendientes (P5a, P5b, P5c, P6, P7, P11, P12) y no autoriza M0–M7.**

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
| **H-01–H-10 (R3)** | Corrige los hallazgos de la auditoría R2: reserva vinculada a categoría y payload; recuperación `reserved` con CAS completos, sin reloj de cliente como autoridad y sin dos acciones sobre el mismo ítem; `leaseEpoch` en el head del MANIFEST; AC-37 sin contradicción; canonicalización de texto versionada y verificación exacta de `raw`; clave de atributos unificada con 03; límites de clave en bytes UTF-8; presupuesto agregado de transacción; cotas de MANIFEST derivadas y justificadas; trazabilidad R2-03/F6 corregida. |

Los documentos del paquete R3 son:

- `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ARCHITECTURE-FINAL.md` (este documento, E1).
- `TECHSTORE-UNIVERSAL-CATALOG-04-R3-CORRECTION-REGISTER.md` (E2 y trazabilidad).
- `TECHSTORE-UNIVERSAL-CATALOG-04-R3-DECISIONS-PENDING.md` (E3).
- `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ACCEPTANCE-MATRIX.md` (E4).
- `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-REPORT.md` (E5).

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
- P1–P12 como decisiones del Director: P1, P2, P3, P4, P8, P9 y P10 **aprobadas**; P5a, P5b, P5c, P6, P7, P11 y P12 **pendientes**.
- La Alternativa A para tipo técnico (**aprobada por P1**); las categorías libres no fabrican `specs`.
- PD-01/PD-02 **ratificadas por el Director el 2026-12-21** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`.

**Novedad de 04:** la infraestructura de sincronización del índice deja de ser un marcador sin respaldo y pasa a tener un protocolo durable. El coste de esa garantía se documenta en §9.

---

# 3. Dominio y relación categoría/tipo técnico

Se mantienen las alternativas de 03:

- **A:** `product.category` es `TechnicalType | null`; las categorías libres no fabrican `specs`. **Aprobada por P1 (Alternativa A); P9 y P10 aprobadas en el mismo marco.**
- **B:** quinto tipo `generic`; modifica el dominio cerrado. No adoptada.
- **C:** toda categoría pertenece a uno de los cuatro tipos; impide categorías libres. No adoptada.

No se reabren P1, P9 ni P10 (aprobadas). Todo el documento que menciona `category: null` se lee conforme a P1 (Alternativa A) y a PD-02: la categoría libre produce `category: null`, `specs: {}` y `attributesOwner: 'dynamic'`.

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
- `key` es inmutable y sigue la gramática ASCII de 03 `^[a-z][a-zA-Z0-9]{1,39}$`; se usa como `attributeKey` en las claves de índice, por lo que ocupa como máximo 40 bytes ASCII.
- `attributeId` sigue `^[a-z][a-z0-9_.-]{1,63}$` y es único en el catálogo cuando se usa para `custom:`. La unicidad global se garantiza con la reserva de §4.2.2 (propuesta), no con la clave `(categoryId, attributeId)`. Si un `attributeId` legado no cumple, no se trunca: se exige un `semanticId` explícito o una migración.
- `dimension` identifica una magnitud física. Un `unit` fuera de la tabla conocida puede existir, pero no se convierte ni se declara comparable por conversión.
- Las opciones conservan `{ value, label, isActive }`. El valor de opción es la identidad dentro del atributo; el label no es identidad. `value` se canonicaliza con `text-canon-v1` (§9.2) para comparar y indexar: no puede quedar vacío tras canonicalizar y dos opciones del mismo atributo no pueden compartir la misma forma canónica (`OPTION_VALUE_DUPLICATE`). La definición conserva el valor de entrada; la comparación usa la forma canónica.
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
- Para que `custom:<attributeId>` sea inequívoco, `attributeId` debe cumplir la gramática de arriba y ser **globalmente único en el catálogo**. **Nombres físicos (PD-01 ratificada el 2026-12-21):** `PK` y `SK` son **etiquetas lógicas** de partición y ordenación, no nombres físicos. Los atributos de clave físicos de `CATALOG_CATEGORY_ATTRIBUTES_TABLE` son **`pk`** (HASH) y **`sk`** (RANGE), en minúsculas. La definición usa `pk = categoryId`, `sk = attributeId` (representación lógica `(categoryId, attributeId)`) y conserva `categoryId` y `attributeId` también como campos de dominio del ítem. La reserva global de §4.2.2 usa la misma tabla en una partición distinta (`pk = ATTRID#<attributeId>`, `sk = 'RESERVE'`), por lo que la unicidad **no** la garantiza la clave de la definición. No se usa `PK=CAT#...`/`SK=ATTR#...` (ni `pk`/`sk` con esos prefijos) para la definición de atributo; esos prefijos pertenecen exclusivamente a `CATALOG_ATTRIBUTE_INDEX_TABLE`. La reserva global atómica de §4.2.2 está ratificada documentalmente por PD-01; una comprobación previa desde el servicio no se acepta como garantía frente a altas concurrentes. Esta actualización documental no implementa ni crea reservas.
- Si un `attributeId` legado no cumple o colisiona, no se acorta ni se sustituye por hash silenciosamente. Se rechaza la creación con `INVALID_SEMANTIC_ID` / `SEMANTIC_ID_COLLISION` y se exige un `semanticId` semántico explícito o una migración aprobada.
- El `semanticId` no se modifica tras existir valores. Antes de existir valores puede corregirse; el cambio se audita y no reescribe entradas porque aún no las hay.
- La comparación entre categorías exige igualdad exacta de `semanticId`; `custom:` no habilita equivalencias por parecido de `key` ni de `label`.

### 4.2.2 Reserva global de `attributeId` (R2-01, H-01, H-02, H-06)

**Problema confirmado:** la unicidad global de `attributeId` no puede depender de una lectura previa seguida de una escritura. Dos altas concurrentes en categorías distintas pueden pasar la comprobación y crear dos atributos con el mismo `attributeId`; `custom:<attributeId>` dejaría de ser inequívoco.

**Esquema de la definición:** la definición usa la clave física ratificada por PD-01 en `CATALOG_CATEGORY_ATTRIBUTES_TABLE`: `pk = categoryId` (HASH), `sk = attributeId` (RANGE), con `categoryId`/`attributeId` también como campos de dominio del ítem. `PK`/`SK` son etiquetas lógicas de partición y ordenación, no nombres físicos; la representación lógica de la definición es `(categoryId, attributeId)`. No se usa `PK=CAT#<categoryId>`/`SK=ATTR#<attributeId>` (ni `pk`/`sk` con esos prefijos) para esta tabla; esos prefijos son exclusivos de `CATALOG_ATTRIBUTE_INDEX_TABLE`. La reserva global usa la misma tabla en una partición distinta: `pk = ATTRID#<attributeId>`, `sk = 'RESERVE'`.

**Procedencia inmutable de la definición (D-01):** para poder comprobar que una definición existente corresponde a la reserva `reserved`, la definición conserva la identidad de la operación que la creó. Estos campos se escriben solo al crear la definición y no se actualizan después:

```ts
// Campos adicionales de la definición en CATALOG_CATEGORY_ATTRIBUTES_TABLE
{
  ...camposDeDefinicionDe03,
  creationSource: 'admin' | 'import' | 'legacy-migration',
  creationOperationId?: string,    // obligatorio en admin/import; ausente en legacy-migration
  creationRequestHash?: string,    // requestHash de la solicitud inicial; obligatorio en admin/import
  creationReservationId?: string   // reservationId de la reserva que creó la definición; obligatorio en admin/import
}
```

`creationRequestHash` es el mismo `requestHash` de la reserva, no un hash de la definición actual: una edición posterior de la definición no lo recalcula. `creationOperationId` y `creationReservationId` identifican la operación y la encarnación concreta de la reserva. Una definición `legacy-migration` puede carecer de estos campos; en ese caso **no se usa para promover automáticamente una reserva `reserved`** y se trata como estado ambiguo si una reserva `reserved` apunta a ella. Los campos nuevos se preservan por el lector V1 tolerante de §10.1; no se eliminan al reescribir.

**Mecanismo (ratificado documentalmente por PD-01 el 2026-12-21; PROPUESTO como implementación, no implementado):** una reserva global en `CATALOG_CATEGORY_ATTRIBUTES_TABLE`, con una partición distinta de la de categoría:

```ts
// pk = `ATTRID#${attributeId}`, sk = 'RESERVE' (PK/SK son etiquetas lógicas)
{
  attributeId: string,
  categoryId: string,            // identidad inmutable de la categoría propietaria
  requestHash: string,           // base64url(SHA-256(UTF-8(payload canónico versionado)))
  operationId: string,           // idempotencia de la operación de alta/importación
  reservationId: string,         // token único de esta creación de reserva; cambia si se libera y se vuelve a reservar
  state: 'reserved' | 'committed' | 'retired',
  reservationExpiresAt?: number, // epoch ms; indicador operativo; NO es TTL ni condición de liberación
  createdAt, updatedAt,
  committedAt?, retiredAt?
}
```

`requestHash` identifica el contenido inicial de la solicitud de alta (campos de definición, categoría y `attributeId`; excluye `operationId` y los contadores mutables de la categoría). Se calcula con `definition-request-v1`: JSON determinista con claves ordenadas, sin ambigüedad de tipos, en UTF-8; un cambio posterior de la definición no recalcula el hash de la solicitud original. `reservationId` es un UUID generado al crear la reserva y es el token de fencing de esa reserva concreta.

**Alcance de `operationId` (D-02):**

- **Formato y generación (D-02/R4):** cadena ASCII visible de 16 a 128 bytes, con gramática `^[A-Za-z0-9][A-Za-z0-9._:-]{15,127}$`; sin `#`, `/`, espacios, controles ni secretos. Un UUIDv4 o ULID cumple el formato. El `operationId` lo genera y conserva **el cliente antes del primer envío** y lo reutiliza exactamente en los reintentos. Para alta e importación de atributos es obligatorio: una solicitud sin `operationId` se rechaza con `400 OPERATION_ID_REQUIRED` sin escribir. El servidor no genera `operationId` para estas operaciones, porque un identificador generado en el servidor y perdido junto con la respuesta no puede recuperarse de forma inequívoca por el cliente. La generación en el cliente es compatible con el contrato existente (el campo ya era aceptado) y no amplía el alcance de idempotencia.
- **Pérdida de la respuesta inicial (D-02/R4, D-02/R5, D-02/R6 y F-01-R7-01):** si el cliente envía la solicitud con su `operationId` y la respuesta se pierde, reintenta con el mismo `operationId`, `attributeId`, `categoryId` y payload; el servidor valida server-side la autorización global vigente (`catalog.attributes.create` y `catalog.attributes.read`) antes de leer la reserva o la definición y, solo si el par sigue vigente, lee y devuelve el resultado confirmado sin escribir. Si el permiso global fue revocado o no está vigente, el reintento recibe `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme antes de leer la reserva, sin devolver el resultado confirmado y sin escribir. Si el cliente perdió el `operationId` antes de recibir la respuesta, no puede reintentar de forma idempotente; realiza la lectura de recuperación de solo lectura por `attributeId` (`GET .../attributes/{attributeId}/reservation`) definida en el punto siguiente. Con esa lectura sabe si la operación se completó: si existe reserva `committed` con definición coherente, la adopta; si la lectura devuelve la respuesta uniforme `403` (identificador inexistente o fuera del ámbito autorizado), no adopta ni reintenta la operación anterior y puede iniciar una operación nueva con un `operationId` nuevo; esa alta vuelve a exigir el permiso global de creación y, si el sujeto no lo tiene, recibe el `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme con independencia de que el identificador exista o no, de modo que ni la lectura de recuperación ni el alta permiten enumerar identificadores de otro ámbito. Un sujeto con autorización global de creación que reintente un identificador existente recibe el `409 ATTRIBUTE_ID_TAKEN` mínimo del contrato de alta; si la reserva y la definición son incoherentes, recibe `409 ATTRIBUTE_RESERVATION_INCONSISTENT`, no reintenta y escala a la inspección D-01. La lectura de recuperación no sustituye la idempotencia: el reintento idempotente sigue exigiendo el mismo `operationId`.
- **Seguridad, aislamiento y alcance de la lectura de recuperación (D-02/R5 y D-02/R6, F-01):** el endpoint `GET .../attributes/{attributeId}/reservation` es de solo lectura y aplica controles server-side obligatorios antes de devolver datos (la autenticación y la autorización de rol se validan antes de cualquier lectura). (1) **Autenticación:** exige una sesión/JWT admin válida emitida conforme a la convención de 03 recogida en §5; sin credencial, con firma/expiración inválida o token revocado responde `401` sin datos y sin crear ni modificar nada. (2) **Autorización:** exige rol/permiso administrativo explícito de lectura de atributos y reservas; un sujeto autenticado sin ese permiso recibe `403` sin datos ni indicación de existencia. (3) **Aislamiento:** el sujeto solo puede consultar reservas y definiciones de las categorías/tenants/usuarios incluidos en su ámbito autorizado; si el `attributeId` pertenece a otro ámbito, responde exactamente el mismo resultado externo que para un `attributeId` inexistente: `403` con el mismo código HTTP, estructura, mensaje y cuerpo uniforme, sin revelar la reserva, la definición ni su existencia. No hay ámbito global implícito por ser admin. (4) **Alcance de consulta:** la ruta contiene exactamente un `attributeId`; no se admiten comodines, listados, búsquedas por prefijo ni parámetros para elegir otra categoría, usuario o tenant. El servidor lee únicamente la reserva `pk=ATTRID#<attributeId>`, `sk='RESERVE'` y, si está `committed`, la definición `pk=categoryId`, `sk=attributeId` de esa reserva, ambas con `ConsistentRead=true` (`PK`/`SK` son etiquetas lógicas); valida el ámbito autorizado (usuario/tenant/categorías) antes de devolver cualquier dato y, si el `categoryId` de la reserva no pertenece al ámbito, descarta el resultado y responde el mismo `403` uniforme que para un `attributeId` inexistente. Un `attributeId` inexistente o sin reserva ni definición en la base produce exactamente esa misma respuesta `403` uniforme; no se devuelve `reservation: null` ni un `404` diferenciado, de modo que no se puede distinguir ni enumerar si el identificador existe en otro ámbito. (5) **Respuesta mínima:** para un estado coherente (`reserved` o `retired` sin definición, o `committed` con definición coherente), devuelve `attributeId`, el estado de la reserva (`reserved`, `committed` o `retired`) y, solo si está `committed`, la definición administrativa y su procedencia inmutable (`creationSource`, `creationOperationId`, `creationRequestHash`, `creationReservationId`). No devuelve secretos, el `requestHash` de la reserva —solo `creationRequestHash` cuando forma parte de la procedencia devuelta—, contadores internos, datos de otras reservas ni información de categorías no autorizadas. (6) **Incoherencia reserva–definición:** si la reserva y la definición no son coherentes (por ejemplo, `committed` sin definición o con definición cuya procedencia no coincide con `creationOperationId`, `creationRequestHash`, `creationReservationId` y `creationSource` de la reserva, `reserved` con definición existente, `retired` con definición o definición sin reserva), descarta los datos internos y responde `409 ATTRIBUTE_RESERVATION_INCONSISTENT` con cuerpo uniforme sin definición, procedencia, `requestHash`, contadores ni estado detallado; registra alerta para reparación administrativa y no crea, modifica ni borra nada. La operación es idempotente como lectura y no crea, modifica ni borra reservas, definiciones, SYNC, checkpoints ni ningún otro dato.
- **Unicidad:** el alcance es **un `attributeId` y una operación lógica de alta/importación**. La clave de idempotencia es `(attributeId, operationId)`. Como solo puede existir una reserva por `attributeId`, la reserva impone la unicidad dentro de ese alcance. **No es un identificador global entre atributos distintos:** el mismo `operationId` usado con otro `attributeId` es otra operación, no se deduplica y no está cubierto por esta garantía; el contrato exige generar un `operationId` nuevo por atributo. Si una auditoría posterior detecta reutilización entre atributos, la registra como error de cliente, pero no la convierte en una garantía de idempotencia cruzada.
- **Idempotencia:** mientras la reserva exista (`reserved`, `committed` o `retired`), un reintento con el mismo `(attributeId, operationId)`, la misma `categoryId`, el mismo `requestHash` y el mismo `reservationId`, y con la autorización global vigente (`catalog.attributes.create` y `catalog.attributes.read`, validada server-side en cada solicitud antes de leer la reserva), devuelve el resultado ya confirmado sin escribir. Si el permiso global falta o fue revocado, el reintento no devuelve el resultado confirmado y recibe `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme antes de leer la reserva, sin escribir. El cliente debe conservar el `operationId`; el servidor no lo reconstruye a partir de una respuesta perdida. El mismo `operationId` con otra `categoryId`, otro `requestHash` u otro `reservationId` para el mismo `attributeId` devuelve `409 OPERATION_ID_CONFLICT` o `409 ATTRIBUTE_RESERVATION_INCONSISTENT` según el caso, sin sobrescribir, solo con el par global vigente; sin él, el alta o el reintento se rechaza antes con el `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme. Otro `operationId` para un `attributeId` ya reservado devuelve `409 ATTRIBUTE_ID_TAKEN` si el sujeto tiene autorización global de creación vigente; sin ella, el alta se rechaza antes con el `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme y no se lee la reserva.
- **Vida útil y límite declarado:** el `operationId` queda ligado a la reserva mientras esta exista. Tras una retirada (`retired`) no se reutiliza para ese `attributeId`. Tras una recuperación explícita que borra una reserva `reserved` sin definición, el registro de idempotencia desaparece; un reintento posterior con el mismo `operationId` se trata como una operación nueva y debe usar un `operationId` nuevo. Sin un tombstone separado no se puede demostrar que el `operationId` ya se consumió; esta es una limitación declarada, no una autorización para reintentar la operación recuperada.
- **Recuperación:** `recoveryOperationId` es un campo separado, con el mismo formato, alcance `(attributeId, reservationId)` y uso exclusivo en la operación de recuperación. No se mezcla con el `operationId` de creación ni se usa para deduplicar altas.

La idempotencia no sustituye a las condiciones CAS: solo devuelve un resultado anterior cuando la identidad coincide; toda escritura sigue exigiendo las condiciones de la tabla de transiciones.

**Estados y transiciones permitidas:**

| Origen | Evento | Condición atómica | Destino |
|---|---|---|---|
| ausente | alta normal | `Put` reserva con `attribute_not_exists(pk)` en la misma transacción que definición y categoría | `committed` |
| ausente | paso 1 de importación | `Put` reserva con `attribute_not_exists(pk)` | `reserved` |
| `reserved` | paso 2 de importación | `Update` reserva condicionada a `state='reserved'`, `reservationId`, `operationId`, `categoryId`, `requestHash`; `Put` definición y `Update` categoría en la misma transacción | `committed` |
| `reserved` | reconciliación en modo reparación, si la definición existe y su procedencia coincide | `Update` reserva a `committed` condicionado a `state='reserved'`, `reservationId`, `operationId`, `categoryId`, `requestHash`; `ConditionCheck` de la definición con `creationOperationId`, `creationRequestHash`, `creationReservationId`, `creationSource IN (:admin,:import)` y claves `pk=categoryId`/`sk=attributeId` | `committed` |
| `reserved` | recuperación explícita sin definición | `Delete` reserva condicionado a `state='reserved'`, `reservationId`, `operationId`, `categoryId`, `requestHash` + `ConditionCheck` `attribute_not_exists` de la definición | ausente (libre) |
| `committed` | retirada segura P7 | `Update` reserva a `retired` con condición `state='committed'` y token de la operación de borrado, en la transacción final de P7 | `retired` |
| `retired` | cualquier alta | se rechaza; no hay transición saliente | `retired` |

No existe un estado almacenado `released`/`abandoned`: la ausencia del ítem de reserva significa libre y solo se alcanza mediante el `Delete` condicional anterior. Están prohibidas las transiciones `committed → reserved`, `retired → cualquier estado`, `retired → ausente` y `reserved → retired` sin pasar por `committed`.

**Regla de atomicidad y restricción de DynamoDB:** ninguna transacción de esta sección contiene dos acciones sobre el mismo ítem. Las condiciones sobre la reserva se incorporan a su único `Put`, `Update` o `Delete`; los `ConditionCheck` se aplican solo a la definición o a otros ítems distintos. Nunca se combinan `ConditionCheck` y `Update`/`Delete` sobre la reserva en la misma `TransactWriteItems`.

- **Autorización de creación y no enumeración por alta (F-01-R6-01/R7/R8):** crear una identidad global de `attributeId` —alta normal, paso 1 y paso 2 de importación y migración M4a— consume la clave global `ATTRID#<attributeId>` y exige los permisos explícitos `catalog.attributes.create` y `catalog.attributes.read`, ambos con alcance global, validados server-side en cada solicitud **antes de leer la reserva, la definición o cualquier otro dato**. La validación se realiza contra la fuente autoritativa de identidad y permisos (token con revocación comprobada o introspección), sin caché de la decisión de autorización: una revocación es efectiva en la siguiente solicitud, incluidos los reintentos idempotentes y las reanudaciones de M4a. El permiso de escritura por categoría (`catalog.attributes.write`) autoriza editar, deprecar y reordenar atributos existentes de las categorías del ámbito, pero no crear identificadores nuevos. Invariante de autorización: **no existe autorización de creación global sin autorización de lectura global `catalog.attributes.read` del mismo espacio de identidades**; el proveedor de identidad concede y revoca ambos permisos juntos y el servidor verifica el par en cada solicitud. Un sujeto sin el permiso global vigente que intente un alta o un reintento recibe `403 ATTRIBUTE_CREATE_FORBIDDEN` con el envelope literal uniforme de §5.4, evaluado antes de cualquier lectura y de cualquier clasificación de conflicto; la respuesta es idéntica para un `attributeId` libre, ocupado en su ámbito u ocupado en otro ámbito, y no crea, modifica ni borra nada. Por tanto, un administrador con escritura limitada a su ámbito nunca recibe de un alta `409 ATTRIBUTE_ID_TAKEN`, `409 OPERATION_ID_CONFLICT` ni `409 ATTRIBUTE_RESERVATION_INCONSISTENT`, y no dispone de un oráculo de existencia. El `409 ATTRIBUTE_ID_TAKEN` solo se devuelve a un sujeto con autorización global de creación vigente, que por la invariante ya está autorizado a conocer la existencia de identidades de todo el espacio; aun así la respuesta se limita al `attributeId`, un código estable y un mensaje uniforme, con el envelope literal de §5.4, sin `categoryId` propietario, definición, reserva, contadores ni variación por ámbito. El paso 2 de importación exige la misma autorización global `catalog.attributes.create` y `catalog.attributes.read` y no admite excepción ni rol alternativo de worker: un worker o importador es un principal autenticado que debe portar ambos permisos vigentes; si faltan o fueron revocados, se rechaza con el mismo `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme antes de leer la reserva o promover, sin escribir. La migración M4a exige un principal de migración autenticado, con credencial rotatoria y revocable y ambos permisos globales, validados server-side al inicio de cada unidad de trabajo y de cada reanudación antes de leer o escribir cualquier reserva; no admite bootstrap, CLI, script, credencial elevada ni escritura directa que omita la validación; si falla, la unidad aborta antes de escribir con `403 ATTRIBUTE_CREATE_FORBIDDEN`, registra alerta y deja cero reservas escritas. La lectura de recuperación `GET .../attributes/{attributeId}/reservation` conserva su propio `403` uniforme (`ATTRIBUTE_RESERVATION_FORBIDDEN`, envelope de §5.4) y no depende de `catalog.attributes.create`; exige su propia autenticación y autorización de lectura vigentes y, si fueron revocadas, se rechaza con su propio `403` uniforme. Este contrato no habilita la creación por administradores de ámbito limitado; si el producto la requiere, exige una asignación de identificadores ligada al ámbito y una decisión expresa del Director (§17, punto 25).

| Escenario de alta | Sujeto | Resultado externo | Escritura |
|---|---|---|---|
| `attributeId` libre | con `catalog.attributes.create` y `catalog.attributes.read` globales vigentes | alta confirmada (resultado normal) | sí, atómica |
| `attributeId` libre | sin permiso global (solo ámbito) | `403 ATTRIBUTE_CREATE_FORBIDDEN` con envelope literal uniforme de §5.4 | no |
| `attributeId` ocupado en el ámbito autorizado | con el par global vigente | `409 ATTRIBUTE_ID_TAKEN` mínimo y uniforme con envelope literal | no |
| `attributeId` ocupado fuera del ámbito autorizado | sin permiso global | `403 ATTRIBUTE_CREATE_FORBIDDEN` idéntico al de un ID libre | no |
| `attributeId` ocupado fuera del ámbito autorizado | con el par global vigente | `409 ATTRIBUTE_ID_TAKEN` mínimo; la invariante le da lectura global, por lo que no hay ámbito fuera de su autorización | no |
| reintento de la misma operación idempotente | con el par global vigente | resultado ya confirmado, sin reclasificar el conflicto | no |
| reintento de la misma operación idempotente | con permiso global revocado | `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme; no devuelve el resultado confirmado | no |
| paso 1 o paso 2 de importación | sin el par global vigente, incluido worker/importador sin permiso | `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme antes de leer la reserva | no |
| unidad o reanudación de M4a | principal de migración sin el par global vigente o con credencial revocada | rechazo `403` uniforme y alerta; la unidad no escribe reservas | no |

- **Alta administrativa normal (atómica, 3 acciones sobre 3 ítems distintos):** en una sola `TransactWriteItems` se (1) crea la definición `pk=categoryId`, `sk=attributeId` con condición `attribute_not_exists(pk)` y los campos de procedencia `creationSource='admin'`, `creationOperationId`, `creationRequestHash`, `creationReservationId`; (2) crea la reserva `pk=ATTRID#<attributeId>`, `sk='RESERVE'` con `state='committed'`, `categoryId`, `requestHash`, `operationId`, `reservationId` y condición `attribute_not_exists(pk)`; y (3) actualiza la categoría (`attributeOrder`, `attributeCount`, `schemaRevision`) con `expectedVersion`. La condición `attribute_not_exists(pk)` de la reserva impide reutilizar una reserva `committed`, `reserved` o `retired` y también impide que el mismo `operationId` se use con otra categoría o contenido. No existe una ventana de reserva abandonada en el alta normal porque definición, reserva y categoría confirman o fallan juntas.
- **Colisión concurrente y respuestas:** si la reserva ya existe, la condición de la reserva falla y no se escribe nada. El servicio lee la reserva y la definición y responde:
  - si reserva y definición existen, la reserva está `committed` y coinciden `operationId`, `categoryId` y `requestHash`, devuelve el resultado ya confirmado sin escribir (reintento idempotente);
  - si la reserva pertenece a otro `operationId`/`categoryId`/`requestHash`, o está `reserved`/`retired`, o existe una definición sin reserva válida, devuelve **`409 ATTRIBUTE_ID_TAKEN`** (solo para un sujeto con autorización global de creación vigente y con el envelope literal mínimo de §5.4; sin ella, la solicitud se rechaza antes con el `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme y no se lee la reserva);
  - si el mismo `operationId` aparece con otra `categoryId` o `requestHash` para el mismo `attributeId`, devuelve **`409 OPERATION_ID_CONFLICT`** y lo registra para auditoría; no sobrescribe la reserva;
  - si el estado es ambiguo (`committed` sin definición, `retired` con definición, o definición sin reserva), devuelve **`409 ATTRIBUTE_RESERVATION_INCONSISTENT`**, bloquea el alta y alerta; no libera ni reutiliza el ID.
  No se reintenta automáticamente con otro `attributeId` ni se crea el atributo en la categoría perdedora. La respuesta identifica el `attributeId`; el `categoryId` propietario se registra para auditoría y no se expone como dato público ni permite distinguir ámbitos.
- **Reserva abandonada — modo importación:** solo la importación masiva usa el estado `reserved`. El paso 1 y el paso 2 exigen el par global vigente `catalog.attributes.create` y `catalog.attributes.read` validado server-side antes de leer la reserva; si falta o fue revocado, se rechaza con `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme sin escribir, sin excepción por rol de worker. El paso 1 reserva con `Put` y `attribute_not_exists(pk)`; si el ítem existe, la lectura aplica las mismas reglas de idempotencia/conflicto anteriores. El paso 2 confirma en una `TransactWriteItems` de 3 acciones sobre ítems distintos: (1) `Update` de la reserva con condición `attribute_exists(pk) AND state='reserved' AND reservationId = :rid AND operationId = :op AND categoryId = :cat AND requestHash = :hash`, pasando a `committed`; (2) `Put` de la definición `pk=categoryId`, `sk=attributeId` con `attribute_not_exists(pk)` y `creationSource='import'`, `creationOperationId`, `creationRequestHash`, `creationReservationId`; (3) `Update` de la categoría con `expectedVersion`.
- **Recuperación explícita de `reserved`:** la recuperación no se dispara por el valor de `reservationExpiresAt` ni por el reloj de un cliente. Se invoca mediante una operación de recuperación explícita, idempotente y auditada (`recoveryOperationId`), con la identidad de la reserva (`attributeId`, `categoryId`, `requestHash`, `operationId`, `reservationId`). La transacción es: (1) `Delete` de la reserva con condición `attribute_exists(pk) AND state='reserved' AND reservationId = :rid AND operationId = :op AND categoryId = :cat AND requestHash = :hash`; (2) `ConditionCheck` de la definición `attribute_not_exists(pk)` en `pk=categoryId`, `sk=attributeId`. Son dos acciones sobre dos ítems distintos. Si la definición existe, el `ConditionCheck` falla y no se borra nada; la recuperación **no** se reintenta como borrado: se pasa a la inspección D-01 y solo se promueve si la procedencia de la definición coincide con la reserva. Si la reserva cambió de estado o de `reservationId`, el `Delete` falla. Si una importación y una recuperación compiten, ambas tocan la misma reserva con acciones distintas y DynamoDB serializa el conflicto: o gana la importación (la reserva queda `committed` y la recuperación falla sin borrar) o gana la recuperación (la reserva se borra y la importación falla su `Update` condicional, por lo que tampoco crea la definición). Un reintento de la recuperación con el mismo `reservationId` sobre una reserva ausente o con otro `reservationId` es un no-op idempotente y no toca la reserva nueva.
- **Verificación de correspondencia de una definición existente (D-01):** una definición existente **no se acepta por el solo hecho de existir**. Antes de promover una reserva `reserved`, o de responder a un reintento sobre una reserva `committed`, se leen de forma consistente la reserva y la definición (`TransactGetItems` o `GetItem` con `ConsistentRead=true`) y se comprueba, en este orden:
  1. La definición existe exactamente en `pk=categoryId`, `sk=attributeId` de la reserva; no se busca por `attributeId` en otra partición.
  2. `definition.creationOperationId === reservation.operationId`.
  3. `definition.creationRequestHash === reservation.requestHash`.
  4. `definition.creationReservationId === reservation.reservationId`.
  5. `definition.creationSource` es `admin` o `import`; una definición `legacy-migration` sin procedencia no promueve una reserva `reserved`.
  Si las cinco comprobaciones coinciden, la promoción es la transacción condicional de la tabla de transiciones. Si alguna falla, falta un campo de procedencia o la definición está en otra clave, se devuelve **`409 ATTRIBUTE_RESERVATION_INCONSISTENT`**, se alerta y **no se escribe**: no se promueve, no se borra la reserva, no se reutiliza el ID y no se corrige la definición en esta operación. La comprobación previa es para diagnóstico; la autoridad es el `ConditionCheck` de la definición dentro de la transacción, que exige los tres campos de identidad (`creationOperationId`, `creationRequestHash`, `creationReservationId`), `creationSource IN ('admin','import')` y las claves, no solo la existencia. La inmutabilidad se garantiza porque los cuatro campos se escriben únicamente en el `Put` de creación y ninguna operación de edición los actualiza; el `ConditionCheck` verifica la procedencia completa de forma atómica y no depende de una lectura previa.
- **Expiración sin reloj de cliente como autoridad:** `reservationExpiresAt` es solo un indicador operativo para que un job de inspección o un operador detecte reservas posiblemente abandonadas; no es TTL de DynamoDB y no se usa como condición de `Delete`, `Update` ni `Put`. Un reloj de cliente atrasado o adelantado no puede liberar ni conservar por sí solo una reserva. La liberación exige la operación explícita anterior y la comprobación atómica de ausencia de definición. Un barrido automático puede listar y alertar candidatos, pero no modificar reservas sin la recuperación explícita.
- **Estados ambiguos y operaciones incompletas:** si `reserved` coexiste con una definición existente, no se libera: se aplica la verificación D-01 y, solo si coinciden `creationOperationId`, `creationRequestHash` y `creationReservationId` y `creationSource` es `admin` o `import`, la promoción condicional `Update` reserva a `committed` + `ConditionCheck` de la definición (dos ítems distintos). Si la definición existe pero la procedencia no coincide, falta o está en otra clave, se alerta con `409 ATTRIBUTE_RESERVATION_INCONSISTENT` sin escribir. Si `committed` no tiene definición, si `retired` tiene definición o si hay definición sin reserva, el estado es inconsistente: se bloquea el alta, se devuelve `409 ATTRIBUTE_RESERVATION_INCONSISTENT`, se alerta y se requiere reparación administrativa explícita; nunca se infiere que el ID está libre ni se borra la reserva automáticamente. Un fallo de red después del commit no produce un segundo atributo: el reintento lee la reserva y la definición, verifica la procedencia y devuelve el resultado confirmado.
- **Retirada:** la eliminación segura de un atributo (P7) deja la reserva en `state='retired'` en la misma transacción final, con condición `state='committed'`; la definición se elimina y la categoría se actualiza en esa misma transacción, sobre ítems distintos. La reserva **no se borra** y `custom:<attributeId>` no se reutiliza, para que una identidad histórica no cambie de significado. Reutilizar un ID exigiría una decisión expresa del Director y una migración de comparaciones; no se asume.
- **Semántica:** `custom:<attributeId>` es único por construcción si la reserva lo es. `core:<term>` se valida como conjunto en la semilla y la migración; un duplicado produce `SEMANTIC_ID_COLLISION`, no una elección arbitraria.
- **Migración (M4a):** antes de habilitar el alta de atributos se crean reservas `committed` para todos los atributos existentes y se verifica que no hay `attributeId` duplicado ni atributo sin reserva. Para las definiciones existentes se escribe `creationSource='legacy-migration'` y, si se conserva evidencia fiable de la operación original, sus campos de procedencia; si no, quedan ausentes y no se usan para promover reservas `reserved`. Mientras esa verificación no sea completa, el alta queda bloqueada; no se compensa con un `Scan` en cada creación. La migración no cambia la clave física de la tabla de atributos de 03. **Autorización, interrupciones y reanudación de M4a (F-01-R7-03/R8):** M4a exige un principal de migración autenticado, con credencial rotatoria y revocable y los permisos globales `catalog.attributes.create` y `catalog.attributes.read`; la autorización se valida server-side al inicio de cada unidad de trabajo y de cada reanudación antes de leer o escribir cualquier reserva, sin caché de decisión. Cada unidad crea o modifica reservas mediante transacciones condicionales atómicas y respeta D-01 (procedencia inmutable y coincidencia exacta exigida en el `ConditionCheck` antes de promover `reserved`; `legacy-migration` no promueve reservas `reserved`). Una interrupción no deja escrituras parciales ni reservas creadas sin autorización: la transacción en curso confirma o falla completa. Al reanudar, se revalidan credenciales y permisos globales vigentes, se relee el estado de las reservas y se usa la identidad estable (`attributeId`, `operationId`, `reservationId`) para no duplicar reservas ni definiciones; si la autorización no está vigente o el estado no coincide, la reanudación se detiene sin escribir y registra alerta. Ninguna reanudación omite estas validaciones y ningún bootstrap, CLI, script, credencial elevada ni escritura directa puede crear reservas al margen de ellas. Si la autorización falla, la unidad aborta antes de escribir: cero reservas nuevas o modificadas y alerta registrada.

**Estado:** mecanismo y claves ratificados documentalmente por PD-01 el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`; la implementación sigue siendo PROPUESTA y no implementada. No se ha creado ninguna reserva, tabla ni dato. La garantía real depende de que la implementación use las transacciones condicionales descritas; una comprobación en servicio no cumple este requisito. La verificación de procedencia D-01, el alcance de `operationId` D-02, la seguridad de la lectura de recuperación D-02/R5–R6 y la autorización global de creación, revocación vigente y no enumeración por alta D-02/R7–R8 (permisos emparejados `catalog.attributes.create`+`catalog.attributes.read`, validación en cada solicitud incluidos reintentos y reanudaciones, importación sin excepción de rol y M4a con principal autenticado) son correcciones documentales del ciclo final, no implementaciones.

### Límites explícitos

Las medidas de clave se expresan en **bytes UTF-8**, no en caracteres. `B(x)` denota la longitud en bytes UTF-8 de la cadena `x`; todas las claves se validan con `B` antes de persistir.

| Límite | Valor |
|---|---:|
| Atributos por categoría | 100 |
| Opciones por atributo | 50 |
| Valores multiselect por producto | 20 |
| `key` / `attributeKey` | 40 bytes UTF-8 (gramática ASCII `^[a-z][a-zA-Z0-9]{1,39}$`) |
| `semanticId` | 80 bytes UTF-8 (gramática ASCII de §4.2.1) |
| `label` | 80 caracteres |
| `description` de categoría | 280 caracteres |
| `unit` | 20 caracteres |
| `pattern` | 200 caracteres |
| Valor de texto por producto | 500 caracteres |
| Valor de opción | 80 caracteres |
| `categoryId` y `productId` | 64 bytes UTF-8; sin `#` ni U+0000; UTF-8 bien formado |
| `valueCode` de texto/opción (huella) | 43 bytes ASCII |
| Clave de índice real (`pk` + `sk`; etiquetas lógicas `PK`/`SK`) | ≤230 bytes UTF-8 |
| Clave de índice serializada para MANIFEST (`pk` + separador + `sk`; etiquetas lógicas `PK`/`SK`) | ≤231 bytes UTF-8 |
| Tamaño del ítem de producto | ≤350,000 bytes según el estimador de §9.4 (margen de 59,600 bytes frente a 409,600 bytes = 400 KB de DynamoDB) |
| Entradas de índice por producto **y versión** | 500 |
| Capacidad física del MANIFEST por producto | 2.000 claves: 8 chunks × 250 claves |
| Cota de un chunk del MANIFEST | 80,000 bytes serializados; ≤250 claves |
| Cota del head del MANIFEST | 160,000 bytes serializados; `desiredEntries` ≤500 claves |
| Cota agregada de los 8 chunks | 640,000 bytes serializados |

**Cálculo real de fan-out:** por cada atributo con valor se genera una entrada de presencia y una entrada por valor escalar o por opción seleccionada en multiselect. No se asume que 100 atributos equivalgan a 100 entradas. La fórmula exacta es:

`entradas = Σ (1 presencia + 1 si escalar/booleano/select; nº de opciones si multiselect)`.

El backend rechaza con `INDEX_ENTRY_LIMIT_EXCEEDED`, `ATTRIBUTE_LIMIT_REACHED`, `ATTRIBUTE_OPTION_LIMIT_REACHED`, `VALUE_TOO_LONG`, `INDEX_KEY_TOO_LARGE`, `VALUE_HASH_COLLISION` o `PRODUCT_ITEM_TOO_LARGE`. El administrador recibe el límite concreto y los campos afectados. No se truncan valores ni claves silenciosamente.

**Validación en bytes antes de persistir (H-07):**

- `categoryId` y `productId` se validan por `B(id) ≤ 64`, ausencia de `#` y U+0000 y UTF-8 bien formado. Un límite de 64 «caracteres» no es válido: un ID de 33 caracteres `é` (2 bytes cada uno) ocupa 66 bytes y se rechaza; 32 `é` ocupan 64 bytes y se aceptan. Con `猫` (3 bytes), 21 caracteres ocupan 63 bytes y se aceptan; 22 ocupan 66 bytes y se rechazan. `cat-ñandú` ocupa 11 bytes.
- `attributeKey` se valida contra la gramática ASCII y `B(attributeKey) ≤ 40`; cualquier otro carácter Unicode se rechaza.
- Antes de toda escritura de producto, importación, creación de índice o planificación de MANIFEST se construyen las claves completas y se valida `B(pk) + B(sk) ≤ 230` y `B(pk) + 1 + B(sk) ≤ 231` (etiquetas lógicas `PK`/`SK`; en la tabla de índice los nombres físicos son `pk`/`sk`; el byte adicional representa el separador de serialización; DynamoDB no almacena ese separador). El peor caso con IDs de 64 bytes, `attributeKey` de 40 bytes ASCII y `valueCode` de 43 bytes ASCII da `pk` = `CAT#` (4) + 64 + `#ATTR#` (6) + 40 + `#VAL` (4) = **118 bytes** y `sk` = `V#` (2) + `typeTag` (1) + `#` (1) + `valueCode` (43) + `#` (1) + 64 = **112 bytes**; 118 + 1 + 112 = **231 bytes**. Los IDs multibyte que cumplan ≤64 bytes conservan la cota; los que la excedan se rechazan antes de escribir (`INDEX_KEY_TOO_LARGE` si la clave completa excede, o error de validación del identificador en la importación).
- La validación de bytes es obligatoria también en importación y migración; no se corrige un ID demasiado largo truncándolo ni sustituyéndolo por hash.

**Tres límites distintos (R2-04), que no deben confundirse:**

- **500** es el máximo de **entradas derivadas de la versión vigente** de un producto. Se valida al escribir el producto y al planificar el índice.
- **1.000** es la **unión esperada de dos versiones consecutivas** (la anterior y la actual) mientras un SYNC no ha sellado la limpieza. No es una cuota adicional por producto ni una capacidad física; su máximo serializado conservador, con 64 bytes de sobrecoste por clave y 4,096 bytes por chunk, es `1.000 × (231 + 64) + 4 × 4,096 = 311,384 bytes`, que cabe en 4 chunks y en la capacidad de 2.000 claves.
- **2.000** es la **capacidad física del MANIFEST** (8 chunks × 250 claves). Solo se alcanza acumulando claves de intentos fallidos de varias versiones; no se alcanza en una sola versión. El límite duro real es doble: 2.000 claves **y** las cotas serializadas derivadas de ellas: **80,000 bytes por chunk, 160,000 bytes por head y 640,000 bytes por el conjunto de chunks**. La cota de 80,000 bytes se deriva de `250 × (231 + 64) + 4,096 = 77,846 bytes`; la de 640,000 de `8 × 4,096 + 2.000 × (231 + 64) = 622,768 bytes`; la del head, de `500 × (231 + 64) + 4,096 + 8,096 de metadatos = 159,692 bytes`. Se sustituyen las cifras históricas de 2,4 MB y 300 KB por estas cotas justificadas.

El detalle de cómo se alcanza, se controla y se repara está en §9.3.3.

## 4.3 Producto

**Tipos de valor (PD-02 ratificada el 2026-12-21):**

```ts
export type SpecScalar = string | number | boolean;
export type SpecValue = SpecScalar | string[];          // sin null, sin objetos, arrays solo de strings
export type AttributeScalar = string | number | boolean;
export type AttributeValue = AttributeScalar | string[]; // contrato independiente, misma forma estructural; sin null
```

- `SpecValue` describe el histórico `specs`, validado por V0/`LEGACY_SPEC_MAP`; `AttributeValue` describe `attributes`, validado por la definición de la categoría. Comparten forma estructural pero **no son el mismo contrato** y no se usan indistintamente.
- Se rechazan `NaN`, `Infinity` e `-Infinity`; no se admiten objetos anidados, `Date`, binarios, mapas ni arrays de números/booleanos. `null` no es un `SpecValue` ni un `AttributeValue` válidos.

```ts
export interface ProductRecord {
  id: string;
  category: TechnicalType | null;       // según P1 (Alternativa A aprobada)
  specs: Record<string, SpecValue>;
  // campos comerciales existentes: precio, stock, imágenes, garantía...

  categoryId: string;                    // proyección de la asociación
  attributesOwner: 'legacy' | 'dynamic';
  attributes?: Record<string, AttributeValue>;
  attributeSchemaVersion?: number;       // obligatorio en dynamic; provenance histórica; ausente en legacy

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

Reglas (PD-02 ratificada el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`):

1. **Propietario inicial por canal de alta:** un producto nuevo nace `dynamic` si `POST /admin/products` incluye `attributes` (incluido `{}`), con `specs: {}` y validación contra el esquema de la categoría; nace `legacy` si usa `specs`/V0/importación, con `specs` como fuente de verdad y sin `attributes`. Un producto existente sin `attributesOwner` se lee como `legacy` y requiere migración explícita antes de habilitar escrituras dinámicas. El propietario no se infiere por `categoryId`, `idPrefix` ni tipo técnico.
2. **Categoría libre:** `category: null`, `specs: {}`, `attributesOwner: 'dynamic'`; no tiene esquema V0 y no fabrica `specs`.
3. No se escribe `attributes` en un producto `legacy` sin promoverlo en la misma operación.
4. No se escribe `specs` en un producto `dynamic`; `specs` es inmutable en `dynamic` y no se usa para resolver valores.
5. No se mezclan fuentes (`specs` poblado y `attributes` poblado no coexisten). La lectura resuelve según `attributesOwner`.
6. La promoción `legacy → dynamic` es atómica: siembra la proyección legacy y los valores enviados, valida requeridos y tipos, marca `dynamic` y fija `attributeSchemaVersion`; si falla, no se marca ni se borra `specs`.
7. **`attributeSchemaVersion`:** entero ≥0 obligatorio en `dynamic`, fijado en la creación, en la promoción y en la recategorización con el `schemaVersion` usado para validar; es provenance histórica y no la versión vigente. En `legacy` está ausente. Si un registro `dynamic` carece de él, se trata como desconocido y se exige revalidación antes de la siguiente escritura de atributos; no se inventa `0`.
8. **Recategorización:** no cambia `category`, `specs`, ID ni `attributesOwner`; valida el esquema destino con los valores efectivos y actualiza `categoryId`, asociación y `attributeSchemaVersion` al `schemaVersion` destino; bloquea si faltan requeridos y no hay descarte silencioso.
9. **PATCH de `attributes`:** se interpreta como mapa completo; las claves omitidas se eliminan (ausencia). `expectedSchemaVersion` es obligatorio al escribir atributos; si no coincide, `409 SCHEMA_CHANGED` conservando los valores del usuario. En `dynamic` no se acepta `specs` en la misma escritura.
10. `categoryId` es proyección; la asociación es autoridad.
11. `LEGACY_SPEC_MAP` es una constante de código indexada por `TechnicalType`, sin entrada para `category: null`; la proyección es de lectura y no infiere el tipo técnico por `idPrefix`. Los pares exactos y el `semanticId` de la semilla se fijan en M2 con pruebas.
12. `indexVersion` incrementa solo cuando cambia la pertenencia a categoría, la visibilidad o el conjunto de atributos indexables. Una edición de nombre, precio, stock o garantía no incrementa `indexVersion`.
13. Si el índice está habilitado, toda escritura que cambie el índice incluye el registro SYNC en la misma transacción. No se marca `pending` sin trabajo durable.
14. Los productos `legacy` también se indexan a partir de su proyección `LEGACY_SPEC_MAP` cuando Fase B está habilitada.
15. `attributeIndexState='error'` indica que el producto no converge (por ejemplo `MANIFEST_OVERFLOW` o una discrepancia detectada). No oculta el producto del catálogo general; sí impide presentar una búsqueda por atributo como completa.
16. Toda escritura de producto de una categoría con `maintenance` activo se rechaza mediante una condición transaccional, incluso si la escritura no modifica atributos. La barrera se describe en §9.9. La condición se combina con la actualización de categoría cuando la transacción ya la modifica; si no, añade una acción.
17. Mientras el índice está provisionado pero el flag está apagado, `indexVersion` puede seguir incrementando en cambios indexables; no se crea SYNC. La reactivación exige re-baseline y no presupone que el SYNC anterior represente los cambios hechos con el flag apagado.

## 4.4 Ausencia, nulo y desconocido

Se conserva de 03 y se precisa conforme a PD-02 (2026-12-21):

- La ausencia de clave es "No informado" y es la única representación canónica de la ausencia.
- `false` es un valor presente; `0` también es un valor presente y no se confunde con ausencia.
- `null` es inválido en `specs`, `attributes` y arrays; se rechaza en la frontera y no se convierte en ausencia ni en `false`. No es un mecanismo de borrado.
- Un texto vacío no se persiste (`VALUE_EMPTY` tras canonicalizar); el usuario debe omitir la clave para borrar.
- Un multiselect vacío `[]` se normaliza a **ausencia** antes de persistir: no se guarda `[]`, no genera presencia y `exists=false`.
- Para borrar un valor se omite la clave en el mapa completo de `attributes` enviado en el PATCH (PD-02.9); las claves omitidas se eliminan.
- Los arrays son solo de strings, sin `null`; en `dynamic`, valores únicos y máximo 20; en `legacy` se preserva el array histórico.
- En `specs`, `{}` es válido para «sin especificaciones»; `null` no es válido. No se persisten claves con `undefined`.
- Un filtro negativo no incluye ausentes salvo que el operador lo declare.
- Un atributo no aplicable no aparece.
- El índice no introduce un tercer estado persistido: `false` genera presencia y `[]` normalizado a ausencia no la genera (AC-52).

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

Para la reserva global de `attributeId` (§4.2.2) se añaden los errores con el envelope literal exacto `{"error":{"code":"...","message":"..."}}` —esto es, `{"error":{"code":"<CÓDIGO>","message":"<MENSAJE FIJO>"}}`—, sin campos adicionales y comparado literalmente en pruebas: `400 OPERATION_ID_REQUIRED` → `{"error":{"code":"OPERATION_ID_REQUIRED","message":"operationId es obligatorio"}}`; `403 ATTRIBUTE_CREATE_FORBIDDEN` → `{"error":{"code":"ATTRIBUTE_CREATE_FORBIDDEN","message":"No autorizado para crear atributos con alcance global"}}` (uniforme e idéntico para ID libre u ocupado, evaluado antes de leer la reserva; F-01-R6-01/R7/R8); `403 ATTRIBUTE_RESERVATION_FORBIDDEN` → `{"error":{"code":"ATTRIBUTE_RESERVATION_FORBIDDEN","message":"No autorizado para consultar la reserva"}}` (uniforme para inexistente, otro ámbito o permiso de lectura revocado en `GET .../reservation`); `409 ATTRIBUTE_ID_TAKEN` → `{"error":{"code":"ATTRIBUTE_ID_TAKEN","message":"El attributeId ya está en uso"}}` (mínimo y solo para sujetos con autorización global de creación vigente); `409 OPERATION_ID_CONFLICT` → `{"error":{"code":"OPERATION_ID_CONFLICT","message":"Conflicto de operationId"}}`; `409 ATTRIBUTE_RESERVATION_INCONSISTENT` → `{"error":{"code":"ATTRIBUTE_RESERVATION_INCONSISTENT","message":"Estado de atributo inconsistente"}}`. Estos cuerpos no incluyen campos adicionales —sin `categoryId` propietario, definición, reserva, contadores ni variación por ámbito— y se comparan literalmente en pruebas. La lectura de recuperación conserva su propio `403` uniforme (`ATTRIBUTE_RESERVATION_FORBIDDEN`) y no depende del permiso de creación.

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
- La respuesta de Fase B declara `coverage: 'eventual'` y no afirma completitud. La Fase A puede declarar `complete: true` solo si recorrió completamente su fuente dentro del presupuesto permitido, sin que E/P se agoten antes de terminar el recorrido; si el presupuesto se agota antes de recorrer la fuente, no declara completa y devuelve `FILTER_TOO_EXPENSIVE`.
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

**Nomenclatura de claves (PD-01 ratificada el 2026-12-21):** en todo el documento `PK`/`SK` son **etiquetas lógicas** de partición y ordenación. Los nombres físicos de los atributos de clave de `CATALOG_CATEGORY_ATTRIBUTES_TABLE` y `CATALOG_ATTRIBUTE_INDEX_TABLE` son **`pk`** (HASH) y **`sk`** (RANGE), en minúsculas. `CATALOG_CATEGORY_ATTRIBUTES_TABLE` no tiene GSI y tiene TTL deshabilitado (`reservationExpiresAt` no es TTL); `CATALOG_ATTRIBUTE_INDEX_TABLE` solo existe si P6 se aprueba y su GSI `sync-pending-index` es sparse, con proyección del GSI y `S` fijados en P6/M6. PITR se verifica por su API propia (`DescribeContinuousBackups`/`UpdateContinuousBackups`) y queda sujeto a P8.

La tabla de índice incluye un GSI **sparse** `sync-pending-index` para descubrir trabajo. Para evitar una partición caliente única:

- `gsiPendingPk = 'PENDING#' + shard(productId)`, con `shard = hash(productId) mod S`.
- `gsiPendingSk = epochMillisPadded(nextAttemptAt) + '#' + productId`.
- Solo los SYNC con estado `pending`, `syncing` o `error` llevan esas claves. Los `error` se exponen para alerta; no se reclaman sin revisar el motivo.
- Los workers consultan los `S` shards y procesan los elementos cuyo `nextAttemptAt <= now`; un estado `syncing` con lease vigente no se reclama.
- `S` es un parámetro de operación, no una constante asumida. Se fija en M6 con los datos de M0 y la medición de P11; no se fija en 04. Cambiar `S` exige detener workers y reescribir `gsiPendingPk` de todos los SYNC no sincronizados con un job con checkpoint; no se cambia en caliente.
- SYNC `synced` elimina las claves GSI; el ítem base se conserva hasta la retención operativa.

**Claves de `CATALOG_CATEGORY_ATTRIBUTES_TABLE` (H-06, PD-01 ratificada el 2026-12-21):** `PK`/`SK` son etiquetas lógicas; los nombres físicos de los atributos de clave son **`pk`** (HASH) y **`sk`** (RANGE), en minúsculas. La definición usa `pk = categoryId`, `sk = attributeId` (representación lógica `(categoryId, attributeId)`), con `categoryId`/`attributeId` también como campos de dominio; la reserva global de §4.2.2 usa la misma tabla con `pk = ATTRID#<attributeId>`, `sk = 'RESERVE'`. No se usan `PK=CAT#...`/`SK=ATTR#...` (ni `pk`/`sk` con esos prefijos) en esta tabla: esos prefijos pertenecen exclusivamente a `CATALOG_ATTRIBUTE_INDEX_TABLE`. La tabla de atributos no tiene GSI y tiene TTL deshabilitado (`reservationExpiresAt` es un indicador operativo, no TTL); PITR queda sujeto a P8 y se verifica por su API propia (`DescribeContinuousBackups`/`UpdateContinuousBackups`), nunca con `UpdateTimeToLive`. La migración M4a crea reservas sin cambiar la clave física de las definiciones ni reescribir IDs. La verificación estricta de esquema con `DescribeTable` corresponde a M1 y la tabla de índice sigue condicionada a P6.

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

Los atributos de clave físicos de `CATALOG_ATTRIBUTE_INDEX_TABLE` son `pk` (HASH) y `sk` (RANGE), en minúsculas (PD-01); `PK`/`SK` son etiquetas lógicas. La tabla solo existe si P6 se aprueba; la proyección del GSI y `S` se fijan en P6/M6.

Valor:

```
pk = CAT#<categoryId>#ATTR#<attributeKey>#VAL
sk = V#<typeTag>#<valueCode>#<productId>
```

Presencia:

```
pk = CAT#<categoryId>#ATTR#<attributeKey>#PRESENCE
sk = P#<productId>
```

- `typeTag`: `T` texto, `N` número/entero, `B` booleano, `S` opción. La presencia no usa `typeTag`.
- `valueCode`: para `N`, el código numérico de §9.8; para `B`, `0` o `1`; para `T`/`S`, **huella** `base64url(SHA-256(UTF-8 del valor canónico de `text-canon-v1`))` sin padding, 43 caracteres (R2-04/H-05). No contiene `#`. La huella y su verificación exacta se definen en «Canonicalización versionada y verificación exacta (H-05)». La huella sirve para igualdad y `in`; **no define orden** y no se usan rangos ni prefijos sobre texto/opción.
- **Tamaño de clave (R2-04/H-07):** con `categoryId`/`productId` =64 bytes UTF-8, `attributeKey` =40 bytes ASCII y `valueCode` =43 bytes ASCII, la clave física (`pk` + `sk`; etiquetas lógicas `PK`/`SK`) no supera **230 bytes** y la clave serializada para MANIFEST (`pk` + separador + `sk`) no supera **231 bytes**. Las longitudes se validan en bytes UTF-8 antes de persistir (§4.2); si una clave excediera el límite, se rechaza en la escritura del producto con `INDEX_KEY_TOO_LARGE`; no se trunca ni se hashea la clave completa.
- `productId` no contiene `#` ni U+0000 y se valida por bytes UTF-8; los IDs existentes que lo cumplan se conservan. Si un ID importado lo incumpliera, se rechaza en la importación, no se concatena ambiguamente.
- `pk` de valor y `pk` de presencia son distintas. Aun si un texto tuviera el contenido literal `P#...`, no puede colisionar con presencia porque el espacio de nombres y el prefijo de `sk` son diferentes.
- `exists=true` consulta `pk=...#PRESENCE` con `begins_with(sk, 'P#')`. No infiere presencia de `pk=...#VAL`.
- Las entradas de valor se consultan por prefijo `V#<typeTag>#<valueCode>#`; los rangos numéricos usan el prefijo y un límite superior con `\uFFFF` sobre `productId` para incluir todos los productos del código.

### Canonicalización versionada y verificación exacta (H-05)

La igualdad y `in` de texto (`T`) y opción (`S`) usan una única función determinista, **`text-canon-v1`**, aplicada en la escritura del producto/definición y en la construcción del filtro; no se canonicaliza solo en un lado. La entrada de valor guarda `canonVersion: 'text-canon-v1'`. Cambiar la función exige `text-canon-v2` y migración/reconstrucción del índice; una entrada `v1` no se reinterpreta con `v2`.

`text-canon-v1` se define así:

1. Exigir una cadena Unicode bien formada (sin surrogates sueltos) y sin U+0000; si no, `INVALID_VALUE`.
2. Normalizar a **NFC** con la versión Unicode fijada en el contrato de `v1` (registrada junto al código; no se actualiza de forma silenciosa).
3. Aplicar **case folding Unicode completo**, por defecto e independiente de la configuración regional (sin reglas locales como la turca), y normalizar de nuevo a NFC.
4. Recortar al inicio y al final los caracteres Unicode `White_Space` y colapsar cada secuencia interna de `White_Space` en un único U+0020. No se eliminan diacríticos, no se aplica NFKC y no se equiparan homóglifos ni puntuación.
5. Si el resultado es vacío, rechazar el valor almacenado/opción con `VALUE_EMPTY` y el filtro con `INVALID_FILTER_VALUE`; no crea presencia. El límite de longitud del contrato se valida sobre la forma canónica resultante (`VALUE_TOO_LONG`).
6. `valueRaw` de la entrada guarda exactamente la forma canónica resultante; `valueCode` es `base64url(SHA-256(UTF-8(valueRaw)))` sin padding (43 caracteres ASCII). El producto o la definición conservan el valor de entrada sin reescribirlo en silencio; la forma canónica se usa para comparar e indexar.

Reglas de igualdad, colisión y orden:

- **Igualdad exacta tras huella:** para `eq`, `in` y `contains` de `T`/`S`, se canonicaliza la consulta, se recuperan candidatos por `valueCode` (huella) y, antes de aceptar un candidato, se verifica `candidate.valueRaw === queryCanonical` (igualdad exacta de la cadena canónica), además de `valueType`, `entryType='value'` y el atributo. Un candidato con la misma huella pero `valueRaw` distinto se descarta: es una colisión SHA-256 y no produce un falso positivo. La colisión se registra y alerta; la coincidencia se resuelve solo por igualdad exacta del valor canónico.
- **Colisión en escritura:** si dos valores canónicos distintos del mismo producto y atributo producen la misma huella (por ejemplo, dos opciones seleccionadas en un multiselect), las claves físicas `pk=CAT#<categoryId>#ATTR#<attributeKey>#VAL`/`sk=V#<typeTag>#<valueCode>#<productId>` coincidirían (etiquetas lógicas `PK`/`SK`); la escritura se rechaza con `VALUE_HASH_COLLISION`, sin sobrescribir ni deduplicar en silencio. Entre productos distintos las claves incluyen `productId` y no colisionan; los candidatos falsos los descarta la verificación exacta. Una entrada sin `canonVersion` o sin `valueRaw` canónico no se usa para igualdad hasta migrarla.
- **Sin orden, rangos ni prefijos:** ni `valueCode` ni `valueRaw` se usan para ordenar, `BETWEEN`, `begins_with` o comparación lexicográfica de `T`/`S`; solo hay igualdad exacta canonicalizada. `contains` de opción es igualdad exacta, no subcadena.
- **Pruebas obligatorias (H-05):** NFC/NFD equivalentes, mayúsculas/minúsculas, espacios internos/externos, vacío/solo espacios, diacríticos que no deben colapsar, límite de longitud canónica, colisión forzada con misma huella y `valueRaw` distinto (se descarta el candidato falso y no se devuelve coincidencia) y verificación de que no se usa la huella para orden/rangos/prefijos.

### Entrada de valor

```ts
{
  pk, sk,
  entryType: 'value',
  productId,
  attributeKey,
  valueType: 'text'|'number'|'boolean'|'option',
  valueRaw,                 // cadena canónica exacta en T/S (text-canon-v1); valor canónico en N/B
  valueCode,                // huella (T/S), código numérico (N) o 0/1 (B)
  canonVersion?: 'text-canon-v1', // obligatoria en T/S; versión con la que se generó valueRaw/valueCode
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

- Hay una sola entrada de presencia por `(producto, atributo)` si el atributo tiene al menos un valor: escalar, booleano `false`, número `0`, opción o multiselect no vacío. Un multiselect vacío `[]` se normaliza a ausencia antes de persistir (PD-02.8) y, al igual que un atributo ausente, no genera presencia ni se persiste como `[]`.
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
  pk: `SYNC#${productId}`,
  sk: 'STATE',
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

El lote máximo es **98 acciones de entrada + 2 ConditionCheck = 100**. No se usa `BatchWriteItem` sin condiciones ni escrituras directas fuera de este protocolo. Toda mutación del MANIFEST se cerca con el estado del SYNC: en planificación, chunks y entradas mediante un `ConditionCheck` sobre SYNC; en la finalización, la propia acción `Update` del SYNC lleva las condiciones de versión, estado, `leaseId` y `leaseEpoch`. Un mismo ítem no aparece dos veces en la transacción. El head guarda `leaseId` y `leaseEpoch` del objetivo (§9.3.3); toda escritura condicional del head y de los chunks exige ambos campos del head vigente, además de `targetIndexVersion`, y la doble verificación de lectura los lee y compara.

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
// pk = MANIFEST#<productId>
{
  pk: `MANIFEST#${productId}`,
  sk: 'HEAD',
  appliedIndexVersion,
  targetIndexVersion,
  leaseId,                    // token del lease vigente del SYNC objetivo
  leaseEpoch,                 // epoch del lease vigente; se actualiza junto con leaseId
  knownCount,
  desiredCount,
  desiredEntries: string[],   // objetivo de la versión en curso; acotado por 500
  chunkCount,                 // 0..8
  chunkRefs: string[],        // sk de chunks, p.ej. CHUNK#000
  updatedAt
}

// pk = MANIFEST#<productId>, sk = CHUNK#<000..007>
{
  keys: string[]              // hasta 250 claves por chunk
}
```

- **Toda escritura del head y de los chunks** —planificación, creación inicial, actualización de chunk, finalización, reparación y reconciliación que muta— exige en la condición `targetIndexVersion`, `leaseId` y `leaseEpoch` del head (o `attribute_not_exists(pk)` al crearlo) y se acompaña del `ConditionCheck` del SYNC con `indexVersion`, `state='syncing'`, `leaseId` y `leaseEpoch`. El reclamo actualiza `leaseId`/`leaseEpoch` en el SYNC y el worker nuevo los graba en el head; el worker antiguo no supera esas condiciones. La reconciliación que solo informa es de solo lectura; si repara, adquiere lease y sigue este protocolo.
- **Qué representa cada límite (R2-04):**
  - **500:** entradas derivadas de la **versión vigente** del producto (`desiredEntries`). Es una cuota funcional, validada al escribir el producto y al planificar; no se puede superar con más atributos u opciones.
  - **1.000:** **unión esperada de dos versiones consecutivas** (la anterior y la actual) mientras no se sella la limpieza. No es una cuota adicional ni un objetivo de diseño.
  - **2.000:** **capacidad física** del MANIFEST (8 chunks × 250 claves). Solo se alcanza acumulando claves de intentos fallidos de varias versiones; por ejemplo, cuatro conjuntos deseados maximales y disjuntos (4 × 500) sin sellar. **No se alcanza en una sola versión.**
  - El límite duro es doble: **2.000 claves** y las cotas serializadas derivadas de ellas: **80,000 bytes por chunk, 160,000 bytes por head y 640,000 bytes por el conjunto de 8 chunks**; cada chunk se valida además a **≤250 claves**. La derivación está en §4.2. Las cifras históricas de 2,4 MB y 300 KB se sustituyen por estas cotas justificadas.
- **Control de tamaño de ítem (H-03/H-07/H-09):** una clave del MANIFEST es `pk + '\u0000' + sk` y no supera **231 bytes** (clave física `pk + sk` ≤230 bytes; etiquetas lógicas `PK`/`SK`) con los límites de §4.2/§9.2. El head contiene `desiredEntries` (≤500 claves) y metadatos: se valida **≤160,000 bytes**; los chunks contienen ≤250 claves y se validan **≤80,000 bytes** cada uno; el agregado de chunks ≤640,000 bytes. Se comprueba el tamaño serializado antes de cada escritura; una clave que exceda 231 bytes se rechaza en el producto (`INDEX_KEY_TOO_LARGE`), no se trunca.
- **Exceso:** si un plan exige más de 2.000 claves, más de 8 chunks, un chunk >80,000 bytes, un head >160,000 bytes o un agregado de chunks >640,000 bytes, **no se escribe ninguna entrada ni se borra nada**. Se marca `SYNC.state='error'`, `lastError.code='MANIFEST_OVERFLOW'`, `product.attributeIndexState='error'`; no se marca synced y **no se trunca una lista**.
- **Planificación y mutaciones con fencing (H-03):** la planificación es una transacción atómica que actualiza head + chunks + `ConditionCheck` sobre SYNC. Si el head no existe, se crea con condición `attribute_not_exists(pk)` y se graban en él el `leaseId`/`leaseEpoch` vigentes; si existe, toda escritura del head y de los chunks se condiciona a `targetIndexVersion`, `leaseId` y `leaseEpoch` esperados, y la transacción incluye el `ConditionCheck` del SYNC (`indexVersion`, `state='syncing'`, `leaseId`, `leaseEpoch`). En la finalización y en cualquier mutación del head, la condición exige `leaseId`/`leaseEpoch` vigentes y la acción conserva ambos campos; un reclamo cambia `leaseId` e incrementa `leaseEpoch` en el SYNC y el worker nuevo los fija en el head al planificar/reparar. Las lecturas del head y los chunks usan `TransactGetItems` o doble verificación de `targetIndexVersion`/`leaseId`/`leaseEpoch` y se reintentan si cambiaron; nunca se mezclan versiones. Un head con `chunkCount` incoherente es un error de integridad, no una lista vacía.
- **Recuperación del exceso (D-03):** requiere una operación de reparación con `category.maintenance.kind='index-repair'`, que bloquea todas las escrituras de producto de la categoría. El procedimiento completo —lock, lease, `Scan` consistente, checkpoint durable, reconstrucción y verificación— está en §9.3.3.1. No se trunca ninguna lista ni se declara sincronizado un producto inválido.
- La limpieza usa el MANIFEST; las entradas con `indexVersion` mayor que el trabajo no se tocan.

#### 9.3.3.1 Procedimiento completo de reparación del MANIFEST (D-03)

**Disparadores:** `MANIFEST_OVERFLOW`, head/chunks incoherentes, `MANIFEST_INCONSISTENT`, entradas huérfanas detectadas en inspección, o una reparación solicitada por el operador. La reparación es administrativa, no forma parte del camino normal de sincronización.

**Precondiciones y autorización:** P6 aprobado para la tabla de índice; `category.maintenance.kind='index-repair'` adquirido según §9.9.3; escrituras de producto de la categoría bloqueadas; `repairOperationId`, `leaseId` y `leaseEpoch` vigentes; producto identificado por `productId` y `categoryId`; no se repara un producto sin categoría autoritativa. Si el lock no se adquiere, no se escribe nada.

**Registro de reparación y checkpoint:** se usa un ítem distinto del head/chunks, en la misma partición del MANIFEST:

```ts
// pk = MANIFEST#<productId>, sk = 'REPAIR'
{
  repairOperationId: string,
  phase: 'lock' | 'scan' | 'plan' | 'apply' | 'seal' | 'verify',
  leaseId: string,
  leaseEpoch: number,
  targetIndexVersion: number,
  lastEvaluatedKey?: Record<string, unknown>, // compacto; ≤4 KB serializado
  lastAppliedKey?: string,
  scannedCount: number,
  deletedCount: number,
  putCount: number,
  startedAt, updatedAt,
  lastError?: { code, message, at }
}
```

El checkpoint se escribe con condición sobre `repairOperationId`, `leaseId`, `leaseEpoch` y `phase`; no tiene TTL y no es autoridad de tiempo. Si `lastEvaluatedKey` no cabe en 4 KB, se guardan solo los atributos de clave necesarios; si aun así no cabe, se aborta la reparación con `REPAIR_CHECKPOINT_TOO_LARGE` y se alerta. No se usa un checkpoint de una ejecución cuyo `operationId`/`leaseEpoch` no coincida.

**Alcance del lock y del fencing (D-03/R4):** el lock `category.maintenance.kind='index-repair'` y el fencing por `leaseId`/`leaseEpoch` protegen **todas** las fuentes que determinan `desiredEntries`: el producto, la asociación bilateral, las definiciones de atributos de la categoría (incluidas las que determinan presencia, valores y fan-out), `schemaRevision`/`attributeOrder`/`attributeCount` de la categoría y las entradas del índice. Ninguna escritura de producto, asociación, definición o categoría de esa categoría puede completarse mientras el lock esté vigente; si una escritura intenta completarse, falla por la condición de barrera. La reparación no modifica esas fuentes, pero las bloquea para que el conjunto deseado no cambie entre la reconstrucción, la aplicación y la verificación.

**Pasos:**

1. **Adquirir lock y lease de reparación.** Se actualiza el lock de categoría y el SYNC con un `leaseId` nuevo y `leaseEpoch` incrementado, en transacciones condicionales separadas. El SYNC queda en `syncing` con `repairOperationId`; los workers normales deben ignorarlo mientras el lock y el `repairOperationId` estén vigentes. Si el lock o el lease son tomados por otro job, la reparación falla sin escribir.
2. **Lectura consistente del estado autoritativo.** Se leen el producto, la asociación bilateral y las definiciones de la categoría con `ConsistentRead=true`; se leen head y chunks con `TransactGetItems` o doble verificación de `targetIndexVersion`/`leaseId`/`leaseEpoch`. Se confirma que `product.indexVersion` es el objetivo y que la categoría de la asociación coincide con la del lock.
3. **Inventario del índice con `Scan` consistente y checkpoint.** Se recorre `CATALOG_ATTRIBUTE_INDEX_TABLE` con `Scan`, `ConsistentRead=true`, `Limit` acotado (por ejemplo, 100 ítems o 1 MB por página) y `FilterExpression` que aísla la categoría y el producto (`begins_with(pk, :catPrefix)` y `productId = :pid`, o la condición equivalente sobre los campos persistidos). Se guarda `LastEvaluatedKey` en el checkpoint tras cada página. El `Scan` no es una instantánea global: la barrera de mantenimiento impide cambios del producto/categoría, y el filtro aísla el producto; las escrituras de otras categorías no alteran el conjunto de este producto. No se promete una instantánea global del índice.
4. **Reconstruir el conjunto deseado.** Se calcula desde el producto, la asociación y las definiciones actuales, con las reglas de §9.2: una presencia por atributo con valor y una entrada por valor/opción. Se valida el fan-out ≤500, la clave física ≤230 bytes y la serializada ≤231 bytes, y se canonicaliza texto/opción con `text-canon-v1`. Si el producto excede un límite, se marca inválido y no se declara sincronizado; no se trunca.
5. **Planificar el diff.** Se comparan las claves reales del inventario con las deseadas. Se planifican borrados de entradas del producto que no estén en el conjunto deseado y escrituras de las que falten. No se toca ninguna entrada de otro `productId`; no se borra una entrada con `indexVersion` mayor que `targetIndexVersion`.
6. **Aplicar el diff con fencing.** Se aplican lotes de hasta 98 acciones de entrada + 2 `ConditionCheck` (SYNC y head), con las condiciones de §9.3.2. Cada lote es idempotente y no repite ítem. Tras cada lote se actualiza el checkpoint (`phase='apply'`, `lastAppliedKey`, contadores) con condición de lease/epoch. Si el lote falla, no se sella el MANIFEST y se reintenta desde el checkpoint si el lease/epoch siguen vigentes; si no, se reinicia desde el paso 1.
7. **Reconstruir y sellar el MANIFEST.** Se escribe un head nuevo con `desiredEntries` (≤500), `desiredCount`, `knownCount=desiredCount`, `appliedIndexVersion=targetIndexVersion`, `leaseId` y `leaseEpoch`; se escriben hasta 8 chunks de ≤250 claves y ≤80,000 bytes, con agregado ≤640,000 bytes y head ≤160,000 bytes. La escritura se condiciona a `targetIndexVersion`, `leaseId` y `leaseEpoch` (o `attribute_not_exists` si el head no existe) y al `ConditionCheck` del SYNC. Si el conjunto deseado no cabe, se marca `MANIFEST_OVERFLOW`/producto inválido y no se trunca.
8. **Verificación exacta de igualdad de conjuntos (D-03/R4).** No se usa una muestra ni un recuento como prueba de igualdad. Bajo el mismo lock, `leaseId` y `leaseEpoch`, se ejecuta un segundo `Scan` completo de `CATALOG_ATTRIBUTE_INDEX_TABLE` con `ConsistentRead=true`, paginado y con el mismo `FilterExpression`, con checkpoint `phase='verify'` y `lastEvaluatedKey`. Se construye el conjunto `actual` de claves canónicas del producto (la clave física `pk + '\u0000' + sk`, o su forma canónica equivalente; etiquetas lógicas `PK`/`SK`) y se compara con el conjunto `desired` de `desiredEntries` mediante igualdad exacta de conjuntos: `actual == desired` si y solo si (a) todo elemento de `desired` está en `actual`, (b) todo elemento de `actual` está en `desired` y (c) `|actual| == |desired|`. Las comprobaciones (a) y (b) implican (c), pero el recuento se verifica además como aserción redundante. El recorrido termina solo cuando una página no devuelve `LastEvaluatedKey`; una página parcial, un error de lectura o un `LastEvaluatedKey` pendiente impiden declarar igualdad. Si el `Scan` devuelve un error, se reintenta desde el checkpoint con el mismo `leaseId`/`leaseEpoch`; tras un número acotado de reintentos se marca `REPAIR_VERIFY_FAILED`, se conserva el lock y no se declara `synced`. Si `actual != desired`, se marca `MANIFEST_VERIFY_MISMATCH`, se alerta, no se libera como éxito y no se declara sincronizado; el plan se invalida y solo puede reintentarse bajo el mismo lock con un `repairOperationId`/`leaseEpoch` vigente. Si durante la verificación cambia `leaseId`, `leaseEpoch`, `targetIndexVersion` o `schemaRevision`, se aborta y se reinicia; nunca se compara un conjunto leído bajo una identidad con otro escrito bajo otra.
9. **Finalizar.** Solo si la verificación del paso 8 demuestra igualdad exacta, en una transacción condicional se marca `SYNC.state='synced'`, `PRODUCT.attributeIndexState='synced'`, `indexVersion=targetIndexVersion`, con `leaseId`/`leaseEpoch`; se limpia `repairOperationId` y se libera el lock. Si la finalización falla, se conserva el lock y el checkpoint, y se reintenta; no se declara sincronizado.
10. **Auditoría.** Se registra `repairOperationId`, producto, categoría, versiones, páginas escaneadas, entradas borradas/escritas, resultado de la verificación exacta y motivo. No se registran valores de atributos ni secretos.

**Fallos, reanudación y límites:** si el proceso cae, el lock permanece y se recupera según §9.9.3; el checkpoint solo se reutiliza si `repairOperationId`, `leaseId` y `leaseEpoch` coinciden. Si el checkpoint falta o está corrupto, se reinicia desde el principio. Si la verificación exacta del paso 8 no demuestra igualdad, no se finaliza: se conserva el lock y el checkpoint, se marca `MANIFEST_VERIFY_MISMATCH` o `REPAIR_VERIFY_FAILED` y se alerta. La verificación usa un segundo `Scan` consistente completo, no una muestra ni un recuento aislado. La reparación no modifica producto, asociación, `specs` ni definiciones; solo estado derivado (SYNC, MANIFEST, entradas, checkpoint y lock), y el lock impide que esas fuentes cambien durante la reconstrucción y la verificación. El coste y la duración de los dos `Scan` dependen del tamaño real de la tabla y son **NO DETERMINABLES** en 04-R3; requieren P6 y la ventana de mantenimiento de P11. No se promete un SLA.

### 9.3.4 Expiración de SYNC y reconciliación (A06)

La expiración de un SYNC `synced` no puede borrar el índice; la del `pending/syncing` está prohibida por TTL. La reconciliación se separa en dos modos que no comparten permisos ni efectos (D-04).

**Modo `inspect` (solo lectura, por defecto):**

- No escribe en `PRODUCTS_TABLE`, `CATALOG_CATEGORIES_TABLE`, `CATALOG_CATEGORY_ATTRIBUTES_TABLE` ni `CATALOG_ATTRIBUTE_INDEX_TABLE`: no crea SYNC, no promueve ni borra reservas, no repara MANIFEST y no borra entradas. Solo lee y emite un informe.
- Usa `ConsistentRead=true` para producto, asociación, definiciones, SYNC, MANIFEST, chunks y reservas. Puede usar `Scan`/`Query` con paginación; el checkpoint de inspección es en memoria o en el sistema de jobs, nunca en las tablas del catálogo.
- El informe `ReconciliationReport` contiene `productId`, `categoryId`, `product.indexVersion`, `SYNC.indexVersion`, `MANIFEST.appliedIndexVersion`, claves faltantes/sobrantes, estado de la reserva, resultado de la verificación D-01, acción recomendada y `generatedAt`. No se presenta como reparación ejecutada.
- Si no existe la tabla de índice o P6 no está aprobado, la inspección se limita a producto/asociación/definiciones y declara la parte de índice como no inspeccionable; no inventa cobertura.
- No requiere lock de mantenimiento ni `leaseId`. Puede ejecutarse con permisos de solo lectura y no cambia el estado del catálogo.

**Modo `repair` (con escritura, explícito):**

- Requiere autorización explícita (`mode='repair'`, `repairOperationId`), P6 para la tabla de índice y P7 cuando la reparación afecte a atributos; no se activa por defecto ni por un umbral automático.
- Requiere `category.maintenance.kind='index-repair'` o el lock correspondiente, `leaseId`/`leaseEpoch` vigentes, escrituras de producto bloqueadas y checkpoint durable en las tablas del catálogo. Sin lock no hay reparación.
- Revalida bajo lock el plan de la inspección; no confía en el informe previo. Un cambio de versión, lease, epoch o identidad invalida el plan y obliga a reiniciar.
- Escrituras permitidas: crear/recrear SYNC condicionalmente, promover una reserva `reserved` a `committed` solo si D-01 coincide, borrar una reserva `reserved` solo si la definición no existe y con la recuperación explícita, reparar MANIFEST según §9.3.3.1, limpiar entradas del producto con fencing y escribir el checkpoint/auditoría. Escrituras prohibidas: producto, asociación, `specs`, definiciones de categoría/atributo (salvo la promoción de estado de reserva), precios, stock, imágenes y cualquier modificación de decisiones aprobadas (P1, P2, P3, P4, P8, P9, P10) o ratificadas (PD-01, PD-02), así como resolver decisiones pendientes (P5a, P5b, P5c, P6, P7, P11, P12).
- El modo no cambia a mitad de ejecución. Un `inspect` no puede escribir; un `repair` que pierde el lock/lease se detiene, deja el lock para recuperación §9.9.3 y no continúa con otro modo.
- La reparación de reservas solo puede: (a) promover `reserved → committed` si la definición existe y D-01 coincide; (b) borrar `reserved` sin definición mediante la recuperación explícita; (c) reportar y bloquear cualquier otro estado ambiguo. No borra una reserva con definición, no reutiliza `retired` y no corrige la definición por inferencia.
- La reparación de SYNC puede recrear un SYNC `pending` con la versión actual mediante escritura condicional que no pisa una versión superior. La reparación de MANIFEST sigue §9.3.3.1.
- La limpieza de entradas solo se ejecuta después de un inventario consistente y con el mismo fencing; no borra entradas de `indexVersion` superior ni de otro producto.

**Reglas comunes:**

- La reconciliación de Fase B recorre productos con checkpoint y compara `product.indexVersion`, `SYNC.indexVersion`, `MANIFEST.appliedIndexVersion`, chunks y entradas.
- Si un producto está `synced` y su SYNC expiró, se verifica el MANIFEST/índice; si coincide, no se recrea trabajo. Si discrepa, la inspección lo reporta y la reparación decide.
- Un SYNC expirado nunca se interpreta como sin trabajo. El TTL de un SYNC synced es retención operativa, no fuente de verdad.
- La reconciliación no sustituye al fencing: ninguna escritura de reparación se hace sin lease/epoch y sin las condiciones de §9.3.2.
- No se declara un SLA de inspección ni de reparación; la duración depende del `Scan` y del tamaño real, **NO DETERMINABLE** en 04-R3.

### 9.3.5 Aplicación del diff

1. El worker lee producto, asociación, SYNC y MANIFEST. Verifica versión y lease.
2. Calcula el conjunto deseado y escribe el MANIFEST objetivo con la unión de claves conocidas y deseadas **antes** de tocar el índice, en una transacción con `ConditionCheck` del SYNC.
3. Borra las claves conocidas (chunks) que no estén en `desiredEntries`, mediante lotes con las dos condiciones de §9.3.2.
4. Escribe las entradas deseadas mediante lotes condicionales; nunca `BatchWriteItem` sin condiciones.
5. Actualiza MANIFEST aplicado y finaliza con la transacción de §9.3.1.
6. Si falla en cualquier paso, el MANIFEST conserva la unión y el SYNC queda reclamable. El reintento recalcula el diff sobre esa unión; no quedan entradas huérfanas.
7. Un producto que cambia a una versión superior escribe un SYNC pendiente nuevo y limpia el lease. El worker antiguo no puede escribir, borrar ni finalizar.

**Detección de discrepancias:** el job de reconciliación compara versión, MANIFEST, chunks, lease y entradas. Se ejecuta por lotes con checkpoint. El modo `inspect` es de solo lectura y emite `ReconciliationReport`; el modo `repair` requiere lock, lease/epoch y escritura explícita según §9.3.4. No se declara un SLA.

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
| Asignación masiva existente | 4 por producto | +1 por producto | +1 ConditionCheck por categoría distinta del lote | **5N + C**, con `N` productos y `C` categorías; `N` también limitado por el presupuesto agregado de bytes (se parte por producto) |
| Backfill (M6) | 10 Updates de producto/transacción | +10 Updates SYNC | +1 ConditionCheck por categoría distinta del lote | **20 + C** nominales para hasta 10 productos; el lote se reduce si el presupuesto agregado de bytes no admite 10 |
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

- Ninguna `TransactWriteItems` supera 100 acciones ni ningún ítem los 409,600 bytes (400 KB). El producto se acota a **350,000 bytes** con el estimador conservador de esta sección; una entrada de índice se acota a **4,000 bytes** (valor canónico de texto ≤500 code points × máximo 4 bytes UTF-8 = 2,000, más clave ≤231 bytes, IDs y metadatos); el head del MANIFEST ≤160,000 bytes, cada chunk ≤80,000 bytes y el agregado de chunks ≤640,000 bytes; cada clave del MANIFEST ≤231 bytes (R2-04/H-03/H-07/H-09). Los límites se validan por bytes serializados, no por recuento. No se repite el mismo ítem dentro de una transacción. Producto, asociación, contadores, SYNC, MANIFEST, chunks e índices son ítems distintos.
- **Presupuesto agregado de bytes por `TransactWriteItems` (H-08/D-05):** además del límite de 100 acciones y del límite de 409,600 bytes (400 KB) por ítem, toda transacción satisface `S(T) = Σ b(i) ≤ 3,600,000 bytes`, presupuesto operativo del documento frente al máximo agregado del servicio de 4 MiB (4,194,304 bytes); el margen es ≥594,304 bytes. `b(i)` se calcula con el algoritmo de §9.4.1 y es una **cota superior** del tamaño del ítem completo resultante/leído en cada acción; se cuentan **todos** los ítems de la transacción, incluidas las actualizaciones de contadores, los SYNC/outbox y los `ConditionCheck`; un mismo ítem no se cuenta dos veces porque no puede aparecer dos veces. El estimador se aplica antes de enviar la transacción; si no puede calcularse con todos los atributos persistidos, no se envía. Los `Put`, `Update`, `Delete` y `ConditionCheck` se miden con el estado resultante o inspeccionado correspondiente.
- **Cotas por operación con el presupuesto agregado:** las operaciones de un producto y hasta 8 acciones (alta 6, edición 2, guardar/baja 3, recategorización 8, verificación 2, alta de atributo 3, deprecar 2, reordenar 1, P7 3 finales) quedan acotadas por `350,000 + 7 × 409,600 = 3,217,200 bytes` en el peor caso teórico de ítems de control en el máximo de servicio, por debajo de 3,600,000. La planificación del MANIFEST (head + hasta 8 chunks + `ConditionCheck`) queda acotada por `160,000 + 640,000 + 409,600 = 1,209,600 bytes`; la finalización (head + chunks + SYNC + producto) por `160,000 + 640,000 + 409,600 + 350,000 = 1,559,600 bytes`; la aplicación de entradas (98 entradas × 4,000 + 2 `ConditionCheck` de 409,600) por `392,000 + 819,200 = 1,211,200 bytes`. Las cotas se recalculan si cambia el esquema o el número de ítems.
- **Asignación masiva y backfill con división segura:** para `N` productos se calcula `S(batch)` con el estimador. Asignación masiva: sin barrera, `5N ≤ 100 ⇒ N ≤ 20`; con barrera y `C` categorías, `5N + C ≤ 100`; el peor caso `C = N` exige `N ≤ 16`. Backfill: `20 + C ≤ 30` para 10 productos, por debajo de 100 acciones. En ambos casos el lote nominal se reduce si `S(batch) > 3,600,000`. Ejemplo de backfill con 10 productos de 350,000 bytes, 10 SYNC de 4,000 bytes y 1 condición de categoría de 4,000 bytes: `3,500,000 + 40,000 + 4,000 = 3,544,000` cabe; si cada SYNC midiera 10,000 bytes, `3,500,000 + 100,000 + 4,000 = 3,604,000` excede el presupuesto y el lote se reduce a 9 (`3,150,000 + 90,000 + 4,000 = 3,244,000`). El planificador elige el mayor lote `M ≤ 10` (backfill) o el mayor `N` permitido (masiva) que cumpla acciones y `S ≤ 3,600,000`.
- **Qué se puede dividir y qué no:** un lote de backfill o asignación masiva es un conjunto de unidades atómicas independientes por producto. Si no cabe en una transacción, se parte en varias transacciones por límites de producto; **nunca** se separa el producto de su SYNC/outbox, ni la definición de la reserva/categoría, ni el head de sus chunks y condiciones de lease. Cada transacción parcial confirma atómicamente sus productos con su SYNC y su índice; entre transacciones hay checkpoint durable y el reintento es idempotente por versión/condición, por lo que no se pierde atomicidad ni consistencia por producto. No se promete atomicidad global entre productos de un lote y nunca se deja un producto sin su SYNC en la misma transacción.
- **Overflow de transacción:** si la unidad mínima indivisible o incluso un único producto con sus ítems obligatorios supera `3,600,000 bytes`, la operación se rechaza antes de escribir con `TRANSACTION_SIZE_LIMIT_EXCEEDED` (o `PRODUCT_ITEM_TOO_LARGE` si el ítem excede 409,600 bytes = 400 KB); se registra el error, se detiene el lote y se alerta. No se truncan ítems, no se omiten condiciones y no se confirma parcialmente la unidad indivisible. El backfill marca el producto/lote como `error` y no lo presenta sincronizado; la reparación sigue §9.3.3/§9.9.
- Los recuentos de 03 pasan a ser los de esta tabla; no se declara ninguno validado sin enumerar sus acciones y su tamaño agregado.
- El bloqueo/desbloqueo de mantenimiento es una operación separada. No se usa si P6/P7 no se aprueban; en ese caso las escrituras no llevan la condición y los totales aplicables son los de la columna base.

### 9.4.1 Estimador de tamaño DynamoDB (D-05)

El estimador se aplica al **mapa de atributos DynamoDB** del ítem, no al JSON de transporte, al payload HTTP ni a `JSON.stringify().length`. Sea `B(s)` la longitud en bytes UTF-8 de una cadena, `D(n)` el número de dígitos de la representación decimal sin signo y `n` el número de elementos de una colección.

**Funciones de tamaño:**

| Tipo DynamoDB | `sizeValue(v)` | Motivo |
|---|---:|---|
| `S` (string) | `B(v)` | Bytes UTF-8 exactos; no se usa `.length` de JavaScript. |
| `N` (number) | `1 + D(v)` | Cota superior de «1 byte por cada dos dígitos significativos + 1»; se cuentan todos los dígitos. |
| `B` (binary) | `len(v)` | Bytes binarios exactos. |
| `BOOL` | `1` | Tamaño documentado. |
| `NULL` | `1` | Tamaño documentado. |
| `L` (list) | `4 + 2·n + Σ sizeValue(e)` | El servicio usa 3 + 1 por elemento; 4 + 2 es mayor o igual. |
| `M` (map) | `4 + 2·n + Σ (B(k) + sizeValue(v))` | Incluye nombres de clave y valores; 4 + 2 por entrada es mayor o igual. |
| `SS`/`NS`/`BS` (set) | `4 + 2·n + Σ sizeValue(e)` | 3 + 1 por elemento documentado; 4 + 2 es mayor o igual. |
| ausente/`undefined`/función/símbolo | rechazo `SIZE_ESTIMATOR_UNKNOWN` | No se puede demostrar cota; no se envía. |

`sizeAttr(name, value) = B(name) + sizeValue(value)`, contando el nombre del atributo tal como se persiste.

**Tamaño de ítem y de transacción:**

```
b(item) = 100 + Σ sizeAttr(name, value) sobre TODOS los atributos persistidos
```

Los 100 bytes son un margen fijo por ítem para evolución de esquema y redondeos; no sustituyen la enumeración de atributos. Se incluyen también los campos desconocidos conservados por V1 en `raw`; no se estima solo el esquema V2.

Para cada acción:

- `Put`: `b(resulting)`.
- `Update`: `b(i) = max(b(current), b(resulting))`; si el ítem actual no puede leerse o el resultado no puede construirse con todos sus campos, se lee con `ConsistentRead=true`; si aun así es desconocido, se rechaza la transacción con `SIZE_ESTIMATOR_UNKNOWN`.
- `Delete` y `ConditionCheck`: `b(current)`; si el ítem no existe, se usa la cota del ítem que se pretendía inspeccionar y, si no puede determinarse, se rechaza.
- Si el mismo ítem aparece en varias acciones, se cuenta una sola vez y se usa el máximo de sus estados; DynamoDB prohíbe dos acciones sobre el mismo ítem en una `TransactWriteItems`.

`S(T) = Σ b(i)` sobre los ítems únicos de la transacción. Se valida antes de enviar: si `S(T) > 3,600,000`, se reduce el lote o se parte por producto; si una unidad indivisible supera el presupuesto, se rechaza con `TRANSACTION_SIZE_LIMIT_EXCEEDED`; si un ítem supera 409,600 bytes (400 KB), se rechaza con `PRODUCT_ITEM_TOO_LARGE`/`ITEM_TOO_LARGE`. Nunca se envía una estimación parcial ni se trunca un ítem para que quepa.

**Límite de servicio y cota interna (D-05/R4):** el límite de DynamoDB es **400 KB = 409,600 bytes** por ítem. Por tanto, 409,600 bytes están en el límite y 409,601 bytes lo exceden; 400,001 bytes **no** exceden el límite de servicio. La cota interna de producto se mantiene en **350,000 bytes**, con un margen de **59,600 bytes** respecto al límite de servicio; esa cota es una decisión operativa del documento, más estricta que el límite del servicio, y no se confunde con él. El margen absorbe evolución de esquema, redondeos del estimador y diferencias de serialización; se revisa en M6 con tamaños reales. El límite agregado de la transacción sigue siendo 4 MiB (4,194,304 bytes) y el presupuesto operativo 3,600,000 bytes.

**Demostración de que no subestima (bajo el modelo documentado de DynamoDB):**

1. **Valores:** por casos de la tabla, `sizeValue(v) ≥` tamaño real del valor. Para `N`, el tamaño real es aproximadamente `1 + ceil(D/2)` y `1 + D ≥ 1 + ceil(D/2)`. Para listas, mapas y sets, el tamaño real es `3 + n + Σ` y `4 + 2n + Σ ≥ 3 + n + Σ`. Para `S`, `B`, `BOOL` y `NULL` la cota es exacta.
2. **Atributos:** el tamaño real de un atributo es `B(name) + tamaño real del valor`; por el paso 1, `sizeAttr ≥` ese tamaño.
3. **Ítem:** `b(item) = 100 + Σ sizeAttr ≥ Σ tamaño real = tamaño real del ítem`, porque `100 ≥ 0` y la suma es monótona.
4. **Acción:** el ítem que DynamoDB cobra es el resultante (`Put`/`Update`) o el inspeccionado (`Delete`/`ConditionCheck`). `max(current, resulting)` es mayor o igual que cualquiera de los dos; si no se conoce, se rechaza. Por tanto `b(i) ≥` tamaño real del ítem de la acción.
5. **Transacción:** `S(T) = Σ b(i) ≥ Σ tamaño real = tamaño agregado real`. Como `S(T) ≤ 3,600,000 < 4,194,304`, la transacción queda dentro del máximo de 4 MiB.

**Condiciones de validez de la demostración:** se enumeran todos los atributos persistidos, incluidos los desconocidos; se usa `B` (UTF-8) y no `.length`; no hay valores opacos; el modelo de tamaño de DynamoDB es el documentado. Si el servicio cambia su modelo, el estimador se revalida y se versiona; no se afirma una cota contra cambios no documentados. Si no se cumple alguna condición, la transacción no se envía (`SIZE_ESTIMATOR_UNKNOWN`), por lo que no se produce una subestimación silenciosa.

**Ejemplo:** 10 productos de 350,000 bytes + 10 SYNC de 4,000 + 1 condición de 4,000 = `3,544,000` cabe; con SYNC de 10,000 = `3,604,000` excede y el lote se reduce a 9 = `3,244,000`. El estimador se aplica a los ítems completos, no solo a los campos modificados.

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

- **Fase A:** lectura de la autoridad y filtrado en memoria dentro del presupuesto. Se acumulan coincidencias únicas hasta reunir la página o agotar la fuente. Una página interna con pocos resultados no se presenta como completa: se continúa con más páginas/lecturas mientras queden presupuesto y cursor. **La fuente agotada (`complete=true`) solo se declara si el recorrido terminó dentro del presupuesto permitido (E/P y 10 páginas Query/Scan) sin agotarlo antes de terminar la fuente; agotar el presupuesto antes de terminar la fuente nunca completa y devuelve `FILTER_TOO_EXPENSIVE`.** Si el presupuesto se agota antes de reunir una página completa, tampoco se entrega página parcial como completa.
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
  pk: `QUERY#${snapshotId}`, sk: 'HEAD',
  contextHash, schemaVersion, schemaRevision, indexContext,
  snapshotAt, createdAt, expiresAt,   // TTL operativo
  pageCount,                          // 1..10
  candidateCount,                     // <= 2000
  planVersion,                        // versión del plan de colección
  planDigest                          // no contiene secretos
}

// Página, sk = PAGE#000..009
{
  pk: `QUERY#${snapshotId}`, sk: `PAGE#${page}`,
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

El orden lexicográfico de `valueCode` coincide exactamente con el orden numérico. Valores equivalentes (`12`, `12.0`, `12.00` con distinto `decimals` permitido) producen el mismo entero escalado dentro del mismo atributo; el cambio de `decimals` de un atributo con valores es index-breaking y requiere migración. Cero es un `N=0` único. No hay representación separada para ausencia: la ausencia no genera entrada de valor; la presencia se representa con la entrada de presencia bajo `pk=...#PRESENCE`, `sk=P#<productId>` (§9.2; etiquetas lógicas `PK`/`SK`).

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
- **M4b:** escritura dinámica, barrera de mantenimiento y ganchos de SYNC; gate de V0 activo; contrato de accesibilidad y umbral de bundle versionado de F6 (AC-55/AC-56) verificados en esta fase. El índice no se enciende hasta M6.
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
- MANIFEST en 8 chunks y 2.000 claves; planificación atómica de head+chunks; exceso = `MANIFEST_OVERFLOW`, sin truncar. **R2-04/H-03/H-07/H-09:** cada clave ≤231 bytes (clave física ≤230 bytes), cada chunk ≤250 claves y ≤80,000 bytes, head `desiredEntries` ≤500 claves y ≤160,000 bytes, agregado de chunks ≤640,000 bytes; el head guarda `leaseId` y `leaseEpoch`, y toda escritura condicional del head/chunks exige ambos; cuatro versiones maximales disjuntas con sync fallido alcanzan 2.000 y la reparación reconstruye sin truncar. **H-03:** tras el reclaim, un worker antiguo falla la mutación/cambio de chunk por `leaseEpoch`/`leaseId`; las lecturas con doble verificación detectan el cambio de epoch.
- **Transacciones por operación (H-08):** máximo 100 acciones, máximo 409,600 bytes (400 KB) por ítem y agregado `S(T) ≤ 3,600,000 bytes` contando todos los ítems (incluidos `ConditionCheck`, contadores y SYNC); lotes de backfill y asignación masiva se reducen/parten por producto según el presupuesto; overflow rechaza sin escritura parcial y se alerta.
- **Límites de clave en bytes (H-07):** IDs multibyte de 32 caracteres `é` (64 bytes) se aceptan y 33 (66 bytes) se rechazan antes de persistir; `猫` (3 bytes) admite 21 caracteres (63 bytes) y rechaza 22 (66 bytes); `attributeKey` solo ASCII ≤40 bytes; clave >231 bytes rechazada con `INDEX_KEY_TOO_LARGE`, sin truncar.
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
- **Transacciones por operación: máximo 100 acciones, máximo 409,600 bytes (400 KB) por ítem y agregado ≤3,600,000 bytes por `TransactWriteItems` (máximo del servicio 4 MiB); lotes con barrera, recálculo y división segura por producto.**

## 12.4 Pruebas de filtros y autoridad (A17)

- `eq`, `min`, `max`, `in`, `contains`, `exists`, `neq`, multiselect exacto, booleanos.
- `neq` no incluye ausentes y usa el universo correcto.
- `exists=false` no se deduce de entradas de valor; fase A o rechazo.
- **Presencia:** `exists=true` consulta el espacio de nombres `PRESENCE`; una entrada de valor con texto `P#...` no la satisface. Un booleano `false` y un número `0` tienen presencia y valor; un multiselect vacío `[]` se normaliza a ausencia antes de persistir y no tiene presencia (no se persiste `[]`), y un atributo ausente tampoco.
- **Colisiones:** claves de valor y presencia de diferentes atributos/productos no colisionan; se prueban textos que imitan prefijos y valores con `#`/base64.
- **Canonicalización versionada (H-05):** NFC/NFD equivalentes, mayúsculas/minúsculas con case folding independiente de configuración regional, espacios internos/externos, vacío/solo espacios rechazado, diacríticos que no deben colapsar, `canonVersion` persistido y comprobación de igualdad exacta de `valueRaw` tras recuperar por `valueCode`; colisión forzada (misma huella, `valueRaw` distinto) descarta el falso candidato, `VALUE_HASH_COLLISION` en dos valores distintos del mismo producto/atributo, y la huella no se usa para orden, rangos ni prefijos.
- `contains` no hace substring.
- Combinaciones contradictorias se rechazan antes de consultar.
- Producto recategorizado pendiente no sale en la categoría antigua; no se afirma completo en la nueva.
- Discrepancia asociación/proyección: el índice no publica el producto bajo la categoría equivocada.
- `attributeIndexState` no oculta el producto en listado general.
- **Cobertura (A17/H-04):** Fase A declara `complete=true` solo si recorrió completamente su fuente dentro del presupuesto permitido, sin agotar E/P (ni las 10 páginas Query/Scan) antes de terminar, y no quedó trabajo pendiente. Fase B nunca declara completitud: su cobertura es `eventual`. Si el presupuesto se agota antes de recorrer la fuente, ninguna fase declara completa y se devuelve `FILTER_TOO_EXPENSIVE`. La condición correcta es "presupuesto agotado antes de terminar la fuente **o** índice eventual ⇒ no completa"; no se invierte. Se prueban los dos casos: fuente agotada dentro del presupuesto y presupuesto agotado antes de terminar la fuente.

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
| A01 | Gramática `core:`/`custom:`; `custom:<attributeId>` con ID válido, inválido, vacío y colisión; dos altas concurrentes en categorías distintas | Rechaza inválidos; una sola alta concurrente confirma y la otra recibe `ATTRIBUTE_ID_TAKEN`; no trunca ni hashea silenciosamente. Fila histórica: toda alta y reintento de este caso se ejecuta bajo autorización global vigente `catalog.attributes.create`+`catalog.attributes.read` (R7/R8); sin ella la respuesta es `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme antes de leer la reserva |
| A02 | Entrada generada con `schemaVersion` anterior; cambio index-compatible y cambio index-breaking con valores | La compatible se lee con definición actual; la incompatible no se reinterpreta |
| A03 | Worker N intenta `Put`/`Delete` de una entrada que N+1 ya borró | Falla por fencing; no resucita ni recrea |
| A04 | Worker N intenta planificar/mutar chunks después de que N+1 cambió el MANIFEST | Falla la mutación; head y chunks no quedan incoherentes |
| A05 | `S` shards con concentración; workers consultan todos; re-shard con writers detenidos | No hay una única partición caliente; se consultan todos los shards; re-shard no deja pendientes huérfanos |
| A06 | SYNC synced expirado; producto pendiente sin SYNC; discrepancia | Se verifica o recrea; nunca se asume sincronizado |
| A07 | MANIFEST con 2.000 claves y plan que excede claves o bytes; reparación | No trunca; `MANIFEST_OVERFLOW`; clave ≤231 bytes, chunk ≤250 claves y ≤80,000 bytes, head ≤160,000 bytes, agregado ≤640,000 bytes; head con `leaseId`/`leaseEpoch`; reparación con lock y fencing |
| A08 | BatchGet con 100 claves, UnprocessedKeys, Query/Scan y reintentos; se supera E o P o 3 reintentos | Se contabiliza correctamente y devuelve `FILTER_TOO_EXPENSIVE` sin página parcial |
| A09 | Escritura concurrente con lock de eliminación; lectura inconsistente; lease vencido; takeover | La escritura falla; no se borra sin lecturas consistentes; el lock no se libera solo; el job antiguo no finaliza |
| A10 | Snapshot con 2.000 candidatos, 10 páginas, datos que cambian, página caducada | Las páginas son estables; no hay duplicados; datos nuevos no se incorporan; página faltante = cursor expirado |
| A11 | Lease expira mientras se aplica un lote; worker antiguo sigue ejecutando; reloj atrasado antes y después del reclaim | Antes del reclaim la ventana se documenta y la unión reconcilia; después el epoch/lease lo rechaza; no finaliza ni marca synced |
| A12 | Rollback V2→V1 y rollback V0; V1 sin gate V0; V0 con campo nuevo | Se distinguen; V1 preserva; V0 bloquea |
| A13 | Rotación con dos claves; revocación; `kid` desconocido; keyring vacío | Convivencia de 24h; revocación inmediata; fallo cerrado |
| A14 | Inyección en admin, tool fuera de allowlist, intento de lectura de campos internos, salida no estructurada | El contenido no cambia reglas/permisos; el tool no se ejecuta; no se exponen campos; se registra el rechazo |
| A15 | Booleano false, número 0, multiselect vacío (`[]` normalizado a ausencia antes de persistir), escalar, opción, `exists=false` y texto con prefijo de presencia | Presencia solo si hay valor; `false`/`0` presentes; `[]` no se persiste ni genera presencia; no se deduce de valores; no hay colisión |
| A16 | Flag apagado con SYNC pendiente; encendido con re-baseline; reinicio; flag mixto; estado error | No se pierde trabajo; se re-baseline; no se reanuda con modo mixto ni con error no tratado |
| A17 | Fase A con fuente agotada dentro del presupuesto, Fase A con presupuesto agotado antes de terminar la fuente, Fase B | Solo A con la fuente agotada dentro del presupuesto declara completa; presupuesto agotado antes de terminar la fuente → no completa y `FILTER_TOO_EXPENSIVE`; B nunca declara completa |
| A18 | Valores con `#`, texto `P#...`, opciones binarias y rangos numéricos | Valor y presencia no colisionan; rangos incluyen/excluyen correctamente |

## 12.10 Pruebas contractuales de la auditoría R2 y del ciclo final D-01–D-05

Todas son pruebas descritas para una fase autorizada; no se ejecutaron en esta corrección documental. Las filas R2-01–R2-05 corresponden a la auditoría R2; las filas H-01–H-10 a la corrección R3; las filas D-01–D-05 al ciclo documental final; la fila F-01-R6-01 a la corrección focalizada R7; y las filas F-01-R7-01–F-01-R7-04 a la corrección focalizada R8.

| Hallazgo | Prueba documental | Resultado que debe fallar si hay defecto |
|---|---|---|
| R2-01 | Dos altas concurrentes del mismo `attributeId` en categorías distintas; mismo `operationId` con otra categoría o payload; reintento idempotente; reserva `reserved` abandonada de importación con y sin definición; carrera importación/recuperación; migración con atributo sin reserva | Una sola confirma; la otra recibe `409 ATTRIBUTE_ID_TAKEN`; misma categoría y `requestHash` con el mismo `operationId` es idempotente; otro `operationId`/payload produce `409 OPERATION_ID_CONFLICT`; la recuperación explícita solo borra si `state='reserved'` y no existe definición, sin usar reloj de cliente; no combina dos acciones sobre la reserva; sin reserva no se habilita el alta; un ID `retired` no se reutiliza. Fila histórica: toda alta y reintento se ejecuta bajo autorización global vigente `catalog.attributes.create`+`catalog.attributes.read` (R7/R8); sin ella la respuesta es `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme antes de leer la reserva, sin `409` |
| R2-02 | Worker con reloj atrasado antes y después del reclaim; transacción retrasada que cruza el vencimiento; reclamo que incrementa `leaseEpoch`; renovación y finalización condicionales | Antes del reclaim se documenta la ventana y el worker nuevo reconcilia la unión; después del reclaim falla por epoch/lease; el antiguo no finaliza ni marca synced; no se afirma exclusión por la sola comparación temporal |
| R2-04 | Texto/opción máximo: `valueCode` de 43 caracteres ASCII y clave física ≤230 bytes / serializada ≤231 bytes; chunk con 250 claves y ≤80,000 bytes; head ≤160,000 bytes; agregado de chunks ≤640,000 bytes; cuatro versiones maximales disjuntas con sync fallido; plan que excede claves o bytes | 500/1.000/2.000 se distinguen; exceso de claves, chunks, bytes o clave >231 → `MANIFEST_OVERFLOW` o `INDEX_KEY_TOO_LARGE`; no se trunca; la reparación reconstruye ≤500 claves y cabe |
| R2-05 | `BatchGetItem` de 100 claves; 30 `UnprocessedKeys` en reintento; cuarto reintento; presupuesto agotado antes de completar la página | 100 claves = 1 P/100 E; 30 no procesadas = +1 P/+30 E; no hay doble conteo dentro de una llamada; el cuarto reintento → `FILTER_TOO_EXPENSIVE`; no se entrega página parcial ni se crea snapshot parcial |
| R2-03 (documental) | **No es una prueba ejecutable.** Verificación documental en el registro R3, sección C.2: AC-55/AC-56 respaldados en §12.6 y §15; F6 y §16 asignan M4b; §12.10 no contiene prueba ejecutable de R2-03 | La trazabilidad no atribuye a §12.10 una prueba inexistente; la fase de F6 es uniforme (M4b); el umbral de bundle y el set de accesibilidad no aprobados figuran pendientes en §17 |
| H-01 | Reserva con `categoryId`/`requestHash`/`operationId`/`reservationId`; reintento con la misma y con distinta categoría o payload | La condición de la reserva y las transacciones de importación/recuperación vinculan categoría y payload; un conflicto devuelve `409` sin crear definición; nunca dos acciones sobre el mismo ítem |
| H-02 | Recuperación explícita de `reserved` con/sin definición; carrera con importación; estados ambiguos; reloj de cliente atrasado/adelantado | Solo la recuperación condicional borra la reserva cuando no hay definición; si existe se promueve condicionalmente; la carrera serializa en DynamoDB; el reloj no autoriza liberar; los estados ambiguos bloquean con `409`; sin `ConditionCheck` y `Update`/`Delete` sobre la misma reserva |
| H-03 | Planificar/mutar head y chunks con `leaseEpoch` obsoleto; reclaim seguido de mutación/finalización del worker antiguo; doble verificación lee `leaseId`/`leaseEpoch` | Todas las escrituras/condiciones del head/chunks exigen `leaseEpoch` vigente; el antiguo falla; el head guarda ambos campos; la lectura detecta cambio y reintenta |
| H-04 | Fase A que agota la fuente dentro del presupuesto; Fase A cuyo presupuesto se agota antes de terminar la fuente; Fase B | Solo la primera declara `complete=true`; la segunda devuelve `FILTER_TOO_EXPENSIVE` y no completa; Fase B nunca completa; AC-37 coincide con §9.5 y §12.4 |
| H-05 | NFC/NFD, mayúsculas/minúsculas, espacios, vacío, diacríticos; colisión forzada SHA-256 mayor/menor; consulta por `valueCode` | Misma forma canónica en escritura y consulta; vacío rechazado; candidato con `valueRaw` distinto se descarta; colisión en mismo producto/atributo → `VALUE_HASH_COLLISION`; la huella no se usa para orden/rangos/prefijos |
| H-06 | Leer/escribir definición y reserva en `CATALOG_CATEGORY_ATTRIBUTES_TABLE`; verificación de esquema M1; migración M4a | Claves físicas `pk`/`sk` en minúsculas (`PK`/`SK` etiquetas lógicas): definición `pk=categoryId`, `sk=attributeId` (con ambos también campos de dominio); reserva `pk=ATTRID#<attributeId>`, `sk='RESERVE'`; sin `PK=CAT#...`/`SK=ATTR#...` en esa tabla; `DescribeTable` verifica `pk` HASH/`sk` RANGE, sin GSI, TTL deshabilitado y PITR por su API propia (sujeto a P8); la migración no cambia la clave física ni reescribe IDs |
| H-07 | IDs y claves multibyte (32/33 `é`, 21/22 `猫`, `cat-ñandú`); `attributeKey` no ASCII; importación | Límites validados en bytes UTF-8 antes de persistir; claves >230/231 bytes rechazadas con `INDEX_KEY_TOO_LARGE`; sin truncar ni hashear IDs |
| H-08 | Backfill de 10 productos ≈350,000 bytes con SYNC; asignación masiva; planificación/finalización; transacción sobre presupuesto | `S(T) ≤ 3,600,000 bytes` contando todos los ítems; lote se reduce o parte por producto sin separar producto/SYNC; overflow → rechazo sin escritura parcial; ninguna transacción supera 100 acciones ni 409,600 bytes (400 KB)/ítem |
| H-09 | 2.000 claves, chunk máximo 250 claves, head 500 claves; límites por bytes y por recuento | Cotas justificadas (≤80,000/chunk, ≤160,000/head, ≤640,000 agregado) y sustituyen 2,4 MB/300 KB; el máximo real de claves no queda por encima de las cotas; sin truncar |
| H-10 | Trazabilidad de AC-55/AC-56/F6 entre registro, E4, E5, §12.6, §12.10, §15 y §16 | AC-55/AC-56 respaldados en §12.6/§15; R2-03 es fila documental no ejecutable; F6 y §16 asignan M4b de forma uniforme; no se declara prueba ejecutada |
| D-01 | Reserva `reserved` con definición ya creada: coincidencia y discrepancia de `creationOperationId`/`creationRequestHash`/`creationReservationId` y `creationSource`; definición legada sin procedencia; promoción con payload alterado | Solo se promueve si los tres campos de identidad coinciden exactamente con la reserva y la operación y `creationSource` es `admin` o `import`, condiciones exigidas en el `ConditionCheck` atómico de la definición; una discrepancia no escribe y devuelve `409 ATTRIBUTE_RESERVATION_INCONSISTENT`; la definición legada se migra con `creationSource='legacy-migration'` antes de habilitar altas y no promueve reservas |
| D-02 | Mismo `operationId` en dos `attributeId` distintos; `operationId` de 15/16/128/129 caracteres y no ASCII; solicitud sin `operationId`; respuesta inicial perdida; reintento con mismo payload; cambio de categoría, payload o `reservationId`; reintento tras recuperación que borró la reserva; lectura de recuperación sin credencial (401), con credencial sin permiso (403), sobre `attributeId` inexistente y sobre `attributeId` de otro usuario/tenant/categoría (mismo 403 uniforme, mismo código/estructura/mensaje, sin revelar existencia ni `reservation:null`), con comodines/listados/parámetros de ámbito, con reserva y definición incoherentes (409 `ATTRIBUTE_RESERVATION_INCONSISTENT` sin datos internos) y con respuesta mínima de solo lectura | El alcance es `(attributeId, operationId)` y dos atributos pueden reutilizar el mismo texto sin colisión; 16–128 ASCII válido y fuera de rango rechazado; el cliente genera y conserva el `operationId` antes del primer envío y el servidor rechaza la ausencia con `400 OPERATION_ID_REQUIRED`; si se pierde la respuesta, el cliente reintenta con el mismo `operationId` o recupera el estado por `attributeId` en solo lectura; la lectura de recuperación exige JWT/sesión admin validada server-side (401), autorización explícita (403), aislamiento por usuario/tenant/categoría con resultado uniforme `403` idéntico para inexistente y otro ámbito (sin revelar existencia) y un único `attributeId` sin comodines ni listados, con `ConsistentRead=true`; devuelve estado/definición/procedencia coherente o `409 ATTRIBUTE_RESERVATION_INCONSISTENT` uniforme sin datos internos si reserva y definición no concuerdan; no crea ni modifica nada; idempotente mientras exista la reserva; cambio de categoría/payload/`reservationId` → `409 OPERATION_ID_CONFLICT`; tras la recuperación se declara que la idempotencia ya no puede garantizarse |
| D-03 | MANIFEST con exceso de claves/bytes; `Scan` que cambia entre páginas; checkpoint tras fallo del reparador; reparación concurrente con escritura normal; verificación final por muestra o recuento | La reparación usa lock/lease que cubre producto, asociación, definiciones y categoría, `Scan` consistente, persiste checkpoint en `pk=MANIFEST#<productId>`/`sk='REPAIR'`, reconstruye ≤500 claves y verifica con un segundo `Scan` completo la igualdad exacta de conjuntos (todos los deseados presentes, todos los reales deseados y recuento igual) antes de finalizar; un fallo reanuda desde checkpoint; sin truncar; un worker sin lease/epoch no escribe; la reparación concurrente no pierde entradas |
| D-04 | Ejecutar `inspect` y comprobar que no hay escrituras en tablas de catálogo; intentar reparar en modo `inspect`; cambiar de modo en ejecución; `repair` sin lock/lease/checkpoint | `inspect` es solo lectura; `repair` exige lock, lease/epoch, checkpoint y escrituras permitidas; no se cambia de modo en ejecución; sin precondiciones no se repara |
| D-05 | Ítem con números de 38 dígitos, texto multibyte, listas/mapas/sets, binario, `NULL`/`BOOL`, campos desconocidos V1; update con estado actual desconocido; límites 3,599,999/3,600,000/3,600,001 y 409,599/409,600/409,601 bytes | El estimador §9.4.1 es cota superior del tamaño real en cada caso; el update usa `max(antes, después)`; un estado desconocido no se estima a la baja y se rechaza con `SIZE_ESTIMATOR_UNKNOWN`; 3,600,000 cabe y 3,600,001 se rechaza antes de enviar, sin escritura parcial; 409,600 bytes están en el límite de servicio y 409,601 lo exceden; 400,001 no exceden el límite de servicio |
| F-01-R6-01 | Alta con `attributeId` libre, ocupado en el ámbito autorizado y ocupado en otro ámbito, ejecutada por un sujeto con y sin el par `catalog.attributes.create`+`catalog.attributes.read` global; alta por sujeto de solo ámbito; paso 1 y paso 2 de importación sin permiso global; reintento idempotente de la misma operación; comparación literal de código HTTP, envelope, mensaje y cuerpo de las respuestas | Sin permiso global vigente, todo alta devuelve exactamente el mismo `403 ATTRIBUTE_CREATE_FORBIDDEN` con el envelope literal de §5.4 para ID libre y ocupado, sin leer la reserva y sin `409`; con el par global, el ID libre confirma y el ocupado devuelve `409 ATTRIBUTE_ID_TAKEN` mínimo con envelope literal (sin `categoryId`, definición, reserva ni contadores); el reintento idempotente devuelve el resultado confirmado sin escribir; ningún camino permite enumerar la existencia de un ID fuera del ámbito |
| F-01-R7-01 | Reintento idempotente con el par global vigente y con permiso revocado entre la operación inicial y el reintento; revocación de `catalog.attributes.create` o de `catalog.attributes.read`; reintento con el permiso histórico ya revocado; comparación literal de respuestas | Con el par vigente devuelve el resultado confirmado sin escribir; con permiso revocado devuelve el mismo `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme antes de leer la reserva, no devuelve el resultado confirmado y no escribe; la revocación surte efecto en la siguiente solicitud sin caché de decisión |
| F-01-R7-02 | Paso 1 y paso 2 de importación sin y con `catalog.attributes.create`+`catalog.attributes.read` globales vigentes; worker/importador sin el par; revocación entre el paso 1 y el paso 2 | Sin el par vigente, ambos pasos y el worker sin permiso reciben el mismo `403` uniforme antes de leer la reserva, sin excepción de rol; con el par continúan; la revocación entre pasos rechaza el paso 2 con `403`, deja la reserva `reserved` y no crea definición |
| F-01-R7-03 | M4a con principal de migración válido, sin credencial, con credencial caducada o revocada; interrupción a mitad de unidad y reanudación; intento de ruta bootstrap, script o escritura directa | Cada unidad y cada reanudación valida el par global vigente antes de leer o escribir; sin autorización rechaza con `403` uniforme, alerta y cero reservas escritas; con autorización la transacción es atómica, respeta D-01, no duplica reservas ni definiciones y la reanudación no omite validaciones; la ruta directa sin validación es rechazada |
| F-01-R7-04 | Comparación literal de status, envelope, código y mensaje de cada `403` y `409`; `GET` de recuperación sin permiso o con lectura revocada; AC-43 y trazabilidad en los seis documentos | Cada respuesta coincide literalmente con el envelope de §5.4; el `GET` conserva su `403 ATTRIBUTE_RESERVATION_FORBIDDEN` uniforme independiente del permiso de creación; AC-43 y la trazabilidad reflejan R8 sin alterar 56 AC ni la distribución 45/11/0 |

R2-03 figura como fila documental no ejecutable; su verificación de trazabilidad consta en el registro R3, sección C.2. Las pruebas de H-01–H-10 y D-01–D-05 son descritas para fases autorizadas y no se ejecutaron en esta corrección documental.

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
| Cobertura declarada incorrectamente | Falsa completitud | Fase A solo completa si agota la fuente dentro del presupuesto permitido sin agotar E/P antes de terminar; Fase B `eventual`; presupuesto agotado antes de terminar la fuente nunca completa y devuelve `FILTER_TOO_EXPENSIVE` |
| Semántica histórica de `schemaVersion` mal interpretada | Falsos rechazos o lecturas incorrectas | Versión histórica no es puerta; definición actual y bloqueo de cambios breaking |
| `semanticId` inválido o colisión `custom:` | Comparaciones falsas | Gramática `namespace:term`; `custom` exige attributeId global único; rechazo sin truncar |
| Colisión valor/presencia | `exists` incorrecto | `pk`/`sk` separados (etiquetas lógicas `PK`/`SK`), `entryType` y prefijos; pruebas A18 |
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
| Alta concurrente con el mismo `attributeId` | `custom:<attributeId>` ambiguo | Reserva global `ATTRID#<id>` con escritura condicional en la transacción del alta; `409 ATTRIBUTE_ID_TAKEN` mínimo solo con autorización global vigente y `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme para el resto; retirada sin reutilización |
| Exclusión en tiempo real atribuida al lease | Confianza falsa ante reloj atrasado | Se garantiza revocación efectiva por `leaseId`/`leaseEpoch`; la comparación temporal es cooperativa; la ventana se reconcilia con el MANIFEST |
| MANIFEST dimensionado solo por número de claves | Chunk >400 KB con textos largos | `valueCode` de texto/opción por huella de 43 caracteres; clave ≤231 bytes; chunk ≤80,000 bytes y head ≤160,000 bytes validados por bytes; agregado ≤640,000 |
| Presupuesto agregado de transacción superado | `TransactWriteItems` rechazada en runtime; backfill falla | `S(T) ≤ 3,600,000 bytes` con todos los ítems y margen frente a 4 MiB; lote reducido/partido por producto; overflow rechazado sin escritura parcial |
| Canonicalización ambigua o colisión SHA-256 | Falsos positivos/negativos en igualdad | `text-canon-v1` versionada en escritura/consulta; `valueRaw` canónico exacto; verificación exacta tras huella; colisión descartada/`VALUE_HASH_COLLISION`; sin orden por huella |
| Reintentos contados de forma ambigua en E/P | Presupuesto superado o doble conteo | Definición única: cada reintento recuenta E y P como evaluación nueva; tope de 3 reintentos; presupuesto común |
| Promoción de `reserved` con definición que no coincide con la operación | Definición atribuida a otra operación o payload | D-01/R4: procedencia inmutable en la definición y coincidencia exacta de `creationOperationId`/`creationRequestHash`/`creationReservationId` y `creationSource` con la reserva y la operación, exigida en el `ConditionCheck` atómico antes de promover; discrepancia → `409 ATTRIBUTE_RESERVATION_INCONSISTENT` sin escritura |
| `operationId` interpretado como global entre atributos, generado en el servidor y perdido, o recuperación sin controles de acceso | Colisión falsa, pérdida de idempotencia, duplicado tras perder la respuesta o fuga de reservas/definiciones de otro ámbito | D-02/R4, D-02/R5 y D-02/R6: alcance `(attributeId, operationId)`, formato ASCII 16–128, generación obligatoria en el cliente antes del primer envío, conflicto si cambia categoría/payload/`reservationId`; recuperación de solo lectura por `attributeId` con autenticación JWT/sesión admin validada server-side (401), autorización explícita (403), aislamiento por usuario/tenant/categoría con el mismo `403` uniforme para inexistente y otro ámbito (sin revelar existencia ni enumeración), alcance de un único `attributeId` sin comodines/listados, lectura consistente, respuesta mínima y `409 ATTRIBUTE_RESERVATION_INCONSISTENT` uniforme sin datos internos si reserva y definición son incoherentes; sin escribir; limitación declarada tras recuperación que borra la reserva |
| Alta usada como oráculo de existencia de `attributeId` de otro ámbito | Enumeración de identificadores y fuga de existencia entre ámbitos | F-01-R6-01/R7/R8: creación de identidad global con el par `catalog.attributes.create`+`catalog.attributes.read` validado server-side en cada solicitud antes de leer la reserva, sin caché de decisión; invariante crear⇒leer global; sin el par vigente, `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme idéntico para ID libre, ocupado o reintento, sin devolver resultado confirmado ni escribir; `409 ATTRIBUTE_ID_TAKEN` mínimo con envelope literal y sin `categoryId` solo para autorización global vigente; paso 1 y paso 2 de importación con la misma autorización, sin excepción de rol de worker; M4a con principal de migración autenticado y revalidación en cada unidad y reanudación |
| Reparación del MANIFEST sin checkpoint, con `Scan` no consistente o verificación por muestra | Reconstrucción incompleta, entradas perdidas o falso éxito | D-03/R4: lock/lease que cubre producto, asociación, definiciones y categoría; `Scan` consistente; checkpoint durable `pk=MANIFEST#<productId>`/`sk='REPAIR'`; segundo `Scan` completo y verificación de igualdad exacta de conjuntos antes de finalizar; sin truncar; reanuda desde checkpoint |
| `inspect` con escrituras o cambio de modo en ejecución | Reparación no autorizada o estado mixto | D-04: `inspect` solo lectura; `repair` explícito con lock, lease/epoch y checkpoint; sin cambio de modo en ejecución |
| Estimador de tamaño que subestima el ítem o confunde el límite de servicio | `TransactWriteItems` rechazada o escritura parcial | D-05/R4: estimador sobre el mapa de atributos, bytes UTF-8, cotas conservadoras, `max(antes, después)` y rechazo `SIZE_ESTIMATOR_UNKNOWN` si no puede calcularse; demostración de cota superior en §9.4.1; límite de servicio 409,600 bytes (400 KB) y cota interna de producto 350,000 bytes |

---

# 14. Decisiones del Director: estado

No se resuelve ninguna decisión pendiente. Las decisiones aprobadas (P1, P2, P3, P4, P8, P9, P10) y las ratificadas el 2026-12-21 (PD-01, PD-02) se conservan sin reabrirse; las pendientes (P5a, P5b, P5c, P6, P7, P11, P12) requieren pronunciamiento del Director. Las dependencias técnicas nuevas se indican, pero no se convierten en decisión por iniciativa del ejecutor.

**Estado de decisiones (2026-12-21):** **aprobadas:** P1 (Alternativa A), P2 (publicación inmediata con versionado), P3 (requeridos solo al editar atributos o recategorizar), P4 (inactivas ocultas en catálogo y alta; visibles en admin y fichas existentes), P8 (scripts idempotentes con verificación de esquema y backup verificado; PITR real antes de M6), P9 (verdad del tipo técnico en el producto), P10 (`gen` por defecto, editable antes del primer producto e inmutable después; semillas `lap/mon/per/com`). **Ratificadas:** PD-01 y PD-02 (2026-12-21) conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`. **Pendientes:** P5a, P5b, P5c, P6, P7, P11 y P12.

| ID | Pregunta | Alternativas / dependencia | Recomendación del ejecutor | Decide |
|---|---|---|---|---|
| **P1 (APROBADA)** | Relación categoría administrativa/tipo técnico | A tipo propio nullable; B `generic`; C solo cuatro familias | **Aprobada: Alternativa A**; `product.category: TechnicalType \| null`; P9/P10 aprobadas | Director |
| **P2 (APROBADA)** | Publicación inmediata o borrador | Inmediata / borrador + publicación | **Aprobada: inmediata** con revisión y versión; `attributeSchemaVersion` es provenance | Director |
| **P3 (APROBADA)** | Requeridos en heredados | Solo al editar atributos o recategorizar / metadatos / backfill | **Aprobada: solo al editar atributos o recategorizar**; el alta nueva con `attributes` valida requeridos por ser escritura de atributos | Director |
| **P4 (APROBADA)** | Categorías inactivas | Ocultas en catálogo y alta / solo alta / visibles con aviso | **Aprobada: ocultas en catálogo y alta; visibles en admin y fichas existentes**; no altera `specs`, `attributesOwner`, IDs ni fichas existentes | Director |
| **P5 (PENDIENTE)** | Backfill, proyección e índice | **P5a** backfill de atributos; **P5b** migración/proyección `categoryId`; **P5c** carga del índice | Separar: no autorizar P5b/P5c por aprobar P5a; evaluar cada uno tras M0 | Director |
| **P6 (PENDIENTE)** | Índice Fase B | No / sí por umbral / sí siempre; incluye SYNC, GSI sparse sharded, MANIFEST en chunks, snapshots por páginas, fencing y orden global | Sí si M0 lo justifica; sin P6 no hay paginación global multiparte ni cobertura completa; `CATALOG_ATTRIBUTE_INDEX_TABLE` solo existe si P6 se aprueba; la proyección del GSI y `S` se fijan en P6/M6 | Director |
| **P7 (PENDIENTE)** | Borrar atributos deprecados sin valores | Sí con barrera completa, lock con lease y recuperación / solo deprecar | Con comprobación autoritativa y lock; si no, solo deprecar | Director |
| **P8 (APROBADA)** | Entorno y copias | Scripts idempotentes + PITR / IaC / manual | **Aprobada:** scripts idempotentes con verificación de esquema y backup verificado; PITR real verificado por su API propia antes de M6; entorno real **NO DETERMINABLE** | Director |
| **P9 (APROBADA)** | Verdad del tipo técnico | Producto / categoría / constante | **Aprobada: verdad en el producto**, coherente con P1 | Director |
| **P10 (APROBADA)** | `idPrefix` al crear | Obligatorio / `gen` por defecto / derivado del slug | **Aprobada:** `gen` por defecto, editable antes del primer producto e inmutable después; semillas `lap/mon/per/com`; categorías mixtas no reparan IDs | Director |
| **P11 (PENDIENTE)** | Consistencia/objetivo, `S` y leases | Sin SLA / p99 <60 s / p99 <5 s; medir antes; incluye shards, lease, snapshot y reconciliación | Medir y fijar tras M6; no prometer sin datos; no fijar `S` en 04 | Director + operación — **NO DETERMINABLE** |
| **P12 (PENDIENTE)** | Retirada del mecanismo de asociación | Nunca en esta línea / tras 2 versiones / auditoría | No retirar; reevaluar tras M6 | Director |

**PD-01/PD-02:** **RATIFICADAS por el Director el 2026-12-21** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` (PD-01.1–PD-01.8 y PD-02.1–PD-02.12) y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`. Contenido ratificado: claves físicas `pk`/`sk` en minúsculas (`PK`/`SK` etiquetas lógicas), definición `pk=categoryId`/`sk=attributeId`, reserva `pk=ATTRID#<attributeId>`/`sk='RESERVE'`, tabla de atributos sin GSI ni TTL y PITR por API propia sujeto a P8; `SpecValue`/`AttributeValue` sin `null`, propietario inicial por canal de alta, `attributeSchemaVersion` obligatorio en `dynamic` y ausente en `legacy`, ausencia = clave omitida, `false`/`0` presentes, `null` inválido, multiselect `[]` normalizado a ausencia antes de persistir, borrado por omisión de clave en el mapa completo de `attributes`, promoción atómica y `LEGACY_SPEC_MAP` constante por `TechnicalType` sin entrada para `category: null`. R8 sigue pendiente de verificación independiente y aprobación; M0–M7 siguen no autorizadas.

**Dependencias no decisionales:** la necesidad de un GSI sparse sharded, MANIFEST en chunks, snapshots por páginas, fencing y lock de mantenimiento es una consecuencia técnica de P6/P11/P7. El keyring HMAC, en cambio, es requisito de cualquier cursor firmado (Fase A o B), no solo de P6. No se presentan como decisiones aprobadas. Si P6/P7 se rechazan, se aplican las limitaciones declaradas en §9/§10, no se improvisa almacenamiento alternativo.

---

# 15. Criterios de aceptación

Se conservan AC-01 a AC-42, con actualizaciones, y se añaden AC-43 a AC-54 para A01–A18, y AC-55/AC-56 para F6 (trazabilidad documental R2-03). Ninguno se declara cumplido sin fase autorizada.

| ID | Criterio | Evidencia | Fase |
|---|---|---|---|
| AC-01 | Categorías CRUD; `uncategorized` protegida; con productos no se borra | Servicio + E2E 5 | M4a |
| AC-02 | Atributos con key, semanticId (`namespace:term`), tipo, required, opciones (valor canónico único), unidad, orden, grupo y validaciones; unicidad global de `attributeId` mediante AC-43 | Invariantes | M4a |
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
| AC-17 | Ninguna transacción >100 acciones, ni ítem >409,600 bytes (400 KB), ni agregado >3,600,000 bytes (máximo del servicio 4 MiB) contando todos los ítems; matriz §9.4 verificada con fencing y barrera; el agregado se calcula con el estimador de §9.4.1 sobre el mapa de atributos DynamoDB (bytes UTF-8, no `.length`, todos los atributos persistidos incluidos los desconocidos V1, `max(antes, después)` en updates), y el estimador es cota superior demostrada; si no puede calcularse con todos los atributos, la transacción no se envía (`SIZE_ESTIMATOR_UNKNOWN`); límites 3,599,999/3,600,000/3,600,001 y 409,599/409,600/409,601 incluidos en las pruebas descritas; 400,001 bytes no exceden el límite de servicio; backfill/masiva reducen o parten por producto sin separar producto/SYNC; overflow rechazado sin escritura parcial | Por operación | M4a/M4b/M6 |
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
| AC-28 | Setup verifica esquema existente con `DescribeTable` (`pk` HASH/`sk` RANGE en tablas nuevas, `AttributeDefinitions`, sin GSI en atributos, `BillingModeSummary`, `TableStatus`, `TimeToLiveDescription` deshabilitado en atributos, PITR por `DescribeContinuousBackups`/`UpdateContinuousBackups` sujeto a P8); no éxito por "ya existe"; dos ejecuciones idempotentes y no destructivas; tabla incompatible → error explícito sin reparación automática | Script | M1 |
| AC-29 | Suite segura sin regresión; fallos preexistentes no aumentan; builds | Fase autorizada | M4b |
| AC-30 | Informe de cierre por fase y evidencia | Informe | Al cerrar |
| AC-31 | SYNC durable por transacción; fallo no deja pending sin trabajo; MANIFEST en chunks recuperable con head que guarda `leaseId` y `leaseEpoch`; overflow no trunca | Sync/concurrencia | M6 |
| AC-32 | Workers concurrentes/lease/out-of-order no pisan versión superior ni resucitan entradas; tras el reclamo, el worker anterior falla por `leaseId`/`leaseEpoch`; la ventana temporal se declara y reconcilia | Concurrencia | M6 |
| AC-33 | Cursor HMAC con `kid`, expiración, contexto, snapshot por páginas y stream; manipulación y página faltante rechazadas | Cursor | M5/M6 |
| AC-34 | E≤2.000 evaluaciones, P≤20 llamadas, Query/Scan≤10 según §9.5; BatchGet 100 claves=1P/100E; reintento por `UnprocessedKeys` suma +1P y +E por clave re-solicitada; tope de 3 reintentos; sin doble conteo dentro de una llamada; sin página ni snapshot parcial | Filtros | M6 |
| AC-35 | `exists=true` usa presencia; false/neq no se deducen de valores; contains exacto; presencia/valor sin colisión; igualdad de texto/opción por `text-canon-v1` y verificación exacta de `valueRaw` tras recuperar por huella | Filtros | M5/M6 |
| AC-36 | Límites de §4.2 en bytes UTF-8 (no caracteres) y fan-out 500 aplicados con errores admin; IDs multibyte validados antes de persistir; claves >230/231 bytes rechazadas sin truncar | Límites | M4a/M4b |
| AC-37 | Índice no publica productos de otra categoría; visibilidad global independiente; Fase A declara completa solo si agota la fuente dentro del presupuesto permitido sin agotar E/P antes de terminar; Fase B `eventual`; presupuesto agotado antes de terminar la fuente nunca completa y devuelve `FILTER_TOO_EXPENSIVE` | Autoridad/cobertura | M5/M6 |
| AC-38 | Eliminación no se basa en índice; barrera completa, lecturas consistentes, lock con lease y recuperación si P7 | Sync/atributos | M4a/M6 |
| AC-39 | Verificación posterior de recat no se reporta como rollback; 202 y reconciliación | Recat | M4b |
| AC-40 | ETag/revisión no sirven esquema obsoleto; select histórico y borradores por categoría | Frontend | M4b/M5 |
| AC-41 | Contrato de validación compartido y evaluadores contrastados; backend autoridad | Contrato | M4b |
| AC-42 | Aprovisionamiento no confunde TTL con PITR: TTL deshabilitado en `CATALOG_CATEGORY_ATTRIBUTES_TABLE` (`reservationExpiresAt` no es TTL), PITR verificado por su API propia (`DescribeContinuousBackups`/`UpdateContinuousBackups`) y sujeto a P8; permisos, `Scan` acotado y GSI sharded verificados; tabla de índice y GSI solo si P6 se aprueba (`S` y proyección del GSI en P6/M6) | Infra | M1/M6 |
| AC-43 | `semanticId` válido `namespace:term`; `custom:<attributeId>` con reserva global atómica por transacción condicional que vincula `categoryId`, `requestHash`, `operationId`, `reservationId` y estado; `operationId` con alcance `(attributeId, operationId)` —no global entre atributos—, ASCII de 16–128 caracteres, generado y conservado por el cliente antes del primer envío (ausencia → `400 OPERATION_ID_REQUIRED` sin escritura), idempotente mientras exista la reserva y en conflicto si cambian categoría, payload o `reservationId`; pérdida de la respuesta inicial se resuelve reintentando con el mismo `operationId` o con una lectura de recuperación de solo lectura por `attributeId` (`GET .../attributes/{attributeId}/reservation`) que exige autenticación JWT/sesión admin validada server-side (401), autorización explícita (403), aislamiento por usuario/tenant/categoría autorizada con el mismo `403` uniforme (código, estructura, mensaje y cuerpo) para `attributeId` inexistente y de otro ámbito, sin `reservation:null` ni enumeración de existencia, alcance de un único `attributeId` sin comodines ni listados, lectura consistente `ConsistentRead=true`; devuelve respuesta mínima de estado/definición/procedencia coherente o `409 ATTRIBUTE_RESERVATION_INCONSISTENT` uniforme sin datos internos si reserva y definición son incoherentes; sin escribir; creación de identidad global con los permisos `catalog.attributes.create` y `catalog.attributes.read` de alcance global validados server-side en cada solicitud antes de leer la reserva, invariante crear⇒leer del mismo espacio de identidades, sin caché de decisión y con revocación efectiva en la siguiente solicitud; sin ese par vigente, toda alta, reintento idempotente, paso 1 y paso 2 de importación, y cada unidad o reanudación de M4a recibe el mismo `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme con el envelope literal de §5.4 e idéntico para `attributeId` libre u ocupado en cualquier ámbito, sin devolver resultado confirmado y sin escribir; `409 ATTRIBUTE_ID_TAKEN` mínimo con envelope literal y sin `categoryId` solo para sujetos con autorización global vigente; sin excepción de rol de worker en importación; M4a con principal de migración autenticado, credencial rotatoria y revocable, validación al inicio de cada unidad y reanudación, transacciones atómicas y D-01, sin duplicados ni omisión de validación tras interrupción; `GET` de recuperación con su propio `403 ATTRIBUTE_RESERVATION_FORBIDDEN` uniforme independiente del permiso de creación; altas concurrentes: una confirma y la otra `409 ATTRIBUTE_ID_TAKEN`; mismo `operationId` con otra categoría/payload → conflicto sin escribir; reintento idempotente; **D-01:** la definición guarda procedencia inmutable `creationSource`, `creationOperationId`, `creationRequestHash`, `creationReservationId` y `reserved` solo se promueve si `creationOperationId`, `creationRequestHash` y `creationReservationId` coinciden exactamente con la reserva y la operación, y `creationSource` es `admin` o `import`, condiciones exigidas en el `ConditionCheck` atómico de la definición; si no coinciden → `409 ATTRIBUTE_RESERVATION_INCONSISTENT` sin escritura; recuperación explícita de `reserved` con CAS completos, sin reloj de cliente como autoridad y sin dos acciones sobre el mismo ítem; reserva con definición existente no se libera; estados ambiguos bloquean; `retired` no se reutiliza; tras una recuperación que borra la reserva se declara la limitación de idempotencia de D-02; clave física de definición `pk=categoryId`, `sk=attributeId` (con `categoryId`/`attributeId` también como campos de dominio) y reserva `pk=ATTRID#<attributeId>`, `sk='RESERVE'` (`PK`/`SK` son etiquetas lógicas; PD-01 ratificada el 2026-12-21); tabla de atributos sin GSI y con TTL deshabilitado (`reservationExpiresAt` no es TTL), PITR por su API propia sujeto a P8; M4a no cambia claves físicas ni reescribe IDs | Contrato + concurrencia | M4a |
| AC-44 | `schemaVersion` de entrada es histórico; consulta usa definición actual; cambios compatibles/breaking según reglas | Índice | M6 |
| AC-45 | Fencing de todas las entradas y MANIFEST por `leaseId`/`leaseEpoch`; worker antiguo no resucita ni finaliza; expiración temporal declarada como autocomprobación y no como garantía en tiempo real; tras el reclaim el antiguo falla por epoch | Concurrencia | M6 |
| AC-46 | GSI de pendientes `sync-pending-index` (sparse) sharded con `S` configurable; workers consultan todos; re-shard seguro; tabla de índice condicionada a P6 y proyección del GSI/`S` fijados en P6/M6 | Infra/Sync | M6 |
| AC-47 | SYNC expirado: se recrea/verifica desde producto y MANIFEST; nunca se asume sincronizado; la reconciliación de solo lectura (`inspect`) no escribe en tablas de catálogo y la reparación con escritura (`repair`) exige lock, lease/epoch, checkpoint y modo explícito, sin cambio de modo en ejecución (D-04) | Reconciliación | M6 |
| AC-48 | MANIFEST en chunks: 500 actuales, 1.000 unión de dos versiones, 2.000 claves de capacidad física; cotas derivadas ≤80,000 bytes/chunk (≤250 claves), ≤160,000 bytes/head (≤500 claves) y ≤640,000 bytes agregados; clave física ≤230 y serializada ≤231 bytes; head guarda `leaseId`/`leaseEpoch`; exceso de claves o bytes marca `MANIFEST_OVERFLOW` y se repara con el procedimiento completo de §9.3.3.1 (lock/lease que cubre producto, asociación, definiciones y categoría; `Scan` consistente de la tabla de índice; checkpoint durable `pk=MANIFEST#<productId>`/`sk='REPAIR'`; reconstrucción y verificación exacta de igualdad de conjuntos con un segundo `Scan` completo, no una muestra ni un recuento), sin truncar; cifras históricas 2,4 MB/300 KB sustituidas | Sync/reparación | M6 |
| AC-49 | Snapshot completo, paginado por head/página, TTL, datos cambiantes y revalidación; sin duplicados | Consulta | M6 |
| AC-50 | Rotación HMAC con convivencia, revocación por `kid`, fallo cerrado y keyring ausente | Seguridad | M5/M6 |
| AC-51 | Fronteras admin/chat/modelo/tools/datos/cliente según §8.3; sin escritura del modelo; tests adversariales | Seguridad | M5 |
| AC-52 | Entradas de presencia separadas y con `entryType`; booleano `false` y número `0` presentes; multiselect vacío `[]` normalizado a ausencia antes de persistir (no se persiste ni genera presencia); ausencia = clave omitida; `null` inválido no borra; `exists` correcto | Índice/Filtros | M6 |
| AC-53 | Flag del índice solo se enciende/apaga con writers detenidos, drenado y re-baseline; estado mixto falla | Operación | M6 |
| AC-54 | Espacios de nombres de valor/presencia sin colisiones; valores con `#`, prefijos y base64; `text-canon-v1` determinista y versionada en escritura y consulta, `canonVersion` persistido, `valueRaw` canónico exacto y verificación exacta tras recuperar por huella; colisión forzada descarta falso candidato y `VALUE_HASH_COLLISION` en mismo producto/atributo; `valueCode` SHA-256 base64url de 43 caracteres ASCII sin `#`; sin orden/rangos/prefijos por huella; clave física (`pk`+`sk`; etiquetas lógicas `PK`/`SK`) ≤230 y serializada ≤231 bytes validadas en UTF-8 | Índice | M6 |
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

- M1 verifica la forma existente con `DescribeTable` (PD-01.7): `CATALOG_CATEGORY_ATTRIBUTES_TABLE` con `pk` HASH/`sk` RANGE, sin GSI y TTL deshabilitado; si P6 se aprueba, `CATALOG_ATTRIBUTE_INDEX_TABLE` con `pk`/`sk` y GSI `sync-pending-index`; PITR por su API propia (sujeto a P8). La comprobación no confía en «ya existe».
- M4a no habilita altas de atributos hasta que la migración de reservas globales de `attributeId` (§4.2.2, claves físicas `pk`/`sk` ratificadas por PD-01) esté completa y verificada (0 atributos sin reserva, 0 duplicados) y AC-43 pase; M4a no cambia claves físicas ni reescribe IDs. M4b exige AC-26/AC-27, gate V0 y AC-43 cuando se creen atributos.
- M5 no se declara completo sin resolver P6 para orden/paginación multiparte; si P6 se rechaza, debe aceptar las limitaciones de Fase A.
- M6 exige P8, P5c/P6, dry-run y copia verificada, y AC-31–AC-54 aplicables (incluidos AC-34 con la definición R2-05, AC-43 con reserva vinculada a categoría/payload, recuperación explícita y recuperación de solo lectura con autenticación, autorización, aislamiento, respuesta uniforme para inexistente/otro ámbito, `409` controlado si hay incoherencia y alcance acotado, AC-48 con `leaseEpoch` y cotas derivadas, AC-17 con presupuesto agregado de 3,600,000 bytes y AC-54 con canonicalización versionada/verificación exacta); incluye el protocolo de transición del flag y la reparación de MANIFEST.
- M7 exige dos versiones estables posteriores a M5 y orden expresa.
- Las correcciones del ciclo final D-01–D-05 son dependencias técnicas de fases ya previstas, no fases nuevas ni decisiones: D-01/D-02 condicionan M4a (procedencia y alcance de `operationId` en la reserva, generación en el cliente y recuperación de respuesta segura con autenticación, autorización, aislamiento, respuesta uniforme para inexistente/otro ámbito, `409` controlado ante incoherencia y alcance, AC-43); D-03/D-04 condicionan la reparación de MANIFEST y la reconciliación de M6 (§9.3.3.1, §9.3.4, AC-47/AC-48), incluida la verificación exacta de igualdad de conjuntos y el lock sobre producto, asociación, definiciones y categoría; D-05 condiciona toda transacción de M4a/M4b/M6 mediante el estimador de §9.4.1, el límite de servicio de 409,600 bytes y AC-17; F-01-R6-01/R7/R8 condiciona M4a (permisos globales emparejados `catalog.attributes.create`+`catalog.attributes.read` validados en cada solicitud antes de leer la reserva, `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme con envelope literal sin el par vigente, `409 ATTRIBUTE_ID_TAKEN` mínimo solo con autorización global vigente, importación paso 1/2 sin excepción de rol y M4a con principal autenticado y revalidación en cada unidad y reanudación, AC-43). Ninguna de ellas autoriza por sí misma una fase ni reabre las decisiones aprobadas (P1, P2, P3, P4, P8, P9, P10) o ratificadas (PD-01, PD-02), ni resuelve los pendientes (P5a, P5b, P5c, P6, P7, P11, P12).
- Ninguna fase puede usar el índice si el flag no es uniforme o si el re-baseline no terminó.
- El contrato de accesibilidad y el umbral de bundle (AC-55/AC-56) se verifican en M4b; un umbral no aprobado se declara como pendiente y no se inventa.

---

# 17. Limitaciones y no determinables

1. **N1/N2/N3:** volumen, calidad de specs y categorías custom reales; requieren M0. Umbrales de Fase A/B son propuestas.
2. **N4:** entorno real, backups y PITR; **NO DETERMINABLE**. 
3. **N5:** flags reales de chat en despliegue; **NO DETERMINABLE**.
4. **N7:** latencia de sync y coste real de snapshots; no hay SLA aprobado.
5. **P1/P9/P10 (aprobadas):** Alternativa A (`product.category: TechnicalType | null`), verdad del tipo técnico en el producto y `gen` por defecto editable antes del primer producto e inmutable después. `category: null` se lee conforme a P1 y PD-02. Siguen pendientes P5a, P5b, P5c, P6, P7, P11 y P12; R8 sigue pendiente de verificación independiente y aprobación.
6. **P6:** sin Fase B no se promete paginación global multiparte ni búsqueda indexada; Fase A se limita a E≤2.000, P≤20 y 10 páginas Query/Scan, y puede rechazar.
7. **P7:** sin aprobación no se permite eliminación de atributos; solo deprecación.
8. **Semántica de specs:** `LEGACY_SPEC_MAP` es una constante de código por `TechnicalType`, sin entrada para `category: null` ni inferencia por `idPrefix`; los pares exactos y el `semanticId` de la semilla se fijan en M2 con pruebas; campos sin equivalente quedan históricos. `specs` no se elimina; en `dynamic` es inmutable.
9. **Reglas de negocio cruzadas:** no se modelan en esta especificación.
10. **Multi-idioma:** fuera de alcance.
11. **No se ha ejecutado migración ni prueba; no se afirma que la arquitectura funcione en producción.**
12. **No se ha verificado el entorno real de HMAC, snapshots, TTL o PITR.**
13. **S y los leases:** el número de shards del GSI, la duración y renovación del lease y el tamaño de los lotes se fijan en M6; no hay volumen real ni umbrales aprobados. **NO DETERMINABLE**.
14. **HMAC:** la fuente del keyring (variables, secret manager u otra), la identidad de los operadores de rotación y revocación y el procedimiento de despliegue no están decididos. **NO DETERMINABLE**.
15. **Flag del índice:** la fuente común y el mecanismo para impedir un estado mixto no están decididos; sin ellos no se enciende. **NO DETERMINABLE**.
16. **Reparación de MANIFEST (D-03/D-04):** el inventario consistente del índice para un producto requiere dos `Scan` administrativos consistentes (inventario y verificación exacta); su coste real y ventana de mantenimiento son **NO DETERMINABLES**. La reparación con escritura (`repair`) no se ejecuta sin lock, lease/epoch y checkpoint, y `inspect` no escribe; el lock cubre producto, asociación, definiciones y categoría; el tiempo de reconstrucción y el tamaño real del checkpoint no se midieron. La igualdad exacta de conjuntos se demuestra en el texto, no con datos reales.
17. **`custom:<attributeId>`:** la reserva global y sus claves físicas `pk`/`sk` están ratificadas documentalmente por PD-01 el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`; la implementación no se ha ejecutado y el estado real de los IDs legados, duplicados y atributos sin reserva requiere M0/migración. **NO DETERMINABLE** hasta entonces.
18. **Seguridad:** no se afirma inmunidad a prompt injection; el modelo carece de privilegios de ejecución/escritura, pero el contenido y los tools deben probarse adversarialmente en la fase autorizada.
19. **Desfase de reloj y ventana de lease (R2-02):** la magnitud real del desfase entre workers y la latencia de reclamo no se conocen; el diseño no promete exclusión en tiempo real. Su cota es **NO DETERMINABLE** sin medición en M6/P11.
20. **Colisión de la huella de texto/opción (R2-04/H-05):** la probabilidad es despreciable con SHA-256 completo, pero no es cero; no se mide en producción ni se usa para orden. El tratamiento definido es verificación exacta de `valueRaw` canónico, descarte del candidato falso y `VALUE_HASH_COLLISION` cuando dos valores canónicos distintos del mismo producto/atributo comparten clave; no se afirma igualdad matemática por la huella.
21. **Umbral de bundle y criterios de accesibilidad (R2-03/F6):** el umbral numérico de bundle y el conjunto exacto de herramientas de accesibilidad deben fijarse en M4b; la línea base histórica reportada (503,40 kB) no es un umbral aprobado. **NO DETERMINABLE** en esta revisión.
22. **Tamaño real de claves (R2-04/H-07):** se deduce de los límites declarados en bytes UTF-8 (clave física ≤230 y serializada ≤231 bytes); los IDs reales importados pueden ser más cortos, pero cualquier clave que exceda el límite se rechaza. No hay datos reales inspeccionados.
23. **Tamaño real de los ítems de control y lote de backfill (H-08/D-05):** las cotas de transacción se calculan con el estimador documentado de §9.4.1 y las cotas de esquema; el tamaño real de cada lote se mide antes de escribir y puede reducir el lote nominal de 10. No se midió ningún dato real; los valores operativos se fijan en M6. El límite de servicio es 400 KB = 409,600 bytes y la cota interna de producto es 350,000 bytes (margen de 59,600 bytes). El estimador es cota superior bajo el modelo de tamaño documentado de DynamoDB; si el servicio cambia ese modelo, se revalida y versiona, y si no puede calcularse con todos los atributos la transacción no se envía.
24. **Idempotencia de `operationId` y pérdida de respuesta (D-02):** el cliente genera y conserva el `operationId` antes del primer envío; si pierde la respuesta, reintenta con el mismo `operationId` o recupera el estado por `attributeId` mediante la lectura de solo lectura autenticada, autorizada, aislada por ámbito, de alcance único y con respuesta uniforme `403` para inexistente y otro ámbito o `409 ATTRIBUTE_RESERVATION_INCONSISTENT` si reserva y definición son incoherentes, definida en §4.2.2. Si una recuperación explícita borra una reserva `reserved` sin definición, la idempotencia basada en la reserva deja de poder garantizarse; un reintento posterior se trata como operación nueva. La ventana y el número real de reservas recuperadas son **NO DETERMINABLES** sin M0/migración.
25. **Creación por administradores de ámbito limitado (F-01-R6-01/R7/R8):** el contrato R7/R8 reserva la creación de identidades globales al par de permisos `catalog.attributes.create` y `catalog.attributes.read` con alcance global y la invariante crear⇒leer del mismo espacio; un administrador con escritura limitada a su ámbito no crea `attributeId` nuevos y recibe `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme con el envelope literal de §5.4, idéntico para un ID libre u ocupado. Habilitar esa creación exigiría una asignación de identificadores ligada al ámbito (preasignación server-side que garantice que el sujeto no elige identificadores fuera de su conjunto asignado) y una decisión expresa del Director; no forma parte de R7/R8, no reabre las decisiones aprobadas (P1, P2, P3, P4, P8, P9, P10) ni las ratificadas (PD-01, PD-02), no resuelve los pendientes (P5a, P5b, P5c, P6, P7, P11, P12) y no autoriza M4a.
26. **Revocación, importación y M4a (F-01-R7-01 a F-01-R7-04/R8):** la autorización se valida server-side en cada solicitud, incluidos reintentos idempotentes y reanudaciones de M4a, sin caché de decisión; el mecanismo concreto de revocación de credenciales y tokens (introspección, lista de revocación o equivalente) y la disponibilidad del proveedor de identidad no se implementan ni se despliegan en esta revisión. Las pruebas descritas no se ejecutaron; la ventana de revocación efectiva se verificará en la fase autorizada.

---

# 18. Cierre

Este documento 04-R3:

- corrige A01–A18, C1–C18 y F1–F6 con decisiones técnicas explícitas y no con promesas;
- hace durable el trabajo de índice mediante SYNC transaccional, MANIFEST en chunks, GSI sharded y fencing por lease;
- fija concurrencia, limpieza de entradas, detección de discrepancias y recuperación de leases/MANIFEST;
- **R2:** garantiza la unicidad global de `attributeId` con una reserva condicional propuesta; separa la expiración temporal del lease de la revocación efectiva por token/epoch; distingue 500/1.000/2.000 claves del MANIFEST y acota el tamaño por bytes; unifica la contabilidad E/P con reintentos acotados; corrige referencias de E4 y añade AC de accesibilidad y bundle;
- **R3 (H-01–H-10):** vincula la reserva a `categoryId`, `requestHash`, `operationId` y `reservationId` con recuperación explícita de `reserved` sin reloj de cliente como autoridad y sin dos acciones sobre el mismo ítem; añade `leaseEpoch` al head del MANIFEST y a todas sus escrituras/condiciones/recuperación; corrige AC-37 y la completitud de Fase A; fija `text-canon-v1` y verificación exacta de `valueRaw`; unifica la clave de la tabla de atributos con 03; expresa los límites de clave en bytes UTF-8 con validación previa; añade el presupuesto agregado de 3,600,000 bytes por transacción con división segura; sustituye las cotas de 2,4 MB/300 KB por cotas derivadas; y corrige la trazabilidad R2-03/F6 con fase M4b uniforme;
- **R3 final (D-01–D-05):** exige procedencia inmutable en la definición y coincidencia exacta antes de promover `reserved` (D-01); fija el alcance `(attributeId, operationId)`, formato ASCII 16–128 e idempotencia acotada a la vida de la reserva (D-02); define la reparación completa del MANIFEST con lock/lease, `Scan` consistente, checkpoint durable y verificación (D-03); separa la reconciliación de solo lectura (`inspect`) de la reparación con escritura (`repair`) (D-04); y sustituye la estimación informal por un algoritmo sobre el mapa de atributos con demostración de cota superior y rechazo si no puede calcularse (D-05);
- **R4 (cierre focalizado D-01/D-02/D-03/D-05):** incorpora `creationSource` al `ConditionCheck` atómico de la definición (D-01); hace obligatoria la generación del `operationId` en el cliente antes del primer envío y define la recuperación tras pérdida de respuesta (D-02); sustituye la verificación por muestra del MANIFEST por igualdad exacta de conjuntos con un segundo `Scan` completo y amplía el lock a producto, asociación, definiciones y categoría (D-03); y corrige el límite de servicio a 400 KB = 409,600 bytes, manteniendo la cota interna de 350,000 bytes (D-05);
- **R5 (corrección focalizada F-01/O-01):** completa D-02 definiendo para `GET .../attributes/{attributeId}/reservation` la autenticación JWT/sesión admin validada server-side (`401`), la autorización explícita y el aislamiento por usuario/tenant/categoría (`403` sin revelar existencia), el alcance de un único `attributeId` sin comodines ni listados, la lectura consistente, la respuesta mínima de estado/definición/procedencia y la garantía de solo lectura; unifica la etiqueta de versión como 04-R3 con cierre focalizado R4 y corrección documental R5. No reabre D-01, D-03, D-04 ni D-05;
- **R6 (corrección focalizada F-01-R5-01, F-01-R5-02 y O-01-R5-01):** unifica la respuesta externa de `GET .../attributes/{attributeId}/reservation` para `attributeId` inexistente y de otro ámbito en el mismo `403` uniforme (código, estructura, mensaje y cuerpo, sin `reservation:null` ni enumeración), define el `409 ATTRIBUTE_RESERVATION_INCONSISTENT` uniforme sin datos internos cuando reserva y definición son incoherentes, y uniforma literalmente la etiqueta de versión y los estados de los seis archivos; no reabre D-01, D-03, D-04 ni D-05 ni modifica la distribución AC;
- **R7 (corrección focalizada F-01-R6-01):** cierra la enumeración indirecta por `409 ATTRIBUTE_ID_TAKEN`: la creación de una identidad global de `attributeId` (alta normal, paso 1 de importación y migración M4a) exige el permiso `catalog.attributes.create` con alcance global validado server-side antes de leer la reserva o la definición, con la invariante crear⇒leer del mismo espacio de identidades; sin ese permiso, todo alta devuelve el mismo `403 ATTRIBUTE_CREATE_FORBIDDEN` uniforme para un ID libre u ocupado en cualquier ámbito, sin escribir y sin revelar existencia; `409 ATTRIBUTE_ID_TAKEN` se reserva al sujeto con autorización global y se emite sin `categoryId` ni datos internos; el reintento idempotente conserva su contrato; no reabre D-01, D-03, D-04 ni D-05, no reabre las decisiones aprobadas (P1, P2, P3, P4, P8, P9, P10) ni las ratificadas (PD-01, PD-02), no resuelve los pendientes (P5a, P5b, P5c, P6, P7, P11, P12), no autoriza M4a y no modifica la distribución AC;
- **R8 (corrección focalizada F-01-R7-01 a F-01-R7-04, O-01-R7-01 y O-02-R7-01):** nombres el par de permisos globales `catalog.attributes.create` y `catalog.attributes.read` y fija el envelope literal de error de §5.4; exige autorización global vigente en cada solicitud, incluidos reintentos idempotentes, con revocación efectiva en la siguiente solicitud y sin devolver el resultado confirmado tras revocar; elimina la excepción de rol de worker y exige el mismo par en el paso 1 y el paso 2 de importación; define el principal de migración de M4a con credencial rotatoria y revocable, validación al inicio de cada unidad y reanudación, comportamiento ante interrupciones sin escrituras parciales, transacciones atómicas con D-01 y reanudación sin duplicados ni omisión de validaciones; añade pruebas documentales de revocación, importación, M4a y comparación literal de respuestas; marca las filas históricas anteriores a R7 como condicionadas a la autorización global vigente; no reabre D-01, D-03, D-04 ni D-05, no reabre las decisiones aprobadas (P1, P2, P3, P4, P8, P9, P10) ni las ratificadas (PD-01, PD-02), no resuelve los pendientes (P5a, P5b, P5c, P6, P7, P11, P12), no autoriza M4a y no modifica la distribución AC;
- separa estados de producto, atributo, categoría y entrada;
- define el coste real de baja lógica, filtros y paginación, con presupuesto E/P y snapshot por páginas;
- define un dominio numérico total y verificable y un codec de texto/opción por huella de tamaño fijo;
- sustituye la comparación por nombre por `semanticId` con gramática `namespace:term` y reglas de opciones/precisión;
- corrige la protección de prompt injection, las fronteras admin/chat y la preservación de campos desconocidos en V1;
- hace explícita la frontera V0 completa, la eliminación segura de atributos con barrera/lock y la diferencia con el rollback V1;
- mantiene la asociación bilateral como autoridad y evita presentar resultados incompletos como completos;
- **Actualización normativa documental 2026-12-21 (PD-01/PD-02 ratificadas):** incorpora PD-01 y PD-02 ratificadas conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`. PD-01: claves físicas `pk`/`sk` en minúsculas (`PK`/`SK` etiquetas lógicas), definición `pk = categoryId`, `sk = attributeId` con ambos también como campos de dominio, reserva `pk = ATTRID#<attributeId>`, `sk = 'RESERVE'`, tabla de atributos sin GSI ni TTL (`reservationExpiresAt` no es TTL), tabla de índice condicionada a P6, verificación estricta con `DescribeTable` en M1, M4a sin cambiar claves físicas ni reescribir IDs, y PITR sujeto a P8 y verificado por su API propia (`DescribeContinuousBackups`/`UpdateContinuousBackups`). PD-02: `SpecValue = string | number | boolean | string[]` sin `null`, objetos anidados ni arrays no-string y con rechazo de `NaN`/`Infinity`/`-Infinity`; `AttributeValue` como contrato independiente de forma estructural equivalente; propietario inicial por canal de alta (`dynamic` con `attributes`, incluido `{}`; `legacy` con `specs`/V0/importación), existentes sin propietario leídos como `legacy` con migración explícita antes de escrituras dinámicas; categorías libres `category: null`, `specs: {}`, `dynamic`; `attributeSchemaVersion` obligatorio en `dynamic` y ausente en `legacy`; ausencia = clave omitida; `false`/`0` presentes; `null` inválido; multiselect `[]` normalizado a ausencia antes de persistir; borrado por omisión de la clave en el mapa completo de `attributes`; PATCH completo con `expectedSchemaVersion` obligatorio; promoción `legacy → dynamic` atómica; `specs` inmutable en `dynamic`; `LEGACY_SPEC_MAP` constante por `TechnicalType` sin entrada para `category: null`; no inferir propietario ni tipo por `categoryId`, `idPrefix` o tipo técnico. Esta actualización no reabre decisiones aprobadas ni resuelve pendientes; no aprueba R8 ni autoriza M0–M7.
- conserva las decisiones aprobadas (P1, P2, P3, P4, P8, P9, P10), las ratificadas (PD-01, PD-02 el 2026-12-21), las pendientes (P5a, P5b, P5c, P6, P7, P11, P12) y el estado de no implementación.

**No se ha modificado código, infraestructura, datos ni configuración. No se han ejecutado pruebas, migraciones, scripts, operaciones Git ni despliegues. No se autoriza M0–M7.**

**Estado final:** PROPUESTA — CORRECCIÓN DOCUMENTAL COMPLETADA; ACTUALIZACIÓN NORMATIVA DOCUMENTAL 2026-12-21 COMPLETADA (PD-01/PD-02 RATIFICADAS); PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN DEL DIRECTOR. R8: PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN. M0–M7: NO AUTORIZADAS. Entorno real, backups y PITR: **NO DETERMINABLES**.

El registro de correcciones y la trazabilidad se entregan en `TECHSTORE-UNIVERSAL-CATALOG-04-R3-CORRECTION-REGISTER.md`; el ciclo final D-01–D-05 se detalla en `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-CORRECTION-REGISTER.md`. Las decisiones pendientes, la matriz de aceptación y el informe de esta revisión se entregan en `TECHSTORE-UNIVERSAL-CATALOG-04-R3-DECISIONS-PENDING.md`, `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ACCEPTANCE-MATRIX.md` y `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-REPORT.md`.
