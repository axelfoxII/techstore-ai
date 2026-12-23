# TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01

**Proyecto:** `G:\misproyectos\techstore-ai`  
**Director:** Alex Salvatierra  
**Ejecutor:** Deep / DeepSeek Harness  
**Fecha:** 2026-12-21  
**Tipo:** Precisión técnica documental para PD-01 y PD-02, con registro de su ratificación.  
**Autorización:** formalización documental conforme a la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02` de 2026-12-21. Registra la ratificación de PD-01 y PD-02; no aprueba R8 y no autoriza ni ejecuta M0–M7.  
**Ratificación:** **PD-01 y PD-02 RATIFICADAS por el Director el 2026-12-21**, conforme a este documento, sin reinterpretación, simplificación ni modificación de su contenido técnico.  
**Base documental:** E1–E6 de `TECHSTORE-UNIVERSAL-CATALOG-04-R3-*`, documento base `TECHSTORE-UNIVERSAL-CATALOG-03-ARCHITECTURE-FINAL.md` (03), `TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01.md`, `infra/scripts/README.md` y observación de solo lectura del repositorio.  
**Estado:** **PD-01 Y PD-02: RATIFICADAS POR DIRECCIÓN Y FORMALIZADAS DOCUMENTALMENTE.**

---

## 0. Resumen ejecutivo

1. **Decisiones ya aprobadas:** P1 (Alternativa A), P9 (verdad del tipo técnico en el producto), P10 (`gen` por defecto, editable antes del primer producto e inmutable después), P2 (publicación inmediata con versionado), P3 (requeridos solo al editar atributos o recategorizar), P4 (categorías inactivas ocultas en catálogo y alta; visibles en administración y fichas existentes) y P8 (scripts idempotentes y backup verificado; PITR real antes de M6).
2. **Decisiones ratificadas en esta formalización:** PD-01 y PD-02. El Director las ratificó el 2026-12-21 conforme a este documento; el contenido técnico se conserva sin reinterpretaciones.
3. **PD-01 (ratificada):** claves físicas de las tablas nuevas `pk` y `sk`, en minúsculas, con `pk` como HASH y `sk` como RANGE. La definición de atributo usa `pk = categoryId`, `sk = attributeId`; la reserva global usa `pk = ATTRID#<attributeId>`, `sk = 'RESERVE'`. `PK`/`SK` de E1/03 se interpretan como etiquetas lógicas, no como nombres físicos en mayúsculas.
4. **PD-02 (ratificada):** `SpecValue = string | number | boolean | string[]`, sin `null`, sin objetos anidados y sin arrays de elementos no string; el propietario inicial se fija por **canal de creación** (`dynamic` para el alta con `attributes`, `legacy` para la vía V0/importación); la ausencia es clave omitida, `false` es valor presente, `null` es inválido y el multiselect vacío se normaliza a ausencia antes de persistir.
5. **Sin ejecución:** no se modificó código, pruebas, datos, tablas, índices, infraestructura, configuración, credenciales ni E1–E6; no se ejecutaron scripts, migraciones, pruebas, Git ni despliegues. El entorno real y PITR siguen **NO DETERMINABLES**.

---

## 1. Alcance, fuentes y reglas de lectura

- Este documento **precisa** los puntos que el Director señaló como bloqueantes de PD-01 y PD-02: nombres físicos exactos y caja de `PK`/`SK`; definición formal de `SpecValue`; propietario inicial; reglas de ausencia, `false` y `null`. El 2026-12-21 el Director **ratificó** PD-01 y PD-02 conforme a este documento.
- **Registro de ratificación:** PD-01 y PD-02 están **RATIFICADAS** por la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02` de 2026-12-21. Los apartados técnicos conservan el contenido ratificado sin reinterpretación; las menciones a «propuesta», «propuesto» o «se propone» describen el origen técnico de cada regla y no implican que siga pendiente. La ratificación no aprueba R8 ni autoriza M0–M7.
- **Alcance del contrato ratificado:** la ratificación comprende los subpuntos, reglas, contratos y condiciones descritos en este documento. Las condiciones expresas se mantienen: la tabla de índice solo existe si se aprueba P6; la proyección del GSI y el parámetro `S` se fijan en P6/M6; los defaults de nombre físico propuestos mantienen la condición de convención indicada; PITR queda sujeto a P8 y a verificación real del entorno.
- Fuentes normativas:
  - **E1:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ARCHITECTURE-FINAL.md` (§4.1–§4.6, §9.1, §9.7, §10, §14–§17).
  - **E2:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-CORRECTION-REGISTER.md`.
  - **E3:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-DECISIONS-PENDING.md`.
  - **E4:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-ACCEPTANCE-MATRIX.md`.
  - **E5:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-REPORT.md`.
  - **E6:** `TECHSTORE-UNIVERSAL-CATALOG-04-R3-FINAL-CORRECTION-REGISTER.md`.
