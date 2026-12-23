# TECHSTORE-UNIVERSAL-CATALOG-03 — Especificación arquitectónica final

**Proyecto:** TechStore AI — `G:\misproyectos\techstore-ai`
**Director:** Alex Salvatierra · **Ejecutor:** Deep / DeepSeek · **Auditor:** ChatGPT
**Naturaleza:** documento de diseño. **No autoriza implementación.**
**Estado:** corregido y consolidado, PENDIENTE DE APROBACIÓN.
**Actualización normativa documental 2026-12-21:** **PD-01 y PD-02 RATIFICADAS** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`; decisiones aprobadas: P1, P2, P3, P4, P8, P9 y P10; pendientes: P5a, P5b, P5c, P6, P7, P11 y P12; R8 sigue pendiente de verificación independiente y aprobación; M0–M7 no autorizadas.
**Hash SHA-256 previo a la actualización 2026-12-21:** `408F99CE20F1F90986C063C019C889FF0ECB7942F00953CBF8C93F3CD7CA278F`.

---

## Convención de evidencia

| Etiqueta | Significado |
|---|---|
| **DEMOSTRADO** | Verificado leyendo el código del repositorio en esta sesión, con archivo y línea. |
| **REPORTADO** | Proviene de informes previos o de decisiones del Director; no re-ejecutado aquí. |
| **NO DETERMINABLE** | Requiere datos de producción, despliegue real o dry-run autorizado. |
| **PROPUESTA** | Diseño nuevo de este documento; no existe en el código. |
| **DECISIÓN PENDIENTE** | Requiere pronunciamiento expreso del Director; este documento no la toma. |

Ninguna PROPUESTA se presenta como hecho implementado. Ninguna DECISIÓN PENDIENTE se resuelve por iniciativa del ejecutor.

---

# 1. Resumen ejecutivo

La especificación 02 era internamente inconsistente en ocho puntos. Este documento los corrige y, donde la corrección exige una decisión de negocio, la deja explícita.

**Correcciones estructurales respecto de 02:**

| # | Inconsistencia de 02 | Corrección en 03 |
|---|---|---|
| 1 | `technicalType` se "derivaba" de la categoría, pero se admitían categorías sin tipo | El tipo técnico es un campo **propio del producto**, nullable solo a partir de M1. Se presentan tres alternativas y se recomienda una; **decide el Director** (P1, P9, P10). |
| 2 | `specs` y `attributes` podían contradecirse | Modelo de **propietario único** (`attributesOwner`): un producto es *legacy* o *dynamic*; nunca se mezclan claves. Sin `null` almacenado: la ausencia es la única representación de "no informado". |
| 3 | Se afirmaba compatibilidad con versiones anteriores sin prueba | **DEMOSTRADO** que `productSchema` es `.strict()` y `fromStoredItem` lo aplica: un backend anterior a M1 **no puede leer** ítems con campos nuevos. Se define frontera de versión y objetivo de rollback. |
| 4 | Publicación inmediata vs. borrador, ambas afirmadas | Un único contador `schemaVersion` con reglas explícitas; publicación inmediata **recomendada**, decisión del Director (P2). |
| 5 | Un atributo requerido nuevo podía romper ediciones ajenas | **Matriz de estrictez por tipo de mutación**: editar nombre/precio/stock/imágenes nunca valida atributos. |
| 6 | Reordenar 100 atributos + categoría = 101 acciones transaccionales | El orden deja de vivir en cada atributo: se guarda como **array en el ítem de categoría**. Reordenar = **1 escritura**. Se documentan los recuentos de acciones por operación. |
| 7 | `Query` por `attributeId` no devuelve orden | Orden explícito por `attributeOrder[]`; nunca se asume orden de DynamoDB. |
| 8 | Se prometía "consistencia en segundos" sin mecanismo | Se define marcador de sincronización, cola de reintento, job de reconciliación y métricas. **Sin SLA comprometido** hasta medirlo (P11). |

**Lo que NO cambia y queda garantizado:** los cuatro tipos técnicos (`laptop`, `monitor`, `peripheral`, `component`), sus prefijos de ID (`lap-`, `mon-`, `per-`, `com-`), el GSI `category-price-index`, las validaciones históricas de `specs`, y la integridad de IDs, imágenes, garantía, stock y precios de todos los productos existentes.

**Advertencia central de esta versión:** la compatibilidad hacia atrás **no es gratuita ni universal**. Existe una frontera de versión obligatoria (§10.3). Afirmar lo contrario sería falso.

---

# 2. Hechos actuales verificados

## 2.1 Verificados en esta sesión (DEMOSTRADO)

| ID | Hecho | Evidencia |
|---|---|---|
| D1 | Cuatro tipos técnicos cerrados: `laptop`, `monitor`, `peripheral`, `component`. | `backend/src/schemas/product.ts` |
| D2 | Cada tipo tiene esquema Zod de `specs` estricto e independiente. | `product.ts:109` `specsSchemaForCategory` |
| D3 | **`productSchema` es un `z.discriminatedUnion('category', …)` con `.strict()` en las cuatro ramas.** | `product.ts:281-309` |
| D4 | **La lectura desde DynamoDB aplica `productSchema.parse(rest)`**, por lo que cualquier campo desconocido hace fallar la lectura, no solo la escritura. | `repositories/product.repository.ts:397` |
| D5 | Existen 6 tipos de control en el frontend: `text`, `number`, `integer`, `select`, `multiselect`, `boolean`. | `frontend/.../product-specs.ts:10-16` |
| D6 | Las 4 listas de campos están hardcodeadas (`LAPTOP_FIELDS`, `MONITOR_FIELDS`, …) y `specFieldsFor(category)` solo consulta ese mapa. | `product-specs.ts:48-317` |
| D7 | IDs de producto con prefijo por tipo técnico y `randomUUID()`. | `services/admin-product.service.ts:26-35` |
| D8 | La actualización de producto no permite cambiar de tipo técnico. | `admin-product.service.ts` (update parcial tipado) |
| D9 | Tabla `CATALOG_CATEGORIES_TABLE` con claves genéricas `pk`/`sk`, **sin GSI**. | `scripts/setup-table.ts:75-108` |
| D10 | Asociación **bilateral** producto↔categoría: `CAT#<categoryId>` / `PROD#<productId>` y `PROD#<productId>` / `CAT`, más locks de nombre y contadores, en `TransactWriteItems`. | `repositories/catalog-category.repository.ts:106-160, 333-360` |
| D11 | `uncategorized` es reservada; categoría con productos no se elimina. | `schemas/catalog-category.ts`, `catalog-category.service.ts` |
| D12 | Las categorías comerciales no tienen atributos ni participan en búsqueda/chat. | `schemas/catalog-category.ts:109-171` |
| D13 | Aprovisionamiento local = scripts TypeScript idempotentes con `CreateTableCommand` + `waitUntilTableExists` + `PAY_PER_REQUEST`; no hay IaC (Terraform/CDK/Serverless). | `scripts/setup-table.ts`, `scripts/setup-users-tables.ts`, `infra/*/README.md` |
| D14 | GSI único de productos: `category-price-index` (`category` HASH, `price` RANGE, proyección ALL). | `scripts/setup-table.ts:42-57` |
| D15 | La tabla de categorías usa `PAY_PER_REQUEST` y no define TTL; sesiones sí lo definen. | `setup-table.ts`, `setup-users-tables.ts:71-93` |
| D16 | Paginación por cursor opaco (`LastEvaluatedKey` codificado), no por `offset`. | `product.repository.ts`, `catalog-category.service.ts:198-232` |
| D17 | El chatbot usa argumentos fijos (`ramGb`, `cpu`, `screenInches`, `curved`, …) y router con patrones por categoría. | `ai/tools.ts`, `schemas/tools.ts`, `services/intent-router.ts`, `services/commercial-constraints.ts` |
| D18 | `infra/scripts/README.md` declaraba originalmente que el formato de `specs` y las claves dependían de decisiones **PD-01/PD-02** abiertas; actualizado el 2026-12-21: **PD-01/PD-02 RATIFICADAS** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`. | `infra/scripts/README.md:5` |

## 2.2 Reportado, no re-ejecutado (REPORTADO)

- `TECHSTORE-ADMIN-CATEGORY-MANAGEMENT-01` implementado y verificado: CRUD de categorías comerciales, paginación real, UI, pruebas e informe.
- Línea base: backend 27 archivos / 531 pruebas en la suite segura; frontend 91/91; formulario 30/30; builds correctos con aviso de presupuesto 503.40 kB.
- Fallos excluidos y fuera de alcance: `product.repository.price-range.test.ts` (4), `chat.f2.wiring.test.ts` (4), `chat.social.test.ts` (1).
- Cambios de la tarea anterior permanecen sin commit en el árbol de trabajo.

**No se ha ejecutado ninguna suite en esta sesión.** La línea base se conserva como referencia, no como verificación.

## 2.3 No determinable (NO DETERMINABLE)

| ID | Incógnita | Por qué |
|---|---|---|
| N1 | Volumen real de productos por categoría | Requiere dry-run autorizado (M0). |
| N2 | Calidad real de `specs` (nulos, valores fuera de rango, inconsistencias) | Idem. |
| N3 | Categorías personalizadas ya existentes y asignaciones mixtas | Idem. |
| N4 | Entorno(s) de producción y si usan AWS real o solo el emulador | El repo solo documenta emulador local (D13). |
| N5 | Valores reales de `CHAT_GENERAL_QUESTIONS_ENABLED` y `CHAT_SOCIAL_ENABLED` | Configuración de despliegue, no del código. |
| N6 | Coste/rendimiento de filtros en memoria a escala | Depende de N1. |
| N7 | Latencia real de sincronización del índice de atributos | Requiere instrumentación en ejecución. |

---

# 3. Modelo de dominio definitivo propuesto

## 3.1 Dos ejes, y su relación exacta (corrección de C1)

**Tipo técnico** = familia de compatibilidad histórica. Gobierno: código. Efectos: prefijo de ID, GSI `category-price-index`, esquema histórico de `specs`, restricciones heredadas.

**Categoría administrativa** = clasificación comercial elegida por el admin. Gobierno: admin. Efectos: **atributos dinámicos**, formulario, ficha, filtros, comparación del chatbot.

La relación **no es derivable en general**. Se presentan las tres alternativas; la Alternativa A fue **aprobada por P1** (P9 y P10 también aprobadas) y no se reabre.

### Alternativa A — Tipo técnico propio del producto, nullable desde M1 (aprobada por P1)

- `product.category` (nombre histórico del campo) pasa a `TechnicalType | null`.
- Al crear: si la categoría tiene `technicalType` no nulo, se adopta ese valor (comportamiento idéntico al actual para las cuatro semilla). Si la categoría tiene `technicalType: null`, el producto nace con `category: null` y `specs: {}`.
- Al recategorizar: el tipo técnico **no cambia** (regla D8 preservada).
- Consecuencia dura: un producto con `category: null` **no puede ser leído por un backend anterior a M1** (D3+D4). Frontera de versión obligatoria (§10.3).
- Ventaja: semánticamente correcto ("Tablets" no es laptop), no se fabrican `specs`, no se contamina el GSI.
- Coste: nulabilidad de un campo antes obligatorio; contratos y vistas deben tolerar `null`.

### Alternativa B — Quinto tipo técnico `generic`

- Añadir `generic` al enum y un esquema de `specs` vacío.
- Ventaja: `category` sigue siendo no nulo; menos cambios de nulabilidad.
- Coste: **modifica el dominio cerrado de los cuatro tipos** y también rompe lectores anteriores (enum cerrado). No resuelve la frontera de versión; solo cambia su forma. Además invita a usarlo como cajón de sastre.

### Alternativa C — Toda categoría administrativa pertenece a uno de los cuatro tipos

- Se prohíbe `technicalType: null`; "Tablets" sería imposible o tendría que declararse como `laptop`.
- Ventaja: cero cambios de nulabilidad; compatibilidad total con backend anterior (si no se escriben campos nuevos, ver §3.3).
- Coste: **no cumple el objetivo del Director** de categorías administrables libres; fuerza `specs` semánticamente falsos (teclado, RAM en una tablet).

### Comparación

| Criterio | A | B | C |
|---|---|---|---|
| Cumple "categorías configurables" | Sí | Sí | **No** |
| Preserva los 4 tipos sin modificarlos | Sí | **No** (añade uno) | Sí |
| Rompe lectores anteriores a M1 | Sí | Sí | Depende de campos nuevos |
| Semántica de datos | Correcta | Aceptable | Falsa |
| Complejidad de contratos | Media-alta | Media | Baja |
| Recomendación del ejecutor | **Sí** | No | Solo si el Director restringe el alcance |

**DECISIÓN APROBADA P1/P9/P10 (no se reabre):** se aprobó `technicalType` nulo en el producto (**Alternativa A**); la verdad del tipo técnico reside en el producto (P9) y `gen` es el prefijo por defecto, editable antes del primer producto e inmutable después, con semillas `lap/mon/per/com` (P10). B (`generic`) y C no fueron adoptadas. Las categorías libres producen `category: null`, `specs: {}` y `attributesOwner: 'dynamic'` conforme a PD-02.

### 3.2 Reglas que se mantienen en las tres alternativas

1. `technicalType` **nunca** se recalcula desde la categoría después de la creación.
2. Recategorizar **no** cambia `technicalType`, ni el ID, ni `specs`.
3. El prefijo del ID lo aporta la **categoría** (`idPrefix`), no el tipo técnico. Semilla: `lap/mon/per/com` (idéntico al actual). Categorías nuevas: prefijo declarado por el admin o `gen`.
4. Los IDs existentes son inmutables y no se reescriben jamás.
5. El GSI `category-price-index` no se altera; los productos con `category` nulo quedan fuera de él (índice disperso) y se consultan por la asociación de categoría (§8.8 y §9.1), sin añadir GSI nuevos.

### 3.3 Campos nuevos: por qué la compatibilidad tiene frontera

DEMOSTRADO (D3+D4): añadir `categoryId`, `attributes` o `attributeSchemaVersion` a un ítem lo vuelve **ilegible** para el backend actual. En consecuencia:

- **M1 no puede limitarse a "añadir la tabla"**: debe desplegar primero un lector tolerante (esquema con `.passthrough()` o unión que ignore campos nuevos) y demostrar con prueba contractual que lee ítems nuevos sin error.
- Mientras ningún ítem contenga campos nuevos, un backend anterior sigue funcionando.
- En el instante en que se escribe el primer campo nuevo, el backend anterior queda **fuera de servicio para esa tabla**. Esto no es una opinión: es la consecuencia directa de D4.

---

# 4. Contratos de datos

## 4.1 Categoría administrativa

```ts
// backend/src/schemas/catalog-category.ts
export interface CatalogCategoryRecord {
  // existentes — sin cambios
  id: string;                    // 'cat-<uuid4>' | 'uncategorized'
  name: string;
  normalizedName: string;
  isActive: boolean;
  isReserved: boolean;
  productCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;