- Fuentes complementarias: 03, `TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01.md`, `infra/scripts/README.md`, `scripts/backup/README.md`, `scripts/backup/backup.config.psd1` y la lectura de los módulos actuales del repositorio. La lectura de código acredita el estado del repositorio, no el entorno real de producción.
- **Regla de no invención (aplicada al preparar esta precisión):** cuando una precisión no estaba cerrada por E1/03, se propuso una solución explícita marcada como pendiente de ratificación; el Director ratificó las propuestas conforme a este documento sin atribuirle decisiones que no tomó. Para cualquier precisión futura rige la misma regla.

---

## 2. PD-01 — Nombres físicos, claves y esquema de tablas

### 2.1 Ambigüedad detectada

La documentación usa tres notaciones distintas para la misma tabla:

| Fuente | Expresión | Lectura posible |
|---|---|---|
| E1 §4.2.1, §4.2.2, §9.1 | `PK = categoryId`, `SK = attributeId`; reserva `PK = ATTRID#<attributeId>`, `SK = 'RESERVE'` | `PK`/`SK` como nombres físicos en mayúsculas, o como etiquetas lógicas |
| 03 §4.2 y §9.1 | Claves `categoryId` / `attributeId` | Nombres físicos de los atributos de clave |
| Código actual | `CATALOG_CATEGORIES_TABLE` usa `pk`/`sk` en minúsculas (`backend/src/scripts/setup-table.ts` líneas 90–97; `backend/src/repositories/catalog-category.repository.ts` líneas 109–124) | Convención existente del repositorio |

La diferencia es material porque DynamoDB distingue mayúsculas y minúsculas en los nombres de atributos. Una tabla creada con `PK`/`SK` no es compatible con lectores que usan `pk`/`sk`, y viceversa.

### 2.2 Interpretación ratificada

**CONTRATO RATIFICADO (2026-12-21):**

1. `PK` y `SK` en E1/03 son **etiquetas lógicas** de partición y ordenación, no nombres físicos.
2. Los nombres físicos de los atributos de clave de `CATALOG_CATEGORY_ATTRIBUTES_TABLE` y `CATALOG_ATTRIBUTE_INDEX_TABLE` son **`pk`** y **`sk`**, en minúsculas.
3. `categoryId` y `attributeId` son **valores** de `pk`/`sk` en la definición, no nombres de atributos de clave.
4. La reserva global usa la misma tabla con `pk = 'ATTRID#' + attributeId` y `sk = 'RESERVE'`.

**Razones:**

- Es la convención ya usada por `CATALOG_CATEGORIES_TABLE` (`pk`/`sk`) y por la tabla de índice descrita en 03 §9.1 (`pk`/`sk`).
- Evita dos convenciones de caja en el mismo catálogo y errores difíciles de detectar en scripts, lectores, cursores y pruebas.
- Permite que definición y reserva convivan en la misma tabla sin colisión semántica: la reserva necesita usar la partición para `ATTRID#<attributeId>` y la ordenación para `'RESERVE'`, y a la vez conservar los campos de dominio `attributeId` y `categoryId` (categoría propietaria). Si los nombres físicos fueran `categoryId`/`attributeId`, la reserva tendría que escribir `categoryId = 'ATTRID#...'` y `attributeId = 'RESERVE'`, chocando con el significado de esos campos.
- E1 denomina `(categoryId, attributeId)` la **representación lógica** de la definición, lo que confirma que son valores, no nombres físicos.

**Alternativa considerada y no adoptada:** usar `PK`/`SK` en mayúsculas. Sería literal respecto de la notación de E1, pero introduciría una segunda convención frente a `CATALOG_CATEGORIES_TABLE` y obligaría a que todos los scripts, lectores y pruebas nuevas usaran mayúsculas de forma uniforme. El Director no adoptó esta alternativa: ratificó `pk`/`sk` en minúsculas. Un cambio futuro a mayúsculas requeriría una decisión expresa nueva y aplicarse a las dos tablas nuevas y a sus verificadores; la tabla de categorías existente no se renombra.

**Alternativa rechazada:** usar `categoryId`/`attributeId` como nombres físicos de clave. La reserva global quedaría semánticamente colisionada y no podría almacenar el `attributeId` real y la categoría propietaria en los mismos atributos de clave.

### 2.3 Esquema ratificado de `CATALOG_CATEGORY_ATTRIBUTES_TABLE`

| Elemento | Valor ratificado |
|---|---|
| Nombre lógico | `CATALOG_CATEGORY_ATTRIBUTES_TABLE` |
| Variable de entorno | `CATALOG_CATEGORY_ATTRIBUTES_TABLE` |
| Default | `TechStoreCatalogCategoryAttributes` (condicionado a que se mantenga la convención `TechStore*` actual) |
| Partition key | `pk` (String, `HASH`) |
| Sort key | `sk` (String, `RANGE`) |
| `AttributeDefinitions` | `pk` S, `sk` S |
| `BillingMode` | `PAY_PER_REQUEST` |
| GSI | Ninguno |
| TTL | Deshabilitado en la tabla; `reservationExpiresAt` es un indicador operativo, no TTL |
| PITR | Sujeto a P8; se verifica por su API propia, no por TTL |

**Definición de atributo (item):**

```text
pk = categoryId
sk = attributeId

campos de CategoryAttributeRecord:
  categoryId, attributeId, key, semanticId, label, controlType,
  required, unit?, dimension?, group?, placeholder?, hint?,
  defaultValue?, options, validations, flags, status, version,
  createdAt, updatedAt, deprecatedAt?

procedencia inmutable (E1 §4.2.2):
  creationSource: 'admin' | 'import' | 'legacy-migration'
  creationOperationId?: string
  creationRequestHash?: string
  creationReservationId?: string
```

- `categoryId` cumple el contrato actual: `cat-<uuid4>` o `uncategorized`, máximo 64 bytes UTF-8, sin `#` ni U+0000.
- `attributeId` cumple `^[a-z][a-z0-9_.-]{1,63}$`, máximo 64 bytes UTF-8, y es globalmente único mediante la reserva.
- `pk`/`sk` son los atributos de clave; `categoryId`/`attributeId` se conservan también como campos del ítem para lectores y proyecciones, igual que `CATALOG_CATEGORIES_TABLE` conserva `categoryId` además de `sk`.
- No se usa `PK=CAT#...`/`SK=ATTR#...` en esta tabla. Esos prefijos pertenecen exclusivamente a `CATALOG_ATTRIBUTE_INDEX_TABLE`.

**Reserva global (item):**

```text
pk = 'ATTRID#' + attributeId
sk = 'RESERVE'

attributeId, categoryId, requestHash, operationId, reservationId,
state: 'reserved' | 'committed' | 'retired',
reservationExpiresAt?, createdAt, updatedAt, committedAt?, retiredAt?
```

- La reserva usa la misma tabla y una partición distinta de la definición.
- `attributeId` no contiene `#`, por lo que el prefijo `ATTRID#` es inequívoco.
- `reservationExpiresAt` no es TTL ni condición de liberación; la liberación exige la recuperación explícita de E1 §4.2.2.
- `state` y las transiciones se conservan literalmente de E1 §4.2.2.

**Límites de clave:**

- Definición: `B(pk) = B(categoryId) ≤ 64`; `B(sk) = B(attributeId) ≤ 64`; `B(pk) + 1 + B(sk) ≤ 231`.
- Reserva: `B(pk) = 7 + B(attributeId) ≤ 71`; `B(sk) = 7`; total muy por debajo de 230/231.
- Se valida en bytes UTF-8 antes de persistir; no se trunca ni se hashea silenciosamente.

### 2.4 Esquema ratificado de `CATALOG_ATTRIBUTE_INDEX_TABLE` (condicionada a P6)

| Elemento | Valor ratificado |
|---|---|
| Nombre lógico | `CATALOG_ATTRIBUTE_INDEX_TABLE` |
| Variable de entorno | `CATALOG_ATTRIBUTE_INDEX_TABLE` |
| Default | `TechStoreCatalogAttributeIndex` (condicionado a que se mantenga la convención `TechStore*`) |
| Partition key | `pk` (String, `HASH`) |
| Sort key | `sk` (String, `RANGE`) |
| `AttributeDefinitions` | `pk` S, `sk` S; además `gsiPendingPk` S y `gsiPendingSk` S si se crea el GSI |
| GSI | `sync-pending-index`: HASH `gsiPendingPk`, RANGE `gsiPendingSk`; sparse |
| Proyección del GSI | **Propuesta mínima ratificada, condicionada a P6/M6:** `KEYS_ONLY`; el worker lee el ítem base `SYNC#<productId>` para estado, lease y reintento. La proyección definitiva se fija en P6/M6. |
| TTL | Solo para snapshots y SYNC `synced`, según E1 §9.3; los SYNC `pending`/`syncing` no llevan TTL. El atributo TTL exacto se fija en M6/P6. |
| PITR | Sujeto a P8; API propia, no TTL |

- La tabla **no existe** si P6 se rechaza.
- `gsiPendingPk = 'PENDING#' + shard(productId)` y `gsiPendingSk = epochMillisPadded(nextAttemptAt) + '#' + productId`, con `S` parámetro de M6.
- Solo los SYNC `pending`, `syncing` o `error` llevan las claves del GSI.
- El GSI es eventual; la reconciliación es la red de seguridad, no una promesa de tiempo real.

### 2.5 Contrato de verificación para M1

El script de M1 debe verificar la forma existente, no confiar en «ya existe»:

1. `DescribeTable` antes de crear.
2. Si existe, comparar exactamente:
   - `KeySchema`: `pk` HASH, `sk` RANGE.
   - `AttributeDefinitions`: solo los atributos de clave esperados, con tipos `S`/`N` correctos.
   - `GlobalSecondaryIndexes`: ninguna en la tabla de atributos; en la tabla de índice, exactamente `sync-pending-index` con su `KeySchema` y proyección.
   - `BillingModeSummary.BillingMode`: `PAY_PER_REQUEST`.
   - `TableStatus`: `ACTIVE`.
   - `TimeToLiveDescription`: deshabilitado en atributos; en índice, conforme a E1 §9.3.