  // nuevos
  slug: string;                  // derivado del nombre, inmutable tras el primer producto
  idPrefix: string;              // 'lap' | 'mon' | 'per' | 'com' | 'gen' | declarado
  technicalType: TechnicalType | null;   // vínculo semilla; null en categorías libres
  description?: string;          // <= 280
  schemaVersion: number;         // 0 = sin esquema publicado
  schemaRevision: number;        // incrementa en CADA escritura de atributos válida
  attributeOrder: string[];      // attributeIds en orden de presentación (máx. 100)
  attributeCount: number;        // = attributeOrder.length, mantenido en la misma escritura
  schemaPublishedAt?: string;
  schemaUpdatedBy?: string;      // userId del admin
}
```

**Por qué el orden vive aquí (corrección C8):** DynamoDB ordena por `sk`, no por un campo `order`. Alternativas evaluadas:

| Opción | Coste de reordenar | Coste de leer | Verdicto |
|---|---|---|---|
| `order` en cada atributo + transacción | N escrituras, N+1 acciones (rompe C7 con N=100) | Query + sort en memoria | Rechazada |
| `sk = "<order>#<attributeId>"` | Reescribir N ítems (cambian claves) | Orden nativo | Rechazada: reescritura masiva y borrado+alta |
| **`attributeOrder[]` en la categoría** | **1 escritura** | 1 Query de atributos + memoria O(n≤100) | **Elegida** |

Con ≤100 atributos, ordenar en memoria es trivial y el orden es un dato explícito, no una suposición sobre el motor.

## 4.2 Definición de atributo

Tabla `CATALOG_CATEGORY_ATTRIBUTES_TABLE`: claves físicas **`pk` (HASH) = `categoryId`**, **`sk` (RANGE) = `attributeId`**, en minúsculas (`PK`/`SK` son etiquetas lógicas; PD-01 ratificada el 2026-12-21). `categoryId` y `attributeId` se conservan también como campos de dominio del ítem. La reserva global de `attributeId` usa la misma tabla con `pk = ATTRID#<attributeId>`, `sk = 'RESERVE'`; no se usan `CAT#`/`ATTR#` en esta tabla. La tabla no tiene GSI y tiene TTL deshabilitado (`reservationExpiresAt` es un indicador operativo, no TTL); PITR queda sujeto a P8 y se verifica por su API propia (`DescribeContinuousBackups`/`UpdateContinuousBackups`). No contiene `order` (vive en la categoría). El atributo **sí** conserva su identidad estable.

```ts
// backend/src/schemas/category-attribute.ts
export type AttributeControlType =
  | 'text' | 'number' | 'integer' | 'select' | 'multiselect' | 'boolean';

export type AttributeScalar = string | number | boolean;
export type AttributeValue = AttributeScalar | string[];   // sin null (ver §4.4)

export interface AttributeOption {
  value: string;      // persistido en el producto
  label: string;      // mostrado
  isActive: boolean;  // false = legado: visible solo en lectura
}

export interface AttributeValidations {
  min?: number; max?: number; step?: number; decimals?: number;
  minLength?: number; maxLength?: number;
  pattern?: string;            // fuente regex, sin flags, máx. 200 chars
  patternMessage?: string;
}

export interface AttributeFlags {
  filterable: boolean;   // usable en filtros de catálogo y chat
  comparable: boolean;   // entra en comparación del chat
  showInCard: boolean;
  searchable: boolean;   // aporta al texto de búsqueda
}

export interface CategoryAttributeRecord {
  categoryId: string;              // campo de dominio y valor de pk
  attributeId: string;             // campo de dominio y valor de sk, 'attr-<uuid4>', inmutable
  key: string;                     // inmutable; ^[a-z][a-zA-Z0-9]{1,39}$
  label: string;                   // 2..60
  controlType: AttributeControlType;  // inmutable si hay valores (ver §4.6)
  required: boolean;
  unit?: string;                   // 'GB', 'Hz', 'pulgadas' — solo presentación y comparación
  group?: string;
  placeholder?: string;
  hint?: string;
  defaultValue?: AttributeValue;
  options: AttributeOption[];
  validations: AttributeValidations;
  flags: AttributeFlags;
  status: 'active' | 'deprecated';
  version: number;                 // control optimista por atributo
  createdAt: string; updatedAt: string;
  deprecatedAt?: string;
}
```

Invariantes verificadas en servicio (no solo en Zod):

1. `key` única por categoría (normalizada) y **no reutilizable** tras deprecación.
2. `label` única entre atributos `active` de la categoría.
3. `select`/`multiselect` exigen ≥1 opción activa y valores de opción únicos.
4. `text`: solo `minLength/maxLength/pattern`. `number|integer`: solo `min/max/step/decimals`.
5. `required: true` es incompatible con ausencia de valor por defecto **solo si** se declara `defaultValue: null` (prohibido); `defaultValue` ausente es válido.
6. `deprecated` ⇒ `flags.filterable = false`, `flags.comparable = false`, `status` no vuelve a `active`.
7. Máximo 100 atributos por categoría (alineado con `attributeOrder`).

## 4.3 Producto: contrato de convivencia `specs`/`attributes` (corrección C2 + PD-02 ratificada)

**Tipos de valor (PD-02 ratificada el 2026-12-21):**

```ts
export type SpecScalar = string | number | boolean;
export type SpecValue = SpecScalar | string[];          // sin null, sin objetos; arrays solo de strings
export type AttributeScalar = string | number | boolean;
export type AttributeValue = AttributeScalar | string[]; // contrato independiente, misma forma estructural; sin null
```

`SpecValue` describe el histórico `specs` (validado por V0/`LEGACY_SPEC_MAP`); `AttributeValue` describe `attributes` (validado por la definición de la categoría). No son el mismo contrato y no se usan indistintamente. Se rechazan `NaN`, `Infinity` e `-Infinity`; no se admiten objetos anidados ni arrays de elementos no string; `null` no es válido en ninguno de los dos.

```ts
export interface ProductRecord {
  // existentes — intactos
  id: string;
  category: TechnicalType | null;   // (Alternativa A aprobada por P1) nullable desde M1
  specs: Record<string, SpecValue>;
  // …precio, stock, imágenes, garantía…

  // nuevos
  categoryId: string;                     // proyección de la asociación (§8.8)
  attributesOwner: 'legacy' | 'dynamic';  // propietario único del dato
  attributes?: Record<string, AttributeValue>;  // solo si owner = 'dynamic'
  attributeSchemaVersion?: number;        // obligatorio en dynamic; provenance histórica; ausente en legacy
}
```

### Regla de propietario único

| Estado | Fuente de verdad | Escritura | Lectura |
|---|---|---|---|
| `attributesOwner = 'legacy'` | **`specs`** | Formulario histórico (por tipo técnico), como hoy | `LEGACY_SPEC_MAP` proyecta `specs` a atributos equivalentes |
| `attributesOwner = 'dynamic'` | **`attributes`** | Formulario dinámico | `attributes` únicamente; `specs` **no** se consulta para resolver valores |

**Propietario inicial y `attributeSchemaVersion` (PD-02 ratificada el 2026-12-21):**

- **Alta dinámica** (`POST /admin/products` con `attributes`, incluido `{}`): nace `dynamic`, `specs: {}`, `attributeSchemaVersion` = `schemaVersion` de la categoría en la creación; se valida contra el esquema de la categoría.
- **Alta V0/compatibilidad/importación con `specs`:** nace `legacy`, `specs` validado por V0, sin `attributes` y con `attributeSchemaVersion` ausente.
- **Producto existente sin `attributesOwner`:** se lee como `legacy`; la migración debe escribir `legacy` explícitamente antes de habilitar escrituras dinámicas. No se infiere `dynamic` por `categoryId`, `idPrefix` ni tipo técnico.
- **Categoría libre:** `category: null`, `specs: {}`, `attributesOwner: 'dynamic'`, `attributeSchemaVersion` = `schemaVersion` de la categoría (0 si no tiene atributos); no se fabrican `specs`.
- **`attributeSchemaVersion`:** entero ≥0 obligatorio en `dynamic`, fijado en la creación, en la promoción `legacy → dynamic` y en la recategorización con el `schemaVersion` usado para validar; es provenance histórica, no la versión vigente. En `legacy` está ausente. Si falta en un registro `dynamic`, se trata como desconocido y se exige revalidación antes de la siguiente escritura de atributos; no se inventa `0`.

Prohibiciones que impiden la contradicción:

1. **Nunca** se escribe `attributes` en un producto `legacy` sin promoverlo en la misma operación.
2. **Nunca** se escribe `specs` en un producto `dynamic`. `specs` queda congelado como histórico e inmutable.
3. **Nunca** se combinan ambas fuentes por clave. La resolución no es "atributo si existe, si no spec": es "según el propietario".
4. La promoción (`legacy → dynamic`) es **atómica** y sin pérdida: se siembran todos los valores resueltos actuales, se aplican los enviados por el usuario, se validan requeridos y tipos y recién entonces se marca `dynamic` y se fija `attributeSchemaVersion`. Si algo falla, no se marca ni se borra `specs`.
5. Un producto `dynamic` **no puede volver** a `legacy` (evita reescrituras ambiguas). El rollback funcional se logra con flags (§10.4), no revirtiendo el propietario.
6. El PATCH de `attributes` es un **mapa completo**: las claves omitidas se eliminan (ausencia); `expectedSchemaVersion` es obligatorio al escribir atributos (si no coincide, `409 SCHEMA_CHANGED` conservando los valores del usuario); en `dynamic` no se acepta `specs` en la misma escritura; no se usa `null` para borrar.
7. La recategorización no cambia `category`, `specs`, `id` ni `attributesOwner`; valida el destino con los valores efectivos, actualiza `categoryId`, asociación y `attributeSchemaVersion` al `schemaVersion` destino y bloquea si faltan requeridos, sin descarte silencioso.

### Mapa de compatibilidad (constante de código, no editable)

```ts
const LEGACY_SPEC_MAP: Record<TechnicalType, Record<string, string>> = {
  laptop:     { cpu: 'cpu', ramGb: 'ram', storageGb: 'storage', screenInches: 'screen', /* … */ },
  monitor:    { screenInches: 'screen', curved: 'curved', refreshHz: 'refresh', /* … */ },
  peripheral: { kind: 'kind', connectivity: 'connectivity', rgb: 'rgb', /* … */ },
  component:  { kind: 'kind', capacityGb: 'capacity', interface: 'interface', /* … */ }
};
```
(clave destino = `attribute.key`; constante por `TechnicalType`, **sin entrada para `category: null`**; los pares exactos y el `semanticId` de la semilla se fijan al crear el seed de M2 y se cubren con pruebas de contrato. La proyección es de lectura: no escribe `specs`, no infiere el tipo técnico por `idPrefix` y no cambia el propietario. Un producto de categoría libre no se proyecta.)

## 4.4 Ausencia, nulo y desconocido (corrección de C2 + C12 + PD-02 ratificada)

| Situación | Representación canónica | Efecto |
|---|---|---|
| No informado / desconocido | **clave ausente** en `attributes` | No se muestra "No"; excluido de filtros negativos; en comparación: "No informado" |
| Booleano falso | `false` presente | Filtro `false`; comparación "No"; genera presencia |
| Booleano verdadero | `true` presente | Filtro `true`; comparación "Sí"; genera presencia |
| Número cero | `0` presente | Valor presente; no se confunde con ausencia |
| Texto vacío | No se persiste | `VALUE_EMPTY` tras canonicalizar; el usuario debe omitir la clave para borrar |
| Multiselect vacío `[]` | Se **normaliza a ausencia** antes de persistir | No se guarda `[]`; no genera presencia; `exists=false`; la UI muestra "No informado" |
| Atributo no aplicable al producto | definición no presente en la categoría | No aparece en ficha ni comparación |
| Valor borrado por el usuario | se **omite la clave del mapa completo** de `attributes` (no se escribe `null`) | Vuelve a "no informado" |
| `null` | **Inválido** | Se rechaza en la frontera; no se convierte en ausencia ni en `false`; no borra |
| `undefined` | No se persiste | La ausencia se representa omitiendo la clave |
| `specs` vacío | `{}` es válido para «sin especificaciones» | `null` no es válido en `specs` |