3. `CreateTable` que devuelve «ya existe» **no** es éxito por sí solo; después se describe y se verifica.
4. PITR se verifica con su API propia (`DescribeContinuousBackups`/`UpdateContinuousBackups`), nunca con `UpdateTimeToLive`.
5. Dos ejecuciones consecutivas deben ser idempotentes y no destructivas.
6. Una tabla incompatible produce error explícito, salida distinta de cero y ninguna escritura de reparación automática.
7. Permisos mínimos: `DescribeTable`, `CreateTable` si falta, `UpdateTimeToLive` solo si se autoriza, `GetItem`/`Query` para verificación; `Scan` solo en jobs con límite y checkpoint.

**Estado actual del repositorio:** `backend/src/scripts/setup-table.ts` crea `PRODUCTS_TABLE` con clave `id` y GSI `category-price-index`, y `CATALOG_CATEGORIES_TABLE` con `pk`/`sk`; si la tabla existe, registra «ya existe» y regresa sin comparar esquema (líneas 29–35 y 75–83). Eso no cumple E1 §9.7 ni AC-28; M1 debe corregirlo. No se modifica en esta tarea.

### 2.6 Migración M4a y compatibilidad

- M4a crea reservas `committed` para todos los atributos existentes y verifica que no hay `attributeId` duplicado ni definición sin reserva.
- Las definiciones existentes reciben `creationSource='legacy-migration'`; si no hay evidencia fiable de la operación original, los campos de procedencia quedan ausentes y no promueven reservas `reserved`.
- La migración **no cambia la clave física** de las definiciones ni reescribe IDs.
- Mientras la verificación no esté completa, el alta de atributos queda bloqueada.
- La tabla de atributos sirve igual para categorías semilla (`cat-<uuid4>`) y categorías libres; no depende de `idPrefix`.

### 2.7 Consecuencias de la precisión

| Decisión | Consecuencia |
|---|---|
| `pk`/`sk` en minúsculas | Ratificada: coherencia con la tabla de categorías y con el código actual; `PK`/`SK` de E1/03 se documentan como etiquetas lógicas. |
| Alternativa no adoptada: `pk`/`sk` en mayúsculas | Literalidad con E1; segunda convención y riesgo de incompatibilidad con lectores existentes. |
| `categoryId`/`attributeId` como claves | Rechazada: colisión semántica con la reserva global. |
| Tabla de atributos sin GSI | Correcto para el patrón de acceso por categoría; máximo 100 atributos por categoría. |
| Tabla de índice condicionada a P6 | No se crea ni se verifica si P6 no se aprueba. |
| TTL deshabilitado en atributos | `reservationExpiresAt` no se convierte en TTL ni libera reservas. |
| PITR por API propia | No se confunde con TTL; el entorno real sigue NO DETERMINABLE. |

### 2.8 Puntos ratificados en PD-01

Todos los puntos PD-01.1–PD-01.8 fueron **RATIFICADOS** por el Director el 2026-12-21 conforme a este documento.

| ID | Punto | Contrato ratificado |
|---|---|---|
| **PD-01.1** | Nombres físicos de clave | `pk` y `sk`, minúsculas, HASH/RANGE |
| **PD-01.2** | Interpretación de `PK`/`SK` | Etiquetas lógicas, no nombres físicos |
| **PD-01.3** | Clave de definición | `pk = categoryId`, `sk = attributeId`; `categoryId`/`attributeId` también como campos |
| **PD-01.4** | Clave de reserva | `pk = ATTRID#<attributeId>`, `sk = 'RESERVE'` |
| **PD-01.5** | Tabla de índice | Condicionada a P6; `pk`/`sk`; GSI `sync-pending-index` |
| **PD-01.6** | TTL y PITR | TTL deshabilitado en atributos; PITR por API propia, sujeto a P8 |
| **PD-01.7** | Verificación M1 | `DescribeTable` + comparación exacta; dos ejecuciones; error explícito |
| **PD-01.8** | Migración M4a | Reservas para definiciones existentes; sin cambiar claves ni IDs |

---

## 3. PD-02 — `SpecValue`, propietario inicial y reglas de ausencia

### 3.1 Ambigüedades detectadas

1. `SpecValue` se usa en `ProductRecord.specs: Record<string, SpecValue>` (E1 §4.3; 03 §4.3), pero no está definido formalmente.
2. No está explicitado si un producto nuevo nace `legacy` o `dynamic`, ni el valor inicial de `attributeSchemaVersion`, especialmente en categorías libres (`category: null`).
3. Las reglas de ausencia, `false`, `null` y multiselect vacío están repartidas entre E1 §4.4, 03 §4.4, AC-52 y el contrato de escritura, sin una semántica única de PATCH.
4. `specs` y `attributes` tienen propietario único, pero no está cerrado cómo se borra un valor sin usar `null` ni cómo se distingue «no informado» de «vacío».

### 3.2 Definición formal de `SpecValue`

**CONTRATO RATIFICADO (2026-12-21):**

```ts
export type SpecScalar = string | number | boolean;
export type SpecValue = SpecScalar | string[];
```

Reglas:

- **Sin `null`:** `null` no es un `SpecValue` válido ni dentro de `specs` ni dentro de arrays.
- **Sin `undefined` persistido:** la ausencia se representa omitiendo la clave; `undefined` no se serializa.
- **Sin objetos anidados:** `specs` es un mapa plano de valores escalares o arrays de strings. No se admiten `Date`, binarios, mapas ni listas de números/booleanos.
- **Números finitos:** se rechazan `NaN`, `Infinity` e `-Infinity`. Los límites de enteros/decimales y rangos los impone el esquema V0 para `legacy` o la definición del atributo para `dynamic`; `SpecValue` no sustituye esa validación.
- **Strings:** se preserva el valor histórico; la validación semántica (longitud, regex, opciones) la aplica el esquema V0 o la definición del atributo. No se normaliza ni se recorta silenciosamente.
- **Arrays:** solo de strings, sin `null`; para `dynamic` se aplica el máximo de 20 valores multiselect de E1 §4.2 y se rechazan duplicados; para `legacy` se preserva el valor histórico tal como está, sin deduplicar.
- **Cobertura:** la unión cubre todos los valores producidos por los cuatro esquemas V0 de `specs` (`product.ts` líneas 17–89: strings, numbers, booleans y arrays de strings). Si M0 encuentra un valor histórico fuera de la unión, **no se coacciona**: se registra y se propone una extensión documental; no se pierde el dato.

**Distinción con `AttributeValue`:**

```ts
export type AttributeScalar = string | number | boolean;
export type AttributeValue = AttributeScalar | string[]; // sin null
```

`SpecValue` y `AttributeValue` comparten forma estructural, pero **no son el mismo contrato**:

- `SpecValue` describe el histórico `specs`, validado por V0/`LEGACY_SPEC_MAP`.
- `AttributeValue` describe `attributes`, validado por la definición de la categoría.
- No se usa `SpecValue` para validar `attributes` ni `AttributeValue` para reescribir `specs`.

### 3.3 Propietario inicial y `attributeSchemaVersion`

**CONTRATO RATIFICADO (2026-12-21):**

El propietario se determina por el **canal de creación/escritura**, no por el tipo técnico de la categoría:

| Vía | `category` | `specs` | `attributesOwner` | `attributes` | `attributeSchemaVersion` |
|---|---|---|---|---|---|
| Alta dinámica (`POST /admin/products` con `attributes`, incluido `{}`) | `technicalType` de la categoría o `null` | `{}` | `dynamic` | Validado contra el esquema de la categoría; puede ser `{}` | `schemaVersion` de la categoría en la creación |
| Alta V0/compatibilidad/importación con `specs` | Tipo técnico | Validado por V0 | `legacy` | Ausente | Ausente |
| Producto V0 existente leído por V1 | Tipo técnico | Conservado | `legacy` por defecto de lectura | Ausente | Ausente |
| Producto en categoría libre (`technicalType: null`) | `null` | `{}` | `dynamic` | Validado contra el esquema libre; puede ser `{}` | `schemaVersion` de la categoría (0 si no hay atributos) |

Reglas:

1. **Nuevo producto dinámico:** nace `dynamic`; no requiere promoción. `specs: {}` queda congelado como histórico vacío.
2. **Nuevo producto legacy:** nace `legacy`; `specs` es la fuente de verdad; no tiene `attributes`.
3. **Producto existente:** se lee como `legacy` si falta `attributesOwner`; la migración debe escribir `legacy` explícitamente antes de habilitar escrituras dinámicas. No se infiere `dynamic` por tener `categoryId` o por estar en una categoría nueva.
4. **Categoría libre:** no tiene esquema V0; su producto debe crearse por la vía dinámica, con `category: null` y `specs: {}`. No se fabrican `specs`.
5. **Prohibición de mezcla:** un producto no puede tener a la vez `specs` poblado y `attributes` poblado. El propietario único decide qué fuente se lee y escribe.
6. **`attributeSchemaVersion`:**
   - En `dynamic`, es un entero ≥0, presente, fijado en la creación, en la promoción `legacy → dynamic` y en la recategorización, con el `schemaVersion` de la categoría usado para validar.
   - Es **provenance histórica**, no la versión vigente: la validación actual usa el `schemaVersion` vigente de la categoría y `expectedSchemaVersion`/ETag. No se actualiza en cada edición de atributos; el banner de esquema obsoleto de 03 §6.6 puede compararlo con el vigente.
   - En `legacy`, está ausente. Si un registro `dynamic` carece de él, se trata como desconocido y se exige revalidación antes de la siguiente escritura de atributos; no se inventa `0` silenciosamente.
7. **Promoción:** `legacy → dynamic` es atómica; siembra los valores resueltos actuales (proyección `LEGACY_SPEC_MAP` + valores enviados), valida requeridos y tipos, marca `dynamic` y fija `attributeSchemaVersion`. Si falla, no se marca. No se borra `specs`.
8. **Recategorización:** no cambia `category`, `specs`, ID ni `attributesOwner`; valida el esquema destino con los valores efectivos (proyección legacy o atributos dynamic), actualiza `categoryId`, asociación y `attributeSchemaVersion` al `schemaVersion` destino, y bloquea si faltan requeridos. No hay descarte silencioso.

### 3.4 Ausencia, `false`, `null` y multiselect vacío

**CONTRATO RATIFICADO (2026-12-21):**

| Caso | Representación canónica | Efecto |
|---|---|---|
| No informado / desconocido | Clave **ausente** en `attributes` | «No informado»; sin entrada de presencia; excluido de filtros negativos salvo que el operador lo declare |
| Booleano `false` | Clave presente con `false` | Valor presente; entrada de presencia y de valor; filtro `false`; comparación «No» |
| Booleano `true` | Clave presente con `true` | Valor presente; filtro `true`; comparación «Sí» |
| Número `0` | Clave presente con `0` | Valor presente; no se confunde con ausencia |
| Texto vacío | No se persiste | `VALUE_EMPTY` tras canonicalizar; el usuario debe omitir la clave para borrar |
| Multiselect vacío `[]` | Se normaliza a **ausencia** antes de persistir | No se guarda `[]`; no genera presencia; `exists=false`; la UI muestra «No informado» |
| Valor borrado | Se elimina la clave | Vuelve a «No informado»; no se escribe `null` |
| `null` | **Inválido** | Se rechaza en la frontera; no se convierte en ausencia ni en `false` |
| Atributo no aplicable | Definición ausente en la categoría | No aparece en ficha, formulario ni comparación |

Reglas adicionales:

- **`null` no es un mecanismo de borrado.** Para borrar, se omite la clave en el mapa completo de `attributes` (véase §3.5).
- **Arrays:** sin `null`; para `dynamic`, valores únicos y máximo 20; para `legacy`, se preserva el array histórico.
- **`specs`:** `{}` es válido para «sin especificaciones»; `null` no es válido; no se persisten claves con `undefined`.
- **Índice:** `false` sí genera presencia; `[]` normalizado a ausencia no genera presencia; un atributo ausente tampoco. Esto satisface AC-52 sin introducir un tercer estado persistido.
- **Base documental de la regla de multiselect vacío:** E1 §9.2 y §12.4 establecen que «un multiselect vacío o un atributo ausente no genera presencia», y AC-52 prueba ambos casos para `exists`. La documentación no fija si `[]` se persiste o se normaliza; el Director ratificó la normalización a ausencia para que «No informado» tenga una única representación canónica. La alternativa —persistir `[]` como valor presente sin entrada de presencia— no fue adoptada; cambiarla requeriría una nueva decisión expresa y el ajuste de PD-02.8/PD-02.9 y de las pruebas de AC-52.

### 3.5 Semántica de escritura y borrado

**CONTRATO RATIFICADO (2026-12-21):**

1. **`POST /admin/products`:**
   - Si incluye `attributes` (aunque sea `{}`), el producto nace `dynamic`; `specs` debe ser `{}` o estar ausente y se persiste `{}`.
   - Si incluye `specs` y no `attributes`, nace `legacy`; se valida con V0.
   - Si incluye ambos con contenido, se rechaza: no se mezclan fuentes.
2. **`PATCH /admin/products/:id`:**
   - Metadatos, imágenes, precio, stock, garantía o estado: no validan atributos ni cambian el propietario (P3 aprobada).
   - Con `attributes`: se interpreta como **mapa completo** de atributos dinámicos. El servidor valida y reemplaza el mapa; las claves omitidas se eliminan (ausencia). No se usa `null` para borrar.
   - Si el producto es `legacy`, la misma escritura ejecuta la promoción atómica: siembra la proyección legacy, superpone el mapa enviado, valida requeridos y tipos, marca `dynamic` y congela `specs`.
   - Si el producto es `dynamic`, no se acepta `specs` en la misma escritura; se rechaza para no reabrir la fuente histórica.
   - `expectedSchemaVersion` es obligatorio al escribir atributos; si no coincide, `409 SCHEMA_CHANGED` con el esquema vigente y conservación de los valores del usuario.
3. **Borrado de un valor:** el mecanismo canónico es omitir la clave del mapa completo de `attributes`. Para `multiselect`, enviar `[]` se acepta y se normaliza a ausencia (mismo resultado canónico que omitir); `[]` no se persiste. Para atributos escalares, `null`, la cadena vacía y `[]` se rechazan (`INVALID_ATTRIBUTE_VALUE`/`VALUE_EMPTY` según corresponda), no se interpretan como borrado.
4. **`specs` en `dynamic`:** inmutable; cualquier intento de escritura se rechaza, no se ignora en silencio.
5. **`attributes` en `legacy`:** solo se escribe mediante promoción en la misma operación; nunca se escribe directamente.

Esta semántica elimina la ambigüedad «`null` = borrar» y hace que la ausencia sea la única representación de «No informado», conforme a E1 §4.4 y 03 §4.4. El Director ratificó el mapa completo de `attributes`; un PATCH parcial con una lista explícita de claves a borrar sería un contrato nuevo y requeriría ratificación aparte.

### 3.6 `specs`, `LEGACY_SPEC_MAP` y ciclo de vida