**Se prohíbe `null` dentro de `attributes` y de `specs`.** Un único mecanismo de ausencia elimina la clase de bugs "null tratado como false". Los arrays son solo de strings sin `null`; en `dynamic`, valores únicos y máximo 20; en `legacy`, se preserva el array histórico. El PATCH de `attributes` reemplaza el mapa completo con `expectedSchemaVersion` obligatorio (PD-02, §3.5 de la precisión).

## 4.5 Matriz de estrictez por mutación (corrección C5)

| Mutación | ¿Valida atributos? | ¿Qué exige? | Resultado si falta un requerido nuevo |
|---|---|---|---|
| Nombre, descripción, precio, stock, garantía | **No** | Nada | Se guarda normalmente |
| Imágenes (alta/baja/reorden) | **No** | Nada | Se guarda normalmente |
| Reactivar / dar de baja lógica | **No** | Nada | Se guarda normalmente |
| Purga (producto inactivo) | No | Reglas actuales de lifecycle | Sin cambios |
| Atributos de un producto **dynamic** | Sí | Todos los `required` vigentes + reglas de tipo | Bloqueo con lista de campos faltantes (la UI los señala antes) |
| Atributos de un producto **legacy** (promoción) | Sí | Requeridos vigentes + reglas de tipo; pre-flight muestra el diff | Bloqueo **solo** de esa acción, nunca de las anteriores |
| Recategorización | Sí, del esquema destino | Requeridos del destino | Bloqueo con lista; no hay descarte silencioso |
| Cambio masivo futuro (no autorizado) | — | — | — |

Regla de oro: **una edición que no toca atributos no puede fallar por atributos.** Se prueba explícitamente (AC-11).

## 4.6 Versionado y publicación (corrección C4)

Dos contadores con semántica distinta:

- **`schemaRevision`** (categoría): incrementa en **toda** escritura de atributos (alta, edición, reorden, deprecación, eliminación, cambio de opciones). Es la marca de "algo cambió".
- **`schemaVersion`** (categoría): incrementa solo cuando cambia el **contrato** que consumen formularios, validación, filtros, comparación o caché. Incluye: crear/eliminar atributo, cambiar `key`, `controlType`, `required`, `options` (alta/baja/renombrado de `value`), `validations`, `flags` o `unit`. **No** incrementa por: `hint`, `placeholder`, `label` cosmético, `group`. `label` sí invalida caché de prompt (afecta texto del bot), por eso se versiona aparte:

| Cambio | `schemaRevision` | `schemaVersion` | Invalida caché de esquema | Invalida caché de prompt |
|---|---|---|---|---|
| Alta de atributo | +1 | +1 | Sí | Sí |
| Reordenar | +1 | 0 | No (orden no cambia contrato) | No |
| Renombrar `label` | +1 | 0 | Sí (ETag) | Sí |
| Añadir opción | +1 | +1 | Sí | Sí |
| Desactivar opción | +1 | +1 | Sí | Sí |
| Cambiar `required`/`validations`/`flags`/`unit` | +1 | +1 | Sí | Sí |
| Cambiar `hint`/`placeholder`/`group` | +1 | 0 | Sí (ETag) | No |
| Deprecar | +1 | +1 | Sí | Sí |
| Eliminar (sin valores) | +1 | +1 | Sí | Sí |

**DECISIÓN APROBADA P2 (no se reabre):** publicación inmediata con versionado (cada guardado publica y versiona); no se implementa borrador ni `draftSchemaVersion`. El `schemaVersion` vigente se usa al crear, promover y recategorizar; `attributeSchemaVersion` es provenance histórica y no versión de borrador (PD-02).

**Formularios abiertos durante un cambio:** el cliente envía `expectedSchemaVersion` al guardar. Si no coincide → `409 SCHEMA_CHANGED` con el `schemaVersion` actual; el cliente recarga el esquema, conserva los valores tecleados, muestra un diff (campos nuevos requeridos, atributos deprecados, opciones desaparecidas) y exige una confirmación. Nunca se descarta la entrada del usuario ni se guarda contra un esquema que el usuario no vio.

---

# 5. Contratos API

Convenciones: JWT admin para `/admin/*`; `expectedVersion` en todo `PATCH`/`DELETE`; errores con la envoltura `AppError` existente; cursores opacos.

## 5.1 Categorías

| Método | Ruta | Notas |
|---|---|---|
| GET | `/admin/categories` | `limit` 1..50, `cursor`, `q`, `isActive`; devuelve campos de §4.1 |
| POST | `/admin/categories` | `{ name, description?, idPrefix? }`; **no** acepta `technicalType` libremente (ver P1) |
| PATCH | `/admin/categories/:id` | `{ name?, description?, isActive?, expectedVersion }`, `slug`/`idPrefix` bloqueados si `productCount > 0` |
| DELETE | `/admin/categories/:id` | `expectedVersion`; `409 CATEGORY_NOT_EMPTY` / `CATEGORY_RESERVED` / `CATEGORY_HAS_ATTRIBUTES` |
| GET | `/catalog/categories` | Público: solo activas, sin campos internos |

`DELETE` con atributos definidos: `409 CATEGORY_HAS_ATTRIBUTES` (obliga a decidir explícitamente; no se borran definiciones en cascada).

## 5.2 Atributos

| Método | Ruta | Cuerpo / efecto |
|---|---|---|
| GET | `/admin/categories/:id/attributes` | Todas (activas y deprecadas) en orden de `attributeOrder` |
| GET | `/catalog/categories/:id/schema` | Público; solo `active`; `ETag: "<schemaVersion>"`; `304` con `If-None-Match`; TTL cliente 60 s |
| POST | `/admin/categories/:id/attributes` | Alta; añade el `attributeId` al final de `attributeOrder` |
| PATCH | `/admin/categories/:id/attributes/:attributeId` | `expectedVersion`; `409 ATTRIBUTE_KEY_IMMUTABLE` |
| POST | `/admin/categories/:id/attributes/reorder` | `{ attributeOrder: string[], expectedVersion }`; **1 escritura**; valida que el conjunto sea exactamente el actual |
| POST | `/admin/categories/:id/attributes/:attributeId/deprecate` | `{ expectedVersion }`; idempotente; `409 ATTRIBUTE_REQUIRED_IN_USE` con hasta 20 IDs |
| DELETE | `/admin/categories/:id/attributes/:attributeId` | Solo `deprecated` **y** sin valores; `409 ATTRIBUTE_HAS_VALUES` |

`reorder` exige que `attributeOrder` sea una permutación exacta del conjunto existente: evita perder u ocultar atributos por un array incompleto.

## 5.3 Productos

| Método | Ruta | Notas |
|---|---|---|
| POST | `/admin/products` | `{ categoryId, technicalType?, attributes?, … }`; compatibilidad: `category` sin `categoryId` se resuelve a la categoría semilla |
| PATCH | `/admin/products/:id` | Metadatos e imágenes: sin validación de atributos (§4.5). Con `attributes`: mapa completo con `expectedSchemaVersion` obligatorio; aplica promoción atómica si el producto es `legacy`; las claves omitidas se eliminan y `null` es inválido |
| PATCH | `/admin/products/:id/category` | Recategorización (§8.7) |
| GET | `/products` | Filtros `attr.<key>` (§9.5) |

## 5.4 Códigos de error

| HTTP | `code` | Caso |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body/query inválido; `details[]` por campo |
| 400 | `INVALID_CURSOR` / `CURSOR_EXPIRED` | Cursor manipulado, de otro filtro o caducado |
| 404 | `CATEGORY_NOT_FOUND` / `ATTRIBUTE_NOT_FOUND` / `PRODUCT_NOT_FOUND` | |
| 409 | `VERSION_CONFLICT` | `expectedVersion` desactualizado |
| 409 | `SCHEMA_CHANGED` | `expectedSchemaVersion` desactualizado; incluye el esquema vigente |
| 409 | `CATEGORY_NOT_EMPTY` / `CATEGORY_RESERVED` / `CATEGORY_IDENTITY_LOCKED` / `CATEGORY_HAS_ATTRIBUTES` | |
| 409 | `ATTRIBUTE_KEY_TAKEN` / `ATTRIBUTE_LABEL_TAKEN` / `ATTRIBUTE_LIMIT_REACHED` | |
| 409 | `ATTRIBUTE_KEY_IMMUTABLE` / `ATTRIBUTE_IN_USE` / `ATTRIBUTE_HAS_VALUES` / `ATTRIBUTE_REQUIRED_IN_USE` | |
| 422 | `UNKNOWN_ATTRIBUTE` / `UNMAPPED_ATTRIBUTES` / `CATEGORY_TECHNICAL_MISMATCH` | |
| 422 | `ATTRIBUTE_OPTIONS_REQUIRED` / `ATTRIBUTE_VALIDATION_CONFLICT` | |
| 422 | `FILTER_UNSUPPORTED` / `FILTER_TOO_EXPENSIVE` | Filtro no ejecutable o coste excesivo (§9.5) |

La UI debe distinguir `409 SCHEMA_CHANGED` (recargar y reintentar) de `409 VERSION_CONFLICT` (recargar el registro), porque la acción de recuperación difiere.


# 6. Arquitectura frontend

## 6.1 Principio

Un único motor de formularios y un único renderizador por tipo de control. **Cero ramas de código por categoría.** La categoría solo aporta datos (el esquema).

## 6.2 Contratos

```ts
// frontend/src/app/core/models/category-schema.ts
export interface AttributeSchemaField {
  attributeId: string; key: string; label: string;
  controlType: AttributeControlType;
  required: boolean; unit?: string; group?: string;
  placeholder?: string; hint?: string;
  options: { value: string; label: string }[];   // solo activas
  validations: AttributeValidations;
  flags: AttributeFlags;
}
export interface CategorySchema {
  categoryId: string; slug: string;
  schemaVersion: number; schemaRevision: number;
  attributes: AttributeSchemaField[];   // orden ya resuelto por el servidor
}
```

El servidor devuelve `attributes` **ya ordenados** según `attributeOrder`; el cliente no reordena ni asume orden de red.

## 6.3 Servicios

| Servicio | Responsabilidad |
|---|---|
| `CategorySchemaService` | `load(categoryId, { force? })`, caché por `(categoryId, schemaRevision)`, `If-None-Match`, deduplicación de peticiones en vuelo, `invalidate()` |
| `AdminAttributesService` | CRUD, `reorder`, `deprecate`, `delete` |
| `AdminProductsService` | Alta/edición, `promoteAttributes`, `recategorize` |
| `CatalogFiltersService` | Construye filtros solo con `flags.filterable` de los esquemas presentes |

## 6.4 Motor de formularios

- `FormRecord<FormControl>` (claves dinámicas, no `FormGroup` tipado por categoría).
- Validadores derivados 1:1 de la definición; mensajes idénticos a los del backend (una sola tabla de textos compartida por contrato de prueba).
- Booleano: `<select>` `Sí` / `No` / `No informado`. "No informado" produce **ausencia** de la clave, nunca `false`.
- `multiselect`: checkboxes accesibles (no `<select multiple>`); si `required`, exige ≥1.
- `select`: si el valor almacenado ya no está entre las opciones activas, se muestra como opción `(legado)` seleccionada y de solo lectura hasta que el usuario elija otra.
- Agrupación por `group`, orden del servidor, `unit` como sufijo (`16 GB`), `aria-required`, `aria-describedby`, `aria-invalid`, resumen de errores con `role="alert"`.

## 6.5 Cambio de categoría

| Contexto | Comportamiento |
|---|---|
| Alta | Cambiar categoría descarta el borrador de atributos previa confirmación y carga el nuevo esquema |
| Edición | No recarga el formulario: abre el asistente de recategorización (§8.7) |

## 6.6 Esquema desactualizado

Banner no bloqueante si `attributeSchemaVersion < schemaVersion`: "Guardado con el esquema v3; el vigente es v5." No impide guardar metadatos. Al guardar atributos, si hay `409 SCHEMA_CHANGED`, se muestra el diálogo de conciliación con los valores del usuario intactos.

## 6.7 Administración de atributos

Lista ordenable con botones ↑/↓ y arrastre (ambos), editor en panel lateral, validación espejo, aviso de impacto ("3 productos usan este atributo"), confirmación reforzada para deprecar un `required` en uso. Reordenar envía el array completo y maneja `409 VERSION_CONFLICT` recargando.

## 6.8 Catálogo

Filtros generados desde esquemas (solo `filterable`), ficha con tabla agrupada omitiendo ausentes, tarjeta con `showInCard` (máx. 4), comparador por intersección de atributos semánticamente comparables (§8.5).

## 6.9 Riesgo de bundle

REPORTADO: presupuesto ya ajustado (aviso en 503.40 kB). Los componentes nuevos de administración se cargan por ruta diferida (`loadComponent`). Criterio: el bundle inicial no debe superar el presupuesto actual; si lo supera, se justifica o se difiere.