- `specs` es obligatorio en el registro; para `legacy` es la fuente de verdad; para `dynamic` queda congelado como histórico (`{}` o los valores que tenía al promover).
- `specs` **no se elimina** en ninguna fase, ni siquiera en M7.
- `LEGACY_SPEC_MAP` es una constante de código, no editable, indexada por `TechnicalType`; los pares exactos y el `semanticId` de la semilla se fijan en M2 con pruebas (E1 §17.8).
- No hay entrada para `category: null`: un producto de categoría libre no tiene tipo técnico y no se proyecta.
- La proyección es de **lectura**: no escribe `specs`, no infiere el tipo técnico y no cambia el propietario.
- Los campos de `specs` sin equivalente en el mapa quedan históricos; no se eliminan ni se presentan como atributos equivalentes.
- La promoción conserva todos los valores; la recategorización no reescribe `specs`.

### 3.7 Frontera V0/V1 y persistencia

- V0 no puede leer `attributesOwner`, `attributes`, `attributeSchemaVersion`, `categoryId`, `category: null`, `specs: {}` fuera de sus uniones estrictas ni IDs `gen`/declarados. La frontera V1 de E1 §10.2 ya incluye estos campos; P1/P9/P10 la amplían de forma firme.
- V1 debe ser un lector tolerante (`.passthrough()` + `raw`) que preserve campos desconocidos en lectura, PATCH, round-trip y jobs.
- Antes de la primera escritura nueva se exige gate V0 y verificación de que no hay instancias V0 activas.
- El rollback a V0 solo es posible si ningún ítem viola los esquemas V0 versionados; el rollback funcional a V1 no elimina tablas ni campos.
- `SpecValue` y `AttributeValue` deben representarse en V1 sin rechazar los valores históricos; la validación semántica se aplica por propietario.

### 3.8 Interacción con las decisiones ya aprobadas

| Decisión | Interacción con PD-02 |
|---|---|
| **P1 A** | `category: null` y `specs: {}` son representables; el producto de categoría libre nace `dynamic` y no fabrica `specs`. |
| **P9** | La verdad del tipo técnico está en `product.category`; `LEGACY_SPEC_MAP` se indexa por ese tipo y no por `idPrefix` ni por la categoría administrativa. |
| **P10** | `idPrefix` no afecta a `SpecValue`, `attributesOwner` ni `specs`; los IDs existentes no se reescriben. |
| **P2** | Publicación inmediata: el esquema vigente se usa al crear/promover; no hay borrador que cambie la validación. `attributeSchemaVersion` es provenance, no versión de borrador. |
| **P3** | Los productos legacy existentes no se validan al editar metadatos; sí al editar atributos o recategorizar. Un producto nuevo con `attributes` sí valida requeridos en su creación, porque es una escritura de atributos. |
| **P4** | Desactivar una categoría no cambia `specs`, `attributesOwner`, `category`, ID ni la validez de las fichas existentes. |
| **P8** | El backup verificado debe cubrir `PRODUCTS_TABLE`, `CATALOG_CATEGORIES_TABLE` y las tablas nuevas; PITR se verifica por API antes de M6. |

### 3.9 Puntos ratificados en PD-02

Todos los puntos PD-02.1–PD-02.12 fueron **RATIFICADOS** por el Director el 2026-12-21 conforme a este documento.

| ID | Punto | Contrato ratificado |
|---|---|---|
| **PD-02.1** | Definición de `SpecValue` | `string \| number \| boolean \| string[]`; sin `null`, sin objetos, arrays de strings |
| **PD-02.2** | `AttributeValue` | Se mantiene `string \| number \| boolean \| string[]`, sin `null` |
| **PD-02.3** | Propietario inicial | `dynamic` si el alta incluye `attributes`; `legacy` si usa `specs`/V0; existentes `legacy` |
| **PD-02.4** | Categoría libre | Producto `dynamic`, `category: null`, `specs: {}`, sin proyección legacy |
| **PD-02.5** | `attributeSchemaVersion` | Presente en `dynamic`; fijado en creación/promoción/recategorización; provenance, no versión vigente |
| **PD-02.6** | Ausencia y `false` | Clave ausente = «No informado»; `false` presente; `0` presente |
| **PD-02.7** | `null` | Inválido; no borra ni equivale a ausencia |
| **PD-02.8** | Multiselect vacío | `[]` se normaliza a ausencia; no se persiste ni genera presencia |
| **PD-02.9** | Borrado | Se omite la clave en el mapa completo de `attributes`; no se usa `null` |
| **PD-02.10** | `specs` en `dynamic` | Inmutable; no se lee para resolver valores ni se escribe |
| **PD-02.11** | `LEGACY_SPEC_MAP` | Constante por `TechnicalType`; sin entrada para `null`; pares exactos en M2 |
| **PD-02.12** | Promoción y recategorización | Promoción atómica; recategorización valida destino sin cambiar tipo/ID/specs |

---

## 4. Coherencia transversal y dependencias

### 4.1 Con P1/P9/P10

- `product.category: TechnicalType | null` y `CatalogCategoryRecord.technicalType: TechnicalType | null` siguen siendo la base; PD-02 no introduce un quinto tipo ni fabrica `specs`.
- La categoría libre produce `category: null`, `specs: {}` y, según el contrato ratificado, `attributesOwner: 'dynamic'`.
- `idPrefix` no participa en `SpecValue`, `attributesOwner`, claves de tabla ni `LEGACY_SPEC_MAP`.
- Los IDs existentes no se reescriben; las claves nuevas usan `categoryId`/`attributeId`, no el prefijo del producto.