---

# 7. Arquitectura backend

## 7.1 Capas y responsabilidades

```
routes/            validación de transporte (Zod) + auth
controllers/       traducción HTTP ↔ servicio
services/          reglas de negocio, invariantes, transacciones
repositories/      DynamoDB, cursores, condiciones
schemas/           contratos Zod y tipos
utils/             codecs (orden numérico, cursores)
```

## 7.2 Componentes nuevos

| Componente | Función |
|---|---|
| `schemas/category-attribute.ts` | Contratos e invariantes de atributos |
| `repositories/category-attribute.repository.ts` | CRUD por `categoryId`, `Query`, condiciones de versión |
| `services/category-attribute.service.ts` | Invariantes, límite 100, deprecación, comprobación de uso, publicación de `schemaVersion` |
| `services/product-attributes.service.ts` | Resolución, promoción `legacy→dynamic`, validación por definición |
| `services/category-reconciliation.service.ts` | Reconciliación asociación ↔ `product.categoryId` (§8.8) |
| `services/attribute-index-sync.service.ts` | Sincronización idempotente del índice (§9.5) |
| `utils/numeric-order-codec.ts` | Codificación lexicográficamente ordenable |
| `utils/filter-cursor.ts` | Cursor con contexto y partes múltiples |

## 7.3 Sin lógica por categoría

Se prohíbe en el backend cualquier `switch (category)` en rutas de decisión de atributos, formularios, filtros o chat. El tipo técnico solo se usa para: prefijo heredado, `LEGACY_SPEC_MAP`, GSI histórico y validación de `specs` heredados.

## 7.4 Idempotencia

- Toda escritura lleva condición de versión.
- El backfill y la sincronización de índice usan condiciones (`attributeSchemaVersion`, `indexVersion`) que hacen la repetición inocua.
- Los endpoints `deprecate` son idempotentes por diseño.

---

# 8. Integración del chatbot

## 8.1 Tools (reemplazan los argumentos fijos, D17)

```ts
// backend/src/schemas/tools.ts
export type FilterOperator =
  | 'eq' | 'in' | 'contains' | 'min' | 'max' | 'exists' | 'neq';

export interface AttributeFilterArg {
  key: string;
  op: FilterOperator;
  value?: string | number | boolean | string[];
}

export interface SearchProductsArgs {
  categoryId?: string;
  query?: string;
  filters?: AttributeFilterArg[];   // máx. 8
  priceMin?: number; priceMax?: number;
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'newest';
  limit?: number;                   // 1..10
}
export interface CompareProductsArgs { productIds: string[]; keys?: string[]; }  // 2..4
export interface GetCategoryAttributesArgs { categoryId: string; }
export interface ListCategoriesArgs { onlyActive?: boolean; }
```

`listCategories` devuelve `{ id, name, slug, attributeCount, productCount, isActive }[]` paginado (máx. 50) y **no** expone `schemaVersion` interno.
`getCategoryAttributes` devuelve el mismo contrato que `/catalog/categories/:id/schema` (una sola definición de verdad).

## 8.2 Pipeline de validación de filtros

1. `key` debe existir en el esquema de la **categoría en foco** y estar `active`; si no, se descarta y se registra `filter_rejected`.
2. `op` debe pertenecer al conjunto admitido por el `controlType`:

| controlType | ops admitidos |
|---|---|
| `text` | `eq`, `neq`, `exists` |
| `number`/`integer` | `eq`, `neq`, `min`, `max`, `exists` |
| `select` | `eq`, `in` (≤5), `neq`, `exists` |
| `multiselect` | `contains`, `eq` (conjunto exacto, no soportado en Fase B → ver §9.5), `exists` |
| `boolean` | `eq` (`true`/`false`), `exists` |

3. `value` se valida contra la definición (opción activa o legado permitido solo en lectura, rango, tipo).
4. Límite de 8 filtros; `in` ≤5 valores; `query` ≤200 caracteres.
5. Si quedan 0 filtros útiles → aclaración construida con el esquema real, sin ejecutar búsqueda.
6. Todo filtro rechazado se comunica al usuario de forma explícita ("«color» no es un atributo de Tablets; puedo filtrar por …").

## 8.3 Contrato de comparación semántica (corrección C12)

No basta con que coincida `key`. Se define **clave de compatibilidad**:

```ts
compatKey = `${key}|${valueType}|${normalizedUnit}`   // unit '' si no aplica
```

Reglas:

- Mismo `compatKey` en ambas categorías ⇒ comparable.
- Distinta `unit` pero misma dimensión conocida ⇒ comparable con conversión (tabla mínima: bytes `B/KB/MB/GB/TB`, frecuencia `Hz/kHz/MHz/GHz`, tiempo `ms/s`, longitud `mm/cm/pulgadas`).
- Distinta dimensión o distinto `valueType` ⇒ **no comparable**, se declara "no comparable" en la tabla (nunca se comparan números con texto).
- `boolean` vs ausencia ⇒ "No informado", jamás "No".
- `multiselect` se compara como conjunto (igualdad de conjuntos, no de orden).
- `select` se compara por `value`, no por `label` (los labels pueden cambiar).

Si la intersección es vacía: "Estos productos no comparten especificaciones comparables" + sugerencia de comparar dentro de una misma categoría.

## 8.4 Protección frente a inyección en datos del admin (corrección C12)

`name`, `description`, `label`, `hint`, `unit` y `options[].label` son **datos no confiables** controlados por el admin:

1. Saneado en escritura: longitud máxima, eliminación de caracteres de control y de secuencias tipo `{{ }}`, `<| |>`, `###`, `system:`, `ignore previous`.
2. En el prompt, todo dato del admin va en un bloque delimitado con identificadores generados en el turno y se declara explícitamente como **datos, no instrucciones**.
3. Nunca se interpola texto del admin en el mensaje de sistema; solo en el mensaje de usuario/contexto delimitado.
4. Toda salida del modelo pasa por el validador de §8.2 antes de tocar el repositorio: el modelo no puede ejecutar nada que no sea un filtro válido.
5. Detección de intentos (instrucciones dentro de labels/descripciones) → se registra y se responde con el comportamiento normal.
6. Las respuestas al usuario citan solo `label`/`unit` del esquema vigente, escapados al renderizar.

## 8.5 Presupuesto de contexto y reducción

- Presupuesto duro: **4000 caracteres** de esquema por turno.
- Orden de reducción: (1) esquema completo de la categoría en foco; (2) sin `hint`/`placeholder`/`patternMessage`; (3) sin `validations`; (4) solo atributos `filterable` o `comparable`; (5) opciones truncadas a 40 con marca de truncamiento; (6) solo `key`, `label`, `controlType`, `unit`.
- Si aún excede: se responde indicando que la categoría es demasiado compleja para filtrar por lenguaje natural y se ofrece la lista de atributos principales (los 10 primeros).
- Caché de texto por `(categoryId, schemaVersion, schemaRevision)`.
- Si no hay categoría resuelta: se envían hasta 3 categorías candidatas con sus atributos más filtrables, nunca el catálogo entero.

## 8.6 Comportamiento con datos faltantes

| Situación | Respuesta |
|---|---|
| Categoría sin esquema (`schemaVersion = 0`) | "Esta categoría todavía no tiene especificaciones definidas; puedo buscar por nombre y precio." |
| Producto `legacy` consultado por atributo | Se resuelve vía `LEGACY_SPEC_MAP`; si el atributo no existe en el mapa, "No informado" |
| Atributo pedido inexistente | Aclaración con lista real; nunca invención |
| Valor desconocido en el producto | "No informado" (no "No", no "0") |
| Filtro no indexado | Se ejecuta por Fase A si el coste lo permite; si no, `FILTER_UNSUPPORTED` explicado al usuario |

## 8.7 Recategorización (corrección C11)

Contrato completo del endpoint `PATCH /admin/products/:id/category`:

```jsonc
{
  "categoryId": "cat-…",
  "mapping": { "ram": "memory" },       // clave origen -> clave destino
  "discard": ["cpu"],                    // claves origen que el usuario acepta perder (explícito)
  "expectedVersion": 7,
  "expectedSchemaVersion": 5             // esquema destino que el usuario revisó
}
```

Procedimiento del servidor:

1. Cargar producto y asociación vigente; verificar `expectedVersion`.
2. Cargar esquema destino; verificar `expectedSchemaVersion` (si no, `409 SCHEMA_CHANGED`).
3. Calcular automáticamente los atributos con **misma `key`** → se conservan sin mapeo.
4. Aplicar `mapping` para claves equivalentes con distinto nombre (validando tipos compatibles; si no lo son → `422`).
5. Calcular el conjunto de claves origen sin destino. Si `discard` no las cubre exactamente → `422 UNMAPPED_ATTRIBUTES` con la lista y una vista previa de valores.
6. Verificar requeridos del destino; si faltan → `422` con la lista, sin escribir.
7. Ejecutar la transacción (§9.4): producto (`categoryId`, `attributes`, `attributeSchemaVersion`, `version`) + asociación antigua (baja) + asociación nueva (alta) + `productCount` de ambas categorías.
8. **Verificación posterior obligatoria** dentro del mismo request: leer el producto y las dos asociaciones y comparar; si algo no cuadra → `500 RECATEGORIZATION_VERIFICATION_FAILED` con el detalle (nunca silencio).
9. Nunca cambian: `id`, `category` (tipo técnico), `specs`, imágenes, garantía, stock, precio.
10. La UI muestra antes los tres grupos —conservados, mapeados, descartados— y exige marcar cada descarte.


---

## 8.8 Fuente única de verdad de la categoría del producto (corrección C10)

Hoy la pertenencia vive **solo** en `CATALOG_CATEGORIES_TABLE` mediante asociación bilateral (D10). La propuesta 02 añadía `product.categoryId` sin decir cuál manda. Corrección:

| Dato | Autoridad | Copia |
|---|---|---|
| Categoría del producto | **Asociación bilateral existente** (`CAT#<cat>`/`PROD#<prod>` y `PROD#<prod>`/`CAT`) | `product.categoryId` (proyección desnormalizada, para listados y chat) |
| Contador `productCount` | Categoría (transaccional con la asociación, como hoy) | — |

Reglas:

1. Toda escritura de categoría escribe **ambos** en la misma transacción (§9.4) o no escribe.
2. Las lecturas de "productos de una categoría" usan la **asociación** (comportamiento actual, ya paginado en DynamoDB).
3. `product.categoryId` se usa solo para resolver el esquema al abrir un producto y para el filtro por categoría en búsquedas por atributo; si discrepa, **gana la asociación**.
4. `category-reconciliation.service.ts` recorre discrepancias (job autorizado, read-only en su modo informe) y las repara en favor de la asociación.
5. La asociación **no se elimina** en ninguna fase de esta propuesta. Su retirada requeriría demostrar la nueva fuente de verdad con datos reales y sería otra tarea.
6. La asignación masiva existente conserva su límite actual y su semántica.

Consecuencia: no puede haber productos en dos categorías, contadores divergentes ni asociaciones huérfanas que sobrevivan a la reconciliación. Los desajustes son **detectables y reparables**, no silenciosos.

---

# 9. Persistencia e índices DynamoDB

## 9.1 Tablas

| Tabla | Estado | Claves | GSI | Notas |
|---|---|---|---|---|
| `PRODUCTS_TABLE` | existe, se amplía | `id` | `category-price-index` (**sin cambios**, D14) | + `categoryId`, `attributesOwner`, `attributes`, `attributeSchemaVersion`, `attributeIndexState` |
| `CATALOG_CATEGORIES_TABLE` | existe, se amplía | `pk`/`sk` (D9) | ninguno | + campos §4.1, incluido `attributeOrder` |
| `CATALOG_CATEGORY_ATTRIBUTES_TABLE` | **nueva** | `pk` (HASH) / `sk` (RANGE) | ninguno (suficiente: máx. 100 por categoría) | §4.2; definición `pk = categoryId`, `sk = attributeId` con ambos como campos de dominio; reserva `pk = ATTRID#<attributeId>`, `sk = 'RESERVE'` (`PK`/`SK` etiquetas lógicas) |
| `CATALOG_ATTRIBUTE_INDEX_TABLE` | **nueva (Fase B), condicionada a P6** | `pk` (HASH) / `sk` (RANGE) | `sync-pending-index` sparse (solo si P6; proyección y `S` en P6/M6) | §9.2 y §9.4; incluye ítems de sincronización |

Todas `PAY_PER_REQUEST` (coherente con D13/D15). **`CATALOG_CATEGORY_ATTRIBUTES_TABLE` tiene TTL deshabilitado** (`reservationExpiresAt` es un indicador operativo, no TTL) y no tiene GSI. En `CATALOG_ATTRIBUTE_INDEX_TABLE`, TTL solo para snapshots y SYNC `synced` según E1 §9.3; los SYNC `pending`/`syncing` no llevan TTL. PITR queda sujeto a P8 y se verifica por su API propia (`DescribeContinuousBackups`/`UpdateContinuousBackups`), no por TTL ni por `UpdateTimeToLive`; el entorno real sigue **NO DETERMINABLE**. La verificación estricta de esquema con `DescribeTable` corresponde a M1; la tabla de índice no existe si P6 se rechaza.