### 4.2 Con P2/P3/P4/P8

- **P2:** la publicación inmediata usa el `schemaVersion` vigente; `attributeSchemaVersion` es provenance. No hay estados borrador que cambien la validación.
- **P3:** los legacy existentes conservan la matriz de estrictez; solo la edición de atributos o la recategorización exigen requeridos. El alta nueva con `attributes` valida requeridos por ser escritura de atributos.
- **P4:** las categorías inactivas no alteran `specs`, `attributesOwner`, IDs ni fichas existentes; no se asignan productos nuevos.
- **P8:** el backup verificado debe cubrir las tablas de catálogo y los campos nuevos; PITR real antes de M6. El entorno sigue NO DETERMINABLE.

### 4.3 Dependencias M0–M7

| Fase | Dependencia de esta precisión |
|---|---|
| **M0** | Inventario read-only de `specs` reales, valores fuera de `SpecValue`, categorías custom, productos sin `categoryId` y asignaciones mixtas. |
| **M1** | Lector V1 tolerante; tablas y verificación de esquema; `SpecValue`/`AttributeValue`; gate V0. |
| **M2** | Semilla de categorías/atributos; `LEGACY_SPEC_MAP` y `semanticId` con pruebas. |
| **M3** | Lectura dual con cobertura declarada; sin escritura nueva. |
| **M4a** | Reservas globales de `attributeId`; migración `legacy-migration`; sin cambiar claves. |
| **M4b** | Escritura dinámica, promoción atómica, PATCH completo de `attributes`, reglas de ausencia/`false`/`null`. |
| **M5** | Tools y filtros por categorías/atributos reales; sin enum fijo ni inferencia por prefijo. |
| **M6** | Backfill/índice solo si P5/P6; copia verificada; PITR; TTL de snapshots/SYNC. |
| **M7** | Limpieza solo con orden expresa; `specs` no se elimina. |

### 4.4 Riesgos que evitó la precisión ratificada

- **PD-01:** crear la tabla con `PK`/`SK` y leerla con `pk`/`sk` (o al revés) produce una tabla inoperable; la reserva y la definición podrían colisionar si se usan nombres de dominio como claves.
- **PD-02:** un `SpecValue` demasiado estrecho puede rechazar datos históricos; uno demasiado amplio debilita la validación. Un propietario inicial ambiguo obliga a promociones innecesarias o permite mezclar fuentes. Usar `null` como borrado contradice E1 §4.4 y AC-52.
- **Transversal:** el backup actual no cubre las tablas nuevas; M6 exige copia verificada y PITR real.

---

## 5. Ratificación del Director

Ambas decisiones fueron **RATIFICADAS** por el Director el **2026-12-21**, conforme a la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`, que ordena formalizar este documento sin reinterpretar, simplificar ni modificar sus propuestas.

| ID | Punto | Propuesta | Resolución | Fecha | Observaciones |
|---|---|---|---|---|---|
| **PD-01** | Claves físicas y caja | `pk`/`sk` minúsculas; definición `pk=categoryId`, `sk=attributeId`; reserva `pk=ATTRID#<attributeId>`, `sk='RESERVE'` | **RATIFICADA** | 2026-12-21 | Subpuntos PD-01.1–PD-01.8 ratificados conforme a este documento; referencia: `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`. |
| **PD-02** | `SpecValue`, propietario y ausencia | `SpecValue = string \| number \| boolean \| string[]`; `dynamic` si alta con `attributes`; ausencia = clave omitida; `false` presente; `null` inválido; `[]` normalizado a ausencia | **RATIFICADA** | 2026-12-21 | Subpuntos PD-02.1–PD-02.12 ratificados conforme a este documento; referencia: `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`. |

---

## 6. Límites, no ejecución y estado final

- **Archivos creados/actualizados en esta formalización:** `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` (registro de ratificación y estado), `TECHSTORE-UNIVERSAL-CATALOG-DIRECTOR-DECISIONS-REVIEW-01.md` (§7.2 y referencias de estado), documentos de gobernanza dependientes actualizados solo en estado y contratos directamente afectados, y `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-FORMALIZATION-REPORT-01.md` (informe documental).
- **Sin modificaciones fuera de alcance:** no se modificaron E1–E6, el documento base 03, código, pruebas, datos, tablas, índices, infraestructura, configuración, credenciales ni scripts.
- **Sin ejecución:** no se ejecutaron scripts, migraciones, pruebas, operaciones Git ni despliegues. No se creó ninguna tabla, índice, reserva ni dato.
- **Sin resoluciones implícitas:** PD-01 y PD-02 están ratificadas y formalizadas documentalmente según §5; R8 no está aprobado; M0–M7 no están autorizadas. El entorno real, la cobertura de backups y PITR siguen NO DETERMINABLES.
- **Estado final:** **PD-01 Y PD-02: RATIFICADAS POR DIRECCIÓN Y FORMALIZADAS DOCUMENTALMENTE.** / **R8: PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN.** / **M0–M7: NO AUTORIZADAS.**