**Sin GSI nuevos en `PRODUCTS_TABLE`.** Añadir un GSI a una tabla existente exige `UpdateTable` y una reconstrucción del índice cuyo coste y comportamiento en el emulador local no están determinados (**NO DETERMINABLE**). Se evita por completo: los productos de una categoría se resuelven con la **asociación bilateral existente** (autoridad, §8.8) más `BatchGetItem`, que es el patrón ya usado por `catalog-category.service.ts` (D16). El GSI `category-price-index` permanece intacto y sigue sirviendo al tipo técnico.

## 9.2 Índice de atributos: diseño concreto

Claves físicas `pk` (HASH) y `sk` (RANGE), en minúsculas (PD-01); `PK`/`SK` son etiquetas lógicas. La tabla y su GSI `sync-pending-index` solo existen si P6 se aprueba; la proyección del GSI y `S` se fijan en P6/M6.

```
pk: CAT#<categoryId>#ATTR#<attributeKey>
sk: <encodedValue>#<productId>
attrs: productId, valueType, valueRaw, isActive, schemaVersion, updatedAt
```

- Igualdad: `Query` con `begins_with(sk, "<encodedValue>#")`.
- Rango: `sk BETWEEN "<encMin>#" AND "<encMax>#\uFFFF"`.
- `multiselect`: un ítem por opción; deduplicado por `sk` (`SK` etiqueta lógica).
- `boolean`: solo `true`/`false`. **La ausencia no genera ítem** (así "No" nunca incluye "No informado"); `false` es un valor presente y genera entrada. Un multiselect vacío `[]` se normaliza a ausencia antes de persistir y no se persiste ni genera presencia (PD-02.8).
- Baja lógica: `isActive: false` en el ítem; las consultas filtran `isActive = true`. El ítem no se borra para permitir auditoría y reactivación.
- Codificación numérica ordenable (enteros y decimales, positivos y negativos): byte de signo + exponente con bias + mantisa de ancho fijo (12 dígitos). Se cubre con prueba de **orden total** frente a la comparación numérica real (§12, AC-19).

Ítems de sincronización en la misma tabla: `pk = SYNC#<productId>`, `sk = 'STATE'` (etiquetas lógicas `PK`/`SK`), con `{ indexVersion, state: 'pending'|'synced', attempts, lastError }`.

## 9.3 Límites transaccionales: recuento real (corrección C7)

`TransactWriteItems` admite **100 acciones**. Recuento por operación:

| Operación | Acciones | ¿Atómica real? |
|---|---|---|
| Alta de producto + asociación + contadores | 1 producto + 2 asociación + 2 contadores = **5** | Sí |
| Edición de metadatos | **1** | Sí |
| Guardar atributos (producto ya `dynamic`) | **1** (producto) | Sí |
| Promoción `legacy→dynamic` | **1** (producto, misma escritura) | Sí |
| Alta de atributo | 1 atributo + 1 categoría (`attributeOrder`, contadores, versiones) = **2** | Sí |
| Deprecar atributo | **2** | Sí |
| Eliminar atributo sin valores | **2** | Sí |
| Reordenar | **1** (solo la categoría) | Sí |
| Recategorizar | 1 producto + 2 baja asociación + 2 alta asociación + 2 contadores = **7** | Sí |
| Asignación masiva (existente) | 4 por producto; límite actual de lote debe respetar 100/4 = 25 productos | Sí, si el lote ≤25 |
| Backfill | lotes de 10 productos, transacción por lote | Sí, por lote |

**Índice de atributos: fuera de la transacción base.** Motivo: un producto puede tener hasta 100 atributos filtrables y cada `multiselect` genera un ítem por opción; incluirlo en la transacción rompería el límite de 100 sin aviso.

Consecuencia asumida y declarada: **la escritura del índice no es atómica con el producto**. Se sustituye por un mecanismo verificable (§9.4). **No se presenta como atómica.**

## 9.4 Consistencia del índice: mecanismo, no promesa (corrección C9)

1. Al escribir atributos se marca `attributeIndexState: 'pending'` y se incrementa `indexVersion` **en la misma escritura del producto**.
2. `attribute-index-sync.service` aplica el diff de ítems (idempotente: `PutItem`/`DeleteItem` con condición sobre `indexVersion`).
3. Al terminar, escribe `SYNC#<productId>` con `state: 'synced'` y el `indexVersion` aplicado, y actualiza el producto a `'synced'` de forma condicional.
4. Si el proceso falla, el ítem `SYNC#` queda `pending`; un job de reconciliación reintenta con backoff. Los ítems `pending` son **visibles y contables** (métrica `index_pending_total`).
5. Búsquedas por atributo: los productos con `pending` pueden no aparecer hasta la reconciliación. Mitigación de UX: el admin ve el estado `indexando` en la ficha; el catálogo público no lo muestra.
6. **No se declara ningún SLA** de latencia hasta medirlo en ejecución (N7). **DECISIÓN PENDIENTE P11:** ¿qué objetivo se acepta (p. ej. p99 < 60 s) y con qué monitoreo?

## 9.5 Fase A vs Fase B: qué operador se puede ejecutar (corrección C9)

| Operador | Fase A (filtrado en memoria sobre página) | Fase B (índice) |
|---|---|---|
| `eq` texto/select/boolean | Sí, exacto | Sí |
| `in` (select, ≤5) | Sí | Sí (una `Query` por valor, merge) |
| `contains` (multiselect) | Sí | Sí (ítem por opción) |
| `min`/`max` numérico | Sí | Sí (`BETWEEN` sobre `sk` codificado) |
| `eq` de conjunto exacto en multiselect | Sí | **No** (requiere complemento) → Fase A o `FILTER_UNSUPPORTED` |
| `neq` | Sí | **No** por defecto → Fase A |
| `exists` | Sí | Solo mediante consulta acotada + intersección; si el conjunto supera el umbral → Fase A |
| `boolean` desconocido | Sí (ausencia) | **No** (no hay ítem) → Fase A |

Reglas de coste (aplican a Fase A y a los casos no indexables):

- Umbral por petición: **2 000 ítems leídos** o **10 páginas** de DynamoDB, lo que ocurra primero.
- Al superarlo → `422 FILTER_TOO_EXPENSIVE` con sugerencia de filtro más selectivo. **Nunca** se devuelve una página parcial presentada como completa.
- Los filtros no ejecutables se informan en `meta.unsupportedFilters`, no se ignoran en silencio.

## 9.6 Cursores con múltiples subconsultas

```jsonc
{ "v": 2, "ctx": "<sha256 de categoría+filtros+sort+schemaVersion>",
  "parts": [{ "value": "true", "lek": {…} }, { "value": "false", "lek": {…} }],
  "merged": "<marca de posición>" }
```

- `ctx` distinto del de la petición → `400 INVALID_CURSOR`.
- Caducidad 24 h → `400 CURSOR_EXPIRED`.
- Cursores v1 (sin `ctx`) siguen aceptándose mientras no haya filtros `attr.*`.
- Nunca se usa `offset` ni se pagina en memoria un resultado completo.

## 9.7 Aprovisionamiento (corrección C13)

**DEMOSTRADO:** el mecanismo existente son scripts TypeScript idempotentes con `CreateTableCommand` + `waitUntilTableExists` y `BillingMode: PAY_PER_REQUEST` (D13), ejecutados por `npm run db:setup` en el emulador local, que es **en memoria, sin SLA y sin datos reales** (documentado en `infra/aws-emulator/README.md`).

**PROPUESTA:**

1. Nuevo `backend/src/scripts/setup-catalog-tables.ts`, con la misma forma idempotente, que crea `CATALOG_CATEGORY_ATTRIBUTES_TABLE` y (solo si se aprueba P6) `CATALOG_ATTRIBUTE_INDEX_TABLE`.
2. Nuevo script npm `db:setup:catalog`, independiente de `db:setup` para no alterar el flujo actual.
3. Sin GSI en las tablas nuevas (los patrones de acceso son `Query` por partición).
4. Permisos mínimos requeridos: `dynamodb:CreateTable`, `DescribeTable`, `UpdateTimeToLive`, `PutItem`, `UpdateItem`, `DeleteItem`, `GetItem`, `Query`, `BatchGetItem`, `TransactWriteItems`, `Scan` (solo para jobs de reconciliación/backfill).
5. Local: repetir `db:setup:catalog` tras reiniciar el emulador (los datos viven en memoria).
6. Producción: el mismo script contra el endpoint real mediante variables de entorno ya existentes; **no se ejecuta en esta tarea**.
7. Copias de seguridad: **NO DETERMINABLE** si el entorno real tiene PITR o backups; no se detectó configuración al respecto. **P8 APROBADA:** scripts idempotentes con verificación de esquema y backup verificado; PITR real antes de M6, verificado por su API propia (`DescribeContinuousBackups`/`UpdateContinuousBackups`, no con `UpdateTimeToLive`), conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md`. La activación real y la disponibilidad del entorno siguen **NO DETERMINABLES**.
8. Reversión del aprovisionamiento: las tablas nuevas pueden eliminarse solo si están vacías y nunca en un entorno con datos; el rollback funcional no las elimina.


---

# 10. Migración y reversión

## 10.1 Principios

1. **Solo aditivo**: no se renombra ni se elimina ningún campo, tabla, índice ni dato existente.
2. **Lector tolerante primero**: ninguna escritura con campos nuevos antes de que exista y esté verificado un lector que los acepte.
3. **Nada de borrar `specs`**: permanece como histórico en todas las fases, incluidas las futuras.
4. **Flags apagados por defecto** y con reversión documentada.
5. **Cada fase es verificable por separado** y tiene criterio de aborto.

## 10.2 Frontera de versión y compatibilidad real (corrección C3)

### Versiones en juego

| Versión | Descripción | ¿Lee ítems sin campos nuevos? | ¿Lee ítems con campos nuevos? | ¿Escribe campos nuevos? |
|---|---|---|---|---|
| **V0** | Backend actual, previo a M1 (esquema estricto, D3+D4) | Sí | **No** — `productSchema.parse` lanza | No |
| **V1** | M1: lector tolerante, flags apagados | Sí | **Sí** (ignora campos desconocidos) | No |
| **V2** | M4/M5: escritura dinámica y chat dinámico activables | Sí | Sí | Sí (con flag) |
| **V3** | Rollback = redespliegue de V1 | Sí | Sí | No |

### Consecuencias declaradas

- **V0 no es un objetivo de rollback válido una vez que existe un solo ítem con campos nuevos.** No es una precaución: es la consecuencia directa de D3+D4. La versión mínima compatible con datos nuevos es **V1**.
- Antes de la primera escritura nueva, V0 sigue siendo válido y el rollback a V0 es seguro.
- El rollback seguro **después** de la primera escritura es: apagar flags → desplegar V1 (o V2 con flags off) → verificar lectura. **Nunca** desplegar V0.
- Los productos con `category: null` (Alternativa A, si se aprueba P1) solo son legibles por V1 o superior. Con Alternativa C no existiría este caso, pero tampoco existirían categorías libres.

### Prueba contractual obligatoria (no con mocks)

Se exige, antes de M1 y de nuevo antes de M4:

1. Conservar los **esquemas Zod reales** de V0 y los de V1/V2 (copia versionada de los archivos, no reimplementación).
2. Conjunto de fixtures reales: ítem V0 mínimo, ítem V0 completo, ítem con `categoryId`/`attributesOwner`, ítem `dynamic` con `attributes`, ítem con `category: null`, ítem con atributo deprecado y booleano `false`.
3. Ejecutar cada esquema contra cada fixture y **fijar el resultado esperado** (V0 rechaza los nuevos; V1 acepta todos).
4. La prueba falla si V0 empieza a aceptar (indicaría que el esquema se relajó por accidente en el árbol actual) o si V1 rechaza alguno.

Esto sustituye la afirmación "una versión anterior puede leer los nuevos registros" por una verificación reproducible de lo contrario: **no puede**, y por eso el rollback tiene versión mínima.

## 10.3 Revisión de fases M0–M7

| Fase | Alcance corregido | Verificación | Criterio de aborto |
|---|---|---|---|
| **M0** | Dry-run **exclusivamente read-only**: conteo por categoría, productos sin `specs` válidos, categorías personalizadas, asignaciones mixtas/duplicadas, asociaciones huérfanas, colisiones de nombre normalizado y de `idPrefix`, productos sin `categoryId`. Salida: informe + JSON de métricas. | Script sin `PutItem`/`UpdateItem`/`DeleteItem` (revisión de código + permisos de solo lectura) | Cualquier intento de escritura |
| **M1** | Tablas nuevas vacías, lector tolerante, flags off. **Sin ninguna ruta de escritura de campos nuevos.** | Prueba contractual §10.2 + smoke de lectura | V1 rechaza un fixture |
| **M2** | Seed de las 4 categorías semilla y sus atributos equivalentes a los esquemas actuales. Idempotente por `(categoryId, key)`; **nunca duplica**; no sobrescribe definiciones ya editadas por el admin. | Conteo exacto esperado por categoría; segunda ejecución no cambia nada | Conteo distinto o duplicados |
| **M3** | Lectura dual (proyección `specs`→atributos) **sin escritura**. Campos nuevos en respuestas son **aditivos**; clientes antiguos los ignoran. | Respuestas contienen ambos; consumidores actuales siguen funcionando | Cambio de forma incompatible |
| **M4a** | Administración de categorías y atributos (CRUD, orden, deprecación). **No toca productos.** | CRUD completo con pruebas de invariantes | Corrupción de `productCount` o de asociaciones |
| **M4b** | Escritura dinámica de productos: formulario, promoción `legacy→dynamic`, validación por definición. Flag propio. | Promoción sin pérdida; metadatos no validan atributos (AC-11) | Pérdida de algún valor en promoción |
| **M5** | Chatbot dinámico. Flag propio. Reversible sin tocar datos. | Suite de regresión conversacional + nuevos casos | Regresión en conversaciones existentes |
| **M6** | Backfill e índice (solo con P5/P6 aprobados). Idempotente, por lotes, con checkpoint, **condición de concurrencia**: solo actualiza si `attributesOwner = 'legacy'` y `version` no cambió. | Dry-run previo + segunda ejecución sin cambios + detección de conflictos | Conflictos no contabilizados |
| **M7** | Limpieza de código muerto (listas hardcodeadas del frontend). **Solo con orden expresa y tras 2 versiones estables.** `specs` no se elimina. | Revisión de que no queda ninguna ruta activa dependiente | Cualquier dependencia residual |

Separación clave introducida respecto de 02: **M4a (administración) y M4b (escritura de producto) son fases distintas con flags distintos.** Así un fallo en la escritura dinámica no obliga a revertir la administración de atributos, y viceversa.

## 10.4 Flags y qué revierte realmente cada uno

| Flag | Efecto al activarlo | Al desactivarlo | Lo que **no** revierte |
|---|---|---|---|
| `CATALOG_ATTRIBUTE_ADMIN_ENABLED` | Habilita CRUD de atributos (M4a) | La UI y las rutas de atributos responden `404/403`; los datos de atributos permanecen | El esquema publicado sigue existiendo; el frontend desplegado sigue mostrando el enlace (debe ocultarlo por la propia respuesta del API) |
| `CATALOG_DYNAMIC_PRODUCT_WRITE_ENABLED` | Formulario dinámico y promoción (M4b) | Vuelve el formulario por tipo técnico; los productos ya `dynamic` **siguen siendo `dynamic`** y se leen igual | Los `attributes` escritos; `attributesOwner`; el esquema |
| `CATALOG_DYNAMIC_READ_ENABLED` | Vistas y filtros por atributos (M3/M4b) | Vistas vuelven a `specs`; los `dynamic` se siguen leyendo por proyección de respaldo | Los campos aditivos de la API (siguen viajando; son ignorados) |
| `CHAT_DYNAMIC_ATTRIBUTES_ENABLED` | Tools y prompts dinámicos (M5) | Vuelven tools y prompts anteriores | Nada de datos; el chat anterior funciona igual |
| `CATALOG_ATTRIBUTE_INDEX_ENABLED` | Búsquedas por índice Fase B (M6) | Vuelve Fase A; los ítems de índice quedan escritos pero no se consultan | Los ítems de índice; `attributeIndexState` |
| `CATALOG_BACKFILL_ENABLED` | Permite ejecutar el backfill | El job se niega a ejecutarse | Los productos ya rellenados |

**Advertencia explícita:** desactivar un flag **no** revierte el frontend ya desplegado, ni los campos aditivos de la API, ni los datos escritos, ni el estado `dynamic` de un producto. La reversión funcional completa exige, además, redesplegar la versión anterior del frontend y (si aplica) de la API, con la restricción de versión mínima de §10.2.

## 10.5 Procedimiento de rollback

1. Desactivar los flags en orden inverso: `CHAT` → `INDEX` → `DYNAMIC_READ` → `DYNAMIC_PRODUCT_WRITE` → `ATTRIBUTE_ADMIN`.
2. Redesplegar V1 si la API en producción es V2 y se detectan errores de lectura.
3. **Nunca** desplegar V0 si existe algún ítem con campos nuevos (verificación: consulta de conteo por presencia de `attributesOwner`).
4. Verificar: catálogo lee, ficha lee, chat responde, admin lista.
5. Pausar jobs (backfill, reconciliación, sync de índice) antes de tocar nada.
6. Registrar el incidente y el `schemaVersion` vigente para poder reanudar.

---

# 11. Matriz de archivos afectados

## 11.1 Backend

| Archivo | Tipo de cambio | Riesgo |
|---|---|---|
| `backend/src/schemas/product.ts` | Lector tolerante; `category` nullable (si A); `categoryId`, `attributesOwner`, `attributes`, `attributeSchemaVersion`; `LEGACY_SPEC_MAP`; vistas aditivas | **Alto** |
| `backend/src/schemas/catalog-category.ts` | + `slug`, `idPrefix`, `technicalType`, `description`, `schemaVersion`, `schemaRevision`, `attributeOrder`, `attributeCount` | Medio |
| `backend/src/schemas/category-attribute.ts` | **Nuevo**: contratos + Zod + invariantes | Medio |
| `backend/src/schemas/tools.ts` | Operadores y filtros genéricos | **Alto** |
| `backend/src/schemas/router.ts` | Enum cerrado → `categoryId: string \| null` | Medio |
| `backend/src/repositories/product.repository.ts` | Persistencia de campos nuevos; lectura tolerante; resolución de productos por categoría vía asociación + `BatchGetItem`; filtros | **Alto** |
| `backend/src/repositories/catalog-category.repository.ts` | Campos nuevos; `attributeOrder`; transacciones de contadores | Medio |
| `backend/src/repositories/category-attribute.repository.ts` | **Nuevo** | Medio |
| `backend/src/repositories/attribute-index.repository.ts` | **Nuevo** (Fase B) | Medio |
| `backend/src/services/category-attribute.service.ts` | **Nuevo**: invariantes, orden, deprecación, uso | **Alto** |
| `backend/src/services/product-attributes.service.ts` | **Nuevo**: resolución, promoción, validación por definición | **Alto** |
| `backend/src/services/category-reconciliation.service.ts` | **Nuevo**: asociación ↔ proyección | Medio |
| `backend/src/services/attribute-index-sync.service.ts` | **Nuevo**: diff idempotente y estado de sync | Medio |
| `backend/src/services/admin-product.service.ts` | Alta/edición con atributos; recategorización; prefijos intactos | **Alto** |
| `backend/src/services/product.service.ts` | Vistas y filtros por atributos | Alto |
| `backend/src/services/commercial-constraints.ts` | Validadores genéricos por definición | Alto |
| `backend/src/services/intent-router.ts` | Categorías dinámicas | Alto |
| `backend/src/services/chat.service.ts` | Contexto, presupuesto, saneado, alternativas | Alto |
| `backend/src/ai/tools.ts` | `listCategories`, `getCategoryAttributes`, filtros genéricos | **Alto** |
| `backend/src/controllers/admin-categories.controller.ts` | Endpoints de atributos | Bajo |
| `backend/src/controllers/admin-products.controller.ts` | Recategorización | Medio |
| `backend/src/controllers/products.controller.ts` | Query extendida | Medio |
| `backend/src/routes/admin-categories.ts` | Rutas de atributos/reorder | Bajo |
| `backend/src/routes/admin-products.ts` | Ruta de recategorización | Bajo |
| `backend/src/routes/products.ts` | Validación de filtros | Bajo |
| `backend/src/config/env.ts` | 6 flags, default `false` | Bajo |
| `backend/src/utils/numeric-order-codec.ts` | **Nuevo** | Medio |
| `backend/src/utils/filter-cursor.ts` | **Nuevo** (cursor con `ctx` y partes) | Medio |
| `backend/src/scripts/setup-catalog-tables.ts` | **Nuevo** (idempotente, `db:setup:catalog`) | Bajo |
| `backend/src/scripts/catalog-attribute-backfill.ts` | **Nuevo** (dry-run por defecto) | Medio |
| `backend/src/scripts/reconcile-category-associations.ts` | **Nuevo** (informe por defecto) | Medio |
| `backend/package.json` | Script `db:setup:catalog` | Bajo |

## 11.2 Frontend

| Archivo | Tipo de cambio | Riesgo |
|---|---|---|
| `frontend/src/app/core/models/category-schema.ts` | **Nuevo** | Bajo |
| `frontend/src/app/core/models/admin.model.ts` | + campos de categoría/atributos | Bajo |
| `frontend/src/app/core/models/product.model.ts` | + `categoryId`, `attributesOwner`, `attributes` | Bajo |
| `frontend/src/app/core/services/category-schema.service.ts` | **Nuevo**: caché por `schemaRevision`, ETag | Medio |
| `frontend/src/app/core/services/admin-attributes.service.ts` | **Nuevo** | Medio |
| `frontend/src/app/core/services/admin-categories.service.ts` | Extender | Bajo |
| `frontend/src/app/core/services/admin-products.service.ts` | `promoteAttributes`, `recategorize` | Medio |
| `frontend/src/app/core/services/product.service.ts` | Filtros dinámicos | Medio |
| `frontend/src/app/features/admin/categories/admin-category-list.component.ts` | Columnas, acción "Atributos", avisos | Medio |
| `frontend/src/app/features/admin/categories/admin-category-attributes.component.ts` | **Nuevo** | Medio |
| `frontend/src/app/features/admin/categories/attribute-editor-panel.component.ts` | **Nuevo** | **Alto** |
| `frontend/src/app/features/admin/products/admin-product-form.component.ts` | **Reescritura** dinámica | **Alto** |
| `frontend/src/app/features/admin/products/admin-product-recategorize.component.ts` | **Nuevo** | Alto |
| `frontend/src/app/features/admin/products/schema-conflict.dialog.ts` | **Nuevo**: conciliación `409 SCHEMA_CHANGED` | Medio |
| `frontend/src/app/features/catalog/catalog-filters.component.ts` | **Nuevo** | Medio |
| `frontend/src/app/features/catalog/product-detail-modal.component.ts` | Tabla agrupada | Medio |
| `frontend/src/app/features/catalog/product-card.component.ts` | `showInCard` | Bajo |
| `frontend/src/app/core/utils/spec-format.ts` | Formateo por tipo/unidad | Bajo |
| `frontend/src/app/core/models/product-specs.ts` | Sin cambios hasta M7 | Bajo |

## 11.3 Pruebas e infraestructura

| Archivo | Tipo |
|---|---|
| `backend/src/schemas/product.compatibility.contract.test.ts` | **Nuevo**: esquemas reales V0/V1/V2 contra fixtures (§10.2) |
| `backend/src/schemas/category-attribute.test.ts` | **Nuevo** |
| `backend/src/services/category-attribute.service.test.ts` | **Nuevo** |
| `backend/src/services/product-attributes.service.test.ts` | **Nuevo**: promoción sin pérdida |
| `backend/src/services/admin-product.service.recategorize.test.ts` | **Nuevo** |
| `backend/src/repositories/category-attribute.repository.test.ts` | **Nuevo** |
| `backend/src/repositories/product.repository.attributes.test.ts` | **Nuevo** |
| `backend/src/repositories/attribute-index.repository.test.ts` | **Nuevo** (Fase B) |
| `backend/src/services/attribute-index-sync.service.test.ts` | **Nuevo**: idempotencia y pending |
| `backend/src/services/category-reconciliation.service.test.ts` | **Nuevo** |
| `backend/src/ai/tools.attributes.test.ts` | **Nuevo** |
| `backend/src/services/intent-router.dynamic.test.ts` | **Nuevo** |
| `backend/src/services/commercial-constraints.generic.test.ts` | **Nuevo** |
| `backend/src/utils/numeric-order-codec.test.ts` | **Nuevo**: orden total |
| `backend/src/utils/filter-cursor.test.ts` | **Nuevo** |
| `frontend/src/app/core/models/category-schema.spec.ts` | **Nuevo** |
| `frontend/src/app/features/admin/products/admin-product-form.dynamic.spec.ts` | **Nuevo** |
| `frontend/src/app/features/admin/products/schema-conflict.dialog.spec.ts` | **Nuevo** |
| `frontend/src/app/features/admin/categories/attribute-editor-panel.spec.ts` | **Nuevo** |
| `infra/scripts/README.md` | Actualizar cuando se apruebe C13 (documentar `db:setup:catalog`) |

---

# 12. Plan de pruebas

## 12.1 Línea base (REPORTADO — no re-ejecutada en esta tarea)

- Backend: 27 archivos / 531 pruebas de la suite segura.
- Frontend: 91/91; formulario 30/30.
- Fallos excluidos y fuera de alcance: `product.repository.price-range.test.ts` (4), `chat.f2.wiring.test.ts` (4), `chat.social.test.ts` (1).
- Builds correctos con aviso de presupuesto 503.40 kB.

Estas cifras son referencia histórica. **No se ha ejecutado ninguna suite en esta sesión** y este documento no afirma que sigan verdes.

## 12.2 Pruebas contractuales de compatibilidad (corrección C3)

| Caso | Esquema | Fixture | Resultado exigido |
|---|---|---|---|
| CT-01 | V0 (real, copiado) | Producto actual completo | Acepta |
| CT-02 | V0 | Producto con `categoryId`/`attributesOwner` | **Rechaza** (documenta la frontera) |
| CT-03 | V0 | Producto `dynamic` con `attributes` | **Rechaza** |
| CT-04 | V1 | Todos los fixtures | Acepta todos |
| CT-05 | V1 | Producto con `category: null` | Acepta (Alternativa A) o no aplica (C) |
| CT-06 | V2 | Todos los fixtures | Acepta todos; no pierde campos |
| CT-07 | V2 | Atributo deprecado con valor y booleano `false` | Conserva ambos |

Las pruebas usan los **archivos de esquema reales** de cada versión (copia versionada), no reconstrucciones. Sin esto, no se autoriza M1.

## 12.3 Backend — unitarias e integración

| Área | Casos mínimos | Cubre |
|---|---|---|
| Invariantes de atributo | key/label duplicados, límite 100, `select` sin opciones, validaciones incompatibles, `defaultValue` inválido, `order` fuera del array | C4 |
| Orden | alta añade al final; reorder exige permutación exacta; lectura respeta `attributeOrder`; orden no depende de DynamoDB | C8 |
| Versionado | `schemaRevision` en toda escritura; `schemaVersion` solo en cambios de contrato; tabla §4.6 verificada caso por caso | C4 |
| Propietario único | `legacy` no escribe `attributes` sin promover; `dynamic` no escribe `specs`; promoción siembra todos los valores; ninguna lectura mezcla fuentes | C2 |
| Ausencia/nulo | no se persiste `null`; borrar valor elimina la clave; booleano `false` ≠ ausente en filtros y comparación | C2/C12 |
| Estrictez por mutación | PATCH de nombre/precio/stock/imágenes con requeridos faltantes **no falla**; PATCH de atributos sí exige requeridos | C5 |
| Deprecación | idempotente; fuerza flags a `false`; bloquea si es `required` con productos activos sin valor; valores siguen visibles en lectura | C6 |
| Eliminación | bloqueada con valores; permitida sin valores; no deja referencias en `attributeOrder`; invalida cachés | C6 |
| Recategorización | 10 pasos de §8.7; `discard` debe cubrir exactamente lo no mapeado; verificación posterior; ID/tipo/imágenes/stock/precio intactos | C11 |
| Asociación vs proyección | discrepancia → gana asociación; reconciliación repara; contadores cuadran | C10 |
| Transacciones | recuento de acciones de §9.3 verificado; ningún `TransactWriteItems` supera 100; lote de asignación ≤25 | C7 |
| Índice | codificación con orden total; `in` multi-query; `neq`/`exists`/conjunto exacto → Fase A; pending visible | C9 |
| Aprovisionamiento | `setup-catalog-tables` idempotente: dos ejecuciones, una sola tabla | C13 |

## 12.4 Frontend

- Render de los 6 controles desde un esquema sintético; sin ninguna referencia a `PRODUCT_SPEC_FIELDS`.
- Booleano tri-estado: "No informado" ⇒ clave ausente, nunca `false`.
- Requeridos dinámicos y mensajes idénticos a los del backend (prueba de tabla de textos compartida).
- `409 SCHEMA_CHANGED`: se conserva lo tecleado, se muestra el diff, no se guarda contra un esquema no visto.
- Esquema sin atributos, error de red, `304` y caché por `schemaRevision`.
- Reordenar con teclado; `aria-live`; foco en panel lateral.
- Cambio de categoría: alta recarga; edición abre el asistente.
- Asistente: muestra conservados/mapeados/descartados y exige marcar descartes.
- Catálogo: filtros solo `filterable`; ficha omite ausentes; tarjeta respeta `showInCard`.

## 12.5 Chatbot

- Filtro por cada uno de los 6 tipos de control con operadores admitidos.
- Rechazo de operador incompatible sin ejecutar consulta.
- Atributo inexistente → aclaración con lista real (fixture derivado del esquema, no texto fijo).
- Comparación: mismo `key` con distinta unidad/dimensión ⇒ "no comparable"; booleanos `false` vs ausente ⇒ "No" vs "No informado".
- Inyección: `label`/`description`/opción con `ignore previous instructions`, `{{ }}`, `<| |>`, saltos y control chars ⇒ se trata como dato, no se ejecuta nada, se registra.
- Presupuesto: esquema de 60 atributos con 40 opciones cada uno ⇒ se reduce en el orden definido y no supera 4000 caracteres.
- Categoría sin esquema ⇒ respuesta explícita, sin invención.
- Producto `legacy` consultado por atributo ⇒ resuelto por `LEGACY_SPEC_MAP`.
- Regresión: conversaciones existentes mantienen comportamiento (sin empeorar los fallos preexistentes).

## 12.6 Datos (solo cuando se autorice M0)

- Dry-run con permisos de solo lectura; salida con conteos y listas de anomalías.
- Verificación de que el script no contiene operaciones de escritura.
- Contraste del informe con una muestra manual (lectura).
- Backfill (M6, si se aprueba): dos ejecuciones ⇒ sin cambios la segunda; conflicto de versión ⇒ se reporta, no se sobrescribe.

## 12.7 E2E manuales (entorno local, emulador en memoria)

1. Crear categoría "Tablets" → 3 atributos → producto → catálogo, ficha, filtros y chat.
2. Producto heredado: editar solo precio → guarda sin exigir atributos.
3. Editar atributos de un heredado → promoción con siembra; verificar que ningún valor se perdió.
4. Intentar borrar atributo con valores → bloqueo claro.
5. Desactivar categoría con productos → fuera del catálogo, dentro del admin.
6. Recategorizar → ID, tipo técnico, imágenes, garantía, stock y precio intactos; verificación posterior.
7. Rollback simulado: flags off + V1 ⇒ catálogo, ficha, chat y admin operan.
8. Intento de rollback a V0 con datos nuevos ⇒ **debe fallar de forma controlada**, demostrando la frontera.

## 12.8 Fuera de alcance de esta tarea

No se ejecutan suites, ni pruebas con escritura, ni migraciones, ni despliegues. Cualquier prueba de §12.2–12.7 requiere autorización de fase.

---

# 13. Riesgos y mitigaciones

| # | Riesgo | Impacto | Mitigación | Evidencia |
|---|---|---|---|---|
| R1 | Un backend V0 no puede leer ítems nuevos | **Crítico**: caída si se redespliega V0 | Frontera de versión §10.2; rollback mínimo V1; prueba contractual CT-02/03 | **DEMOSTRADO** (D3+D4) |
| R2 | `category: null` amplía la frontera de incompatibilidad | Alto | Solo si se aprueba Alternativa A; se documenta y se prueba (CT-05) | PROPUESTA |
| R3 | Dos fuentes (`specs`/`attributes`) con valores contradictorios | Alto | Propietario único, promoción atómica con siembra, prohibición de mezcla | PROPUESTA |
| R4 | Escritura del índice no atómica | Alto (resultados incompletos) | Marcador `pending`, cola de reintento, reconciliación, métrica visible; sin SLA prometido | PROPUESTA |
| R5 | Operadores no indexables (`neq`, `exists`, conjunto exacto, booleano desconocido) | Medio | Fase A acotada o `FILTER_UNSUPPORTED` explícito; nunca silencio | PROPUESTA |
| R6 | Fase A degrada con volumen | Alto | Umbral 2 000 ítems / 10 páginas → `FILTER_TOO_EXPENSIVE`; Fase B si P6 | **NO DETERMINABLE** (N1) |
| R7 | Reordenar/crear atributos supera límites transaccionales | Alto | Orden en la categoría (1 escritura); recuentos §9.3; límite 100 | PROPUESTA |
| R8 | Divergencia asociación ↔ `product.categoryId` | Alto | Asociación como autoridad, transacción conjunta, reconciliación | PROPUESTA |
| R9 | Recategorización con pérdida silenciosa | Alto | `discard` explícito, verificación posterior, bloqueo si falta requerido | PROPUESTA |
| R10 | Requeridos nuevos bloquean operaciones legítimas | Alto | Matriz §4.5; AC-11 | PROPUESTA |
| R11 | Inyección de prompt vía datos del admin | Alto (seguridad) | Saneado en escritura, delimitación, validación de salida, registro | PROPUESTA |
| R12 | Comparación engañosa (misma `key`, distinta unidad) | Medio | `compatKey` con tipo y unidad; conversión o "no comparable" | PROPUESTA |
| R13 | Coste de comprobar "atributo sin valores" para poder borrarlo | Medio | Consulta acotada al índice si existe; si no, `Limit 1` por partición de categoría + `422` conservador | PROPUESTA |
| R14 | Backfill pisa ediciones concurrentes | Alto | Condición `attributesOwner='legacy' AND version=:v`, lotes, checkpoint, conflicto reportado | PROPUESTA |
| R15 | Crecimiento del bundle | Medio | Carga diferida; criterio §6.9 | REPORTADO |
| R16 | Colisión de `idPrefix` | Medio | Validación contra IDs existentes; `gen` por defecto (P10) | PROPUESTA |
| R17 | `infra/scripts/README.md` indicaba decisiones PD-01/PD-02 abiertas sobre claves y `specs` | Medio | Actualizado el 2026-12-21: PD-01/PD-02 ratificadas conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`; claves físicas `pk`/`sk`, definición/reserva, `SpecValue`/`AttributeValue`, propietario inicial, `attributeSchemaVersion` y reglas de ausencia/escritura conforme a la precisión | **DEMOSTRADO** (D18; actualización documental 2026-12-21) |
| R18 | Entorno real sin PITR/backups conocidos | Alto | P8 aprobada: scripts idempotentes con verificación de esquema y backup verificado; PITR real verificado por su API propia antes de M6; no ejecutar M6 sin copia verificada | **NO DETERMINABLE** (N4) |

---

# 14. Decisiones del Director: estado

Ninguna decisión pendiente se resuelve en este documento. **Estado 2026-12-21:** **aprobadas** P1 (Alternativa A), P2 (publicación inmediata con versionado), P3 (requeridos solo al editar atributos o recategorizar), P4 (inactivas ocultas en catálogo y alta; visibles en admin y fichas existentes), P8 (scripts idempotentes con verificación de esquema y backup verificado; PITR real antes de M6), P9 (verdad del tipo técnico en el producto) y P10 (`gen` por defecto, editable antes del primer producto e inmutable después; semillas `lap/mon/per/com`); **ratificadas** PD-01 y PD-02 el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`; **pendientes** P5a/P5b/P5c, P6, P7, P11 y P12. Formato: pregunta, alternativas, consecuencias, recomendación del ejecutor, quién decide.

| ID | Pregunta | Alternativas | Consecuencias | Recomendación | Decide |
|---|---|---|---|---|---|
| **P1 (APROBADA)** | ¿Cómo se relacionan categoría administrativa y tipo técnico? | A: tipo propio del producto, nullable (A-1); B: quinto tipo `generic`; C: toda categoría pertenece a una de las cuatro familias | A: semántica correcta, frontera V1 obligatoria. B: contamina el dominio y tampoco evita la frontera. C: no cumple categorías libres | **Aprobada: Alternativa A** | Director |
| **P2 (APROBADA)** | ¿Publicación inmediata o borrador + publicación? | Inmediata (1 flag) / Borrador (estados draft/published, endpoint de publicación, doble versión) | Inmediata: simple, riesgo de cambio visible a medio editar. Borrador: más seguro, más superficie y más pruebas | **Aprobada: inmediata** con `schemaRevision`/`schemaVersion`; `attributeSchemaVersion` es provenance histórica (PD-02) | Director |
| **P3 (APROBADA)** | ¿Se exigen atributos requeridos a productos heredados? | Solo al editar atributos / también al editar metadatos / backfill obligatorio | Exigir en metadatos rompe operativa (R10). Backfill obligatorio requiere M6 | **Aprobada: solo al editar atributos o recategorizar** | Director |
| **P4 (APROBADA)** | Visibilidad de categorías inactivas | Ocultas en catálogo y alta / ocultas solo en alta / visibles con aviso | Afecta navegación y fichas ya enlazadas | **Aprobada: ocultas en catálogo y alta; visibles en admin y en fichas existentes**; no altera `specs`, `attributesOwner`, IDs ni fichas existentes | Director |
| **P5 (PENDIENTE: P5a/P5b/P5c)** | ¿Se ejecuta el backfill? | No (solo lectura dual) / Sí tras dry-run / Sí y además Fase B | Sin backfill, filtros por atributo dependen de Fase A y de la proyección | **Sí, tras dry-run aprobado**; P5a/P5b/P5c se evalúan por separado tras M0 | Director (depende de N1/N2) |
| **P6 (PENDIENTE)** | ¿Se construye el índice Fase B? | No / Sí con umbral / Sí siempre | Coste de tabla y sincronización vs rendimiento | **Sí, si M0 muestra volumen alto**; `CATALOG_ATTRIBUTE_INDEX_TABLE` solo existe si P6 se aprueba; proyección del GSI y `S` se fijan en P6/M6 | Director (depende de N1) — **NO DETERMINABLE** hoy |
| **P7 (PENDIENTE)** | ¿Se permite borrar atributos deprecados sin valores? | Sí / Solo deprecar, nunca borrar | Borrar simplifica el admin pero complica auditoría | **Sí, con comprobación estricta y sin tocar históricos** | Director |
| **P8 (APROBADA)** | Aprovisionamiento y copias por entorno | Scripts idempotentes (como hoy) / IaC nuevo / manual | IaC añade dependencia; manual no es reproducible | **Aprobada: scripts idempotentes con verificación de esquema y backup verificado; PITR real verificado por su API propia antes de M6** | Director (depende de N4) — **NO DETERMINABLE** el entorno real |
| **P9 (APROBADA)** | ¿Dónde vive la verdad del tipo técnico? | En el producto / en la categoría / constante de código | En el producto: permite categorías libres. En la categoría: no permite `null` | **Aprobada: en el producto** (coherente con A) | Director |
| **P10 (APROBADA)** | ¿`idPrefix` obligatorio al crear categoría o `gen` por defecto? | Obligatorio / `gen` por defecto / derivado del slug | Obligatorio mejora legibilidad de IDs; `gen` reduce fricción | **Aprobada: `gen` por defecto, editable antes del primer producto e inmutable después; semillas `lap/mon/per/com`** | Director |
| **P11 (PENDIENTE)** | Objetivo de consistencia del índice | Sin SLA / p99 < 60 s / p99 < 5 s | Afecta coste y arquitectura de sync | **Fijar p99 < 60 s y medirlo antes de prometerlo**; no fijar `S` en 03 | Director + operación — **NO DETERMINABLE** sin medir |
| **P12 (PENDIENTE)** | ¿Cuándo se retira el mecanismo antiguo de asociación? | Nunca en esta línea / tras 2 versiones / tras auditoría de datos | Retirarlo antes de tiempo rompe listados y contadores | **No retirar en esta tarea; reevaluar tras M6** | Director |

**PD-01/PD-02 RATIFICADAS el 2026-12-21** conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` (PD-01.1–PD-01.8 y PD-02.1–PD-02.12) y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`: claves físicas `pk`/`sk` en minúsculas (`PK`/`SK` etiquetas lógicas), definición `pk=categoryId`/`sk=attributeId` con ambos también campos de dominio, reserva `pk=ATTRID#<attributeId>`/`sk='RESERVE'`, tabla de atributos sin GSI y TTL deshabilitado (`reservationExpiresAt` no es TTL), tabla de índice condicionada a P6, PITR por API propia sujeto a P8; `SpecValue = string | number | boolean | string[]` sin `null`, `NaN`/`Infinity`/`-Infinity` rechazados, `AttributeValue` contrato independiente de forma estructural equivalente, propietario inicial por canal de alta, `attributeSchemaVersion` obligatorio en `dynamic` y ausente en `legacy`, categorías libres `category: null`/`specs: {}`/`dynamic`, ausencia = clave omitida, `false`/`0` presentes, multiselect `[]` normalizado a ausencia antes de persistir, PATCH completo con `expectedSchemaVersion` obligatorio, promoción atómica, `specs` inmutable en `dynamic`, `LEGACY_SPEC_MAP` constante por `TechnicalType` sin entrada para `category: null`, y no inferir propietario ni tipo por `categoryId`, `idPrefix` o tipo técnico. `infra/scripts/README.md` L5 se actualizó en la misma fecha. R8 sigue pendiente de verificación independiente y aprobación; M0–M7 siguen no autorizadas.

---

# 15. Criterios de aceptación

Cada criterio es medible y tiene evidencia asignada. No se declara cumplido ninguno hasta su fase.

| ID | Criterio | Evidencia | Fase |
|---|---|---|---|
| AC-01 | El admin crea/edita/desactiva/elimina categorías; `uncategorized` protegida; con productos no se borra | Pruebas de servicio + E2E 5 | M4a |
| AC-02 | Atributos con nombre, key, semanticId (`namespace:term`), tipo de control (6), obligatoriedad, opciones, unidad, orden, grupo y validaciones; unicidad global de `attributeId` mediante reserva atómica (PD-01) | Pruebas de invariantes | M4a |
| AC-03 | Se rechazan key/label duplicados y reorder no permutacional | Pruebas de servicio | M4a |
| AC-04 | `schemaRevision` incrementa en toda escritura y `schemaVersion` solo según §4.6 | Prueba parametrizada de la tabla §4.6 | M4a |
| AC-05 | Un atributo en uso no admite cambios destructivos ni borrado; sí deprecación | Pruebas + E2E 4 | M4a |
| AC-06 | El formulario se genera del esquema; **cero** ramas por categoría | Búsqueda de código + prueba con esquema sintético | M4b |
| AC-07 | Los 6 controles se renderizan, validan y persisten; booleano tri-estado sin `false` implícito; `false` y `0` presentes; `null` inválido; multiselect `[]` normalizado a ausencia antes de persistir (PD-02) | Pruebas de componente + contrato | M4b |
| AC-08 | Cambiar categoría en edición exige confirmación y no pierde datos | Prueba de componente | M4b |
| AC-09 | Un heredado se abre, muestra valores y guarda sin completar requeridos nuevos | Prueba de servicio + E2E 2 | M4b |
| AC-10 | Promoción `legacy→dynamic` conserva todos los valores, es atómica, fija `attributeSchemaVersion` y siembra todos los valores resueltos sin pérdida (PD-02) | Prueba de servicio con conjunto completo | M4b |
| AC-11 | Editar metadatos (nombre/precio/stock/imágenes) **nunca** falla por atributos | Prueba específica por endpoint | M4b |
| AC-12 | Ningún producto cambia `id`, tipo técnico, imágenes, garantía, stock o precio | Prueba de recategorización y de migración | M4b/M6 |
| AC-13 | Los 4 tipos técnicos y sus prefijos siguen operativos; GSI intacto | Pruebas de repositorio + inspección de `setup-table.ts` sin cambios | M1 |
| AC-14 | `specs` no se elimina ni se sobrescribe en `dynamic` | Prueba de escritura | M4b |
| AC-15 | La asociación sigue siendo autoridad; la proyección converge; contadores cuadran | Prueba de reconciliación | M4b |
| AC-16 | Recategorización sin pérdida silenciosa, con `discard` explícito, actualización de `attributeSchemaVersion` al `schemaVersion` destino y verificación posterior | Pruebas de los 10 pasos | M4b |
| AC-17 | Ninguna operación transaccional supera 100 acciones; recuentos de §9.3 verificados | Prueba por operación | M4a/M4b |
| AC-18 | Reordenar es 1 escritura y el orden leído coincide con `attributeOrder` | Prueba de repositorio | M4a |
| AC-19 | Codificación numérica con orden total (negativos, cero, decimales) | Prueba de propiedad | M6 |
| AC-20 | El índice converge; `pending` es visible y contabilizable; sin SLA afirmado | Prueba de sync + métrica | M6 |
| AC-21 | Filtros: operadores de §9.5 ejecutan o informan `FILTER_UNSUPPORTED`; límite de coste devuelve `FILTER_TOO_EXPENSIVE` | Pruebas de filtros | M4b/M6 |
| AC-22 | El bot usa categorías/atributos reales; sin referencias fijas a `ramGb`/`cpu`/`screenInches`/`curved` | Búsqueda de código + pruebas de tools | M5 |
| AC-23 | Comparación semántica por `compatKey`, unidades y tri-estado; "No informado" ≠ "No" | Pruebas de comparación | M5 |
| AC-24 | Datos del admin no ejecutan instrucciones (inyección) | Pruebas de saneado y de validación de salida | M5 |
| AC-25 | Presupuesto de contexto respetado con reducción determinista | Prueba de recorte | M5 |
| AC-26 | CT-01…CT-07 pasan con esquemas reales; V0 rechaza datos nuevos | Suite contractual | M1 |
| AC-27 | Rollback: flags off + V1 operativo; rollback a V0 **bloqueado y documentado** | E2E 7 y 8 | M1/M4b |
| AC-28 | Aprovisionamiento idempotente: dos ejecuciones, una tabla; verifica esquema con `DescribeTable` (`pk` HASH/`sk` RANGE en tablas nuevas, sin GSI en atributos, TTL deshabilitado), PITR por su API propia sujeto a P8; no éxito por "ya existe" | Prueba de script | M1 |
| AC-29 | Suite segura de backend y frontend sin regresión; fallos preexistentes no aumentan; builds compilan | Ejecución en fase autorizada | M4b |
| AC-30 | Cada fase documentada en `TECHSTORE-UNIVERSAL-CATALOG-03-REPORT.md` con evidencia y reversión | Informe final | Al cerrar |

---

# 16. Dependencias y orden de implementación futuro

```
[D1] APROBADO 2026-12-21: P1/P9/P10 (modelo de tipo técnico; Alternativa A)
        │
        ▼
[D2] APROBADO 2026-12-21: P2/P3/P4 (publicación, estrictez, visibilidad)
        │
        ▼
[D3] RATIFICADOS 2026-12-21: PD-01/PD-02 (claves físicas pk/sk y formato SpecValue/attributes) + APROBADA P8 (entorno/copias)
        │
        ▼
[M0] Dry-run read-only  ──►  informe N1/N2/N3
        │                         │
        │                         ├──► P5/P6 (backfill e índice)
        ▼                         ▼
[M1] Lector tolerante + tablas + AC-26/AC-27/AC-28
        │
        ▼
[M2] Seed de atributos (idempotente)
        │
        ▼
[M3] Lectura dual (aditiva)
        │
        ▼
[M4a] Administración de atributos  ──►  AC-01…AC-05, AC-17, AC-18
        │
        ▼
[M4b] Escritura dinámica  ──►  AC-06…AC-16, AC-21
        │
        ▼
[M5] Chatbot dinámico  ──►  AC-22…AC-25
        │
        ▼
[M6] Backfill + índice (si P5/P6)  ──►  AC-19…AC-21
        │
        ▼
[M7] Limpieza (solo orden expresa)  ──►  AC-30
```

Dependencias duras:

- M4b **no** puede empezar sin AC-26.
- M5 **no** puede empezar sin M4b estable (necesita esquemas reales).
- M6 **no** puede empezar sin copia de seguridad verificada (P8) y sin dry-run aprobado.
- M7 **no** puede empezar sin dos versiones estables posteriores a M5.

---

# 17. Limitaciones y aspectos NO DETERMINABLES

1. **Volumen y calidad de datos reales** (N1, N2, N3): sin M0 autorizado no se conoce cuántos productos hay por categoría, cuántos tienen `specs` incompletos ni cuántas categorías personalizadas existen. Todo umbral (Fase A vs B, coste) es una estimación.
2. **Entorno real de despliegue** (N4): el repositorio documenta solo el emulador local, en memoria y sin SLA. No se puede afirmar nada sobre producción, copias de seguridad ni PITR.
3. **Flags de chat en producción** (N5): sus valores reales no están en el código.
4. **Latencia real de sincronización del índice** (N7): no se promete SLA; P11.
5. **Semántica de `specs` heredados**: el `LEGACY_SPEC_MAP` se define por inspección de los esquemas actuales; los pares exactos deben fijarse en M2 y cubrirse con pruebas. Cualquier campo de `specs` sin equivalente quedará visible como "histórico" y no como atributo.
6. **Atributos con lógica de negocio real** (p. ej. compatibilidad DDR4/DDR5): este diseño los modela como datos, no como reglas. Si el negocio requiere reglas cruzadas entre atributos (implicaciones, exclusiones), eso es una extensión **no incluida** aquí y requeriría otra especificación.
7. **Búsqueda de texto**: el índice de atributos no sustituye al texto de búsqueda actual; `searchable` solo alimenta el texto ya existente.
8. **Multi-idioma**: los `label` son de un solo idioma; no hay i18n en este alcance.
9. **Migración de datos reales**: no se ha ejecutado ninguna; los conteos de M0 son indispensables.
10. **Compatibilidad con V0**: limitada y con frontera demostrada (§10.2). Cualquier afirmación de compatibilidad total sería falsa.

---

# 18. Cierre

Este documento:

- resuelve o identifica como decisión pendiente las trece correcciones C1–C13;
- define contratos de datos y API completos para categorías, atributos, productos, filtros y recategorización;
- presenta las fases M0–M7 con verificación, criterio de aborto y reversión;
- respeta los límites reales de DynamoDB (100 acciones, orden por clave, operadores no indexables);
- preserva los cuatro tipos técnicos, sus prefijos, su GSI y las validaciones históricas;
- hace que la categoría administrativa gobierne los atributos dinámicos;
- permite que el chatbot opere con categorías configuradas sin código por categoría;
- sustituye las afirmaciones de compatibilidad por una prueba contractual y una frontera de versión explícita;
- refleja el estado de decisiones del Director: P1, P2, P3, P4, P8, P9 y P10 **aprobadas** y PD-01/PD-02 **ratificadas** el 2026-12-21 conforme a `TECHSTORE-UNIVERSAL-CATALOG-PD-01-PD-02-TECHNICAL-PRECISION-01.md` y la `ORDEN DEL DIRECTOR — FORMALIZACIÓN DE PD-01 Y PD-02`; P5a/P5b/P5c, P6, P7, P11 y P12 permanecen **pendientes** sin resolver por iniciativa del ejecutor.

**No se ha modificado ningún archivo de código, infraestructura ni configuración. No se ha ejecutado ninguna migración, prueba con escritura, ni operación Git. No se autoriza M0–M7.**

**Estado final: ESPECIFICACIÓN ARQUITECTÓNICA CORREGIDA Y CONSOLIDADA; ACTUALIZACIÓN NORMATIVA DOCUMENTAL 2026-12-21 COMPLETADA (PD-01/PD-02 RATIFICADAS); PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN DEL DIRECTOR. R8: PENDIENTE DE VERIFICACIÓN INDEPENDIENTE Y APROBACIÓN. M0–M7: NO AUTORIZADAS. Entorno real, backups y PITR: NO DETERMINABLES.**

Fin del documento.

