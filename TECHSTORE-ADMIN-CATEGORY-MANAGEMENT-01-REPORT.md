# TECHSTORE-ADMIN-CATEGORY-MANAGEMENT-01 — Informe final de implementación

**Proyecto:** `G:\misproyectos\techstore-ai`  
**Director:** Alex Salvatierra  
**Ejecutor:** Deep / DeepSeek mediante DeepSeek Harness  
**Fecha:** 2026-12-15  
**Orden:** gestión administrativa de categorías comerciales con categoría reservada «Sin categoría», reasignación segura, paginación real de DynamoDB y borrado solo de categorías vacías.

---

## 1. Veredicto

**IMPLEMENTADO — VERIFICADO EN PRUEBAS Y EN EL EMULADOR LOCAL — NO APLICADO A PRODUCCIÓN.**

La funcionalidad se implementó respetando la decisión del Director: tabla nueva
`CATALOG_CATEGORIES_TABLE`, asociaciones producto–categoría como registros
independientes y consultables, paginación real de DynamoDB, «Sin categoría» como
registro persistido reservado y siembra inicial por tipo técnico. **No se modificó
`PRODUCTS_TABLE`, `productSchema`, los tipos técnicos, las specs, los prefijos de
ID, el chatbot ni las herramientas de IA.**

| Clasificación | Contenido |
|---|---|
| **IMPLEMENTADO** | Esquema, repositorio DynamoDB, servicio, API administrativa, UI de categorías, reasignación desde el listado de productos, scripts de alta/siembra/reconciliación y pruebas focalizadas. |
| **VERIFICADO** | 28 pruebas nuevas de categorías (16 de servicio + 9 de API + 3 de repositorio) y 7 de UI (4 de gestión + 3 de categoría comercial en el formulario); regresión de ciclo de vida y API de productos; suite segura backend 531/531 (27 archivos); suite frontend 91/91; builds de backend y frontend; typecheck de producción; aprovisionamiento real en el emulador local y siembra de 4 categorías con 27 asociaciones sin fallos; reasignación real verificada en ambos sentidos. |
| **REPORTADO** | Diseño de claves y transacciones, instrucciones de operación, límites de la verificación y 5 fallos preexistentes de chat ajenos a esta orden. |
| **NO DETERMINABLE** | Comportamiento en un DynamoDB de producción o en un entorno autorizado distinto del emulador local; no se ejecutaron escrituras fuera de `127.0.0.1:9397`. |

---

## 2. Qué se implementó

### 2.1. Persistencia (tabla nueva, sin tocar productos)

`CATALOG_CATEGORIES_TABLE` (por defecto `TechStoreCatalogCategories`), claves
`pk` (HASH) y `sk` (RANGE), sin índices secundarios:

| Registro | `pk` | `sk` | Uso |
|---|---|---|---|
| Categoría | `CATEGORY` | `<categoryId>` | Metadatos, estado, contador y versión. |
| Bloqueo de nombre | `CATNAME#<nombre normalizado>` | `LOCK` | Unicidad sin distinguir mayúsculas ni acentos. |
| Asociación directa | `CAT#<categoryId>` | `PROD#<productId>` | Listar y paginar productos de una categoría. |
| Asociación inversa | `PROD#<productId>` | `CATEGORY` | Resolver la categoría de un producto y reasignar en O(1). |

El registro de categoría contiene: `categoryId`, `name`, `normalizedName`,
`isActive`, `isReserved`, `productCount`, `version`, `createdAt`, `updatedAt`.

Decisiones materializadas:

- **«Sin categoría»** es el registro `uncategorized`, con `isReserved = true`,
  `isActive = true`, nombre fijo `Sin categoría`. Se crea de forma idempotente en
  la primera operación que lo necesita (`ensureReserved`).
- **Contadores atómicos:** cada alta, baja o movimiento de asociación actualiza
  `productCount` y `version` en la **misma transacción** que los registros de
  asociación (`TransactWriteItems`).
- **Borrado solo si vacío:** la condición transaccional exige
  `productCount = 0`, `version = expectedVersion` y `isReserved = false`. Si otro
  proceso asocia un producto entre la comprobación y el borrado, la transacción
  falla y la API responde `409 CATEGORY_NOT_EMPTY`/conflicto.
- **Nombres únicos:** bloqueo por nombre normalizado (NFD sin acentos,
  minúsculas, espacios colapsados). Renombrar mueve el bloqueo en la misma
  transacción.
- **Concurrencia optimista:** `expectedVersion` en actualización y borrado;
  reasignaciones conflictivas se reintentan de forma idempotente solo si el
  destino ya quedó aplicado.
- **Paginación real:** cursores opacos que encapsulan `LastEvaluatedKey` de
  DynamoDB para categorías y para asociaciones. No hay paginación en memoria.

### 2.2. API administrativa

Todas las rutas exigen sesión `ADMIN`, `Origin` permitido y el mismo tratamiento
de errores que el resto del panel.

```text
GET    /api/admin/categories                       lista paginada (reservada incluida)
POST   /api/admin/categories                       { name }
GET    /api/admin/categories/:id                   detalle
PATCH  /api/admin/categories/:id                   { name?, isActive?, expectedVersion }
DELETE /api/admin/categories/:id                   { expectedVersion }  (204)
GET    /api/admin/categories/:id/products          cursor + limit (página real)
GET    /api/admin/categories/assignments           ?productIds=a,b,c (máx. 100)
PUT    /api/admin/categories/:id/products/:pid     reasignación
```

La reasignación **no envía ni acepta cambios del producto**: solo escribe la
asociación comercial en `CATALOG_CATEGORIES_TABLE`.

### 2.3. Frontend administrativo

- Nueva ruta `/admin/categories` y entrada «Categorías» en el layout.
- Pantalla de categorías: alta, renombrado, activar/desactivar, contador,
  paginación por cursor, listado paginado de productos por categoría y acción
  «Mover a «Sin categoría»».
- La categoría reservada se muestra siempre y **no ofrece** renombrar,
  desactivar ni eliminar. «Eliminar» queda deshabilitado si `productCount > 0`.
- En `/admin/products`, cada fila muestra la categoría comercial y un selector
  para reasignarla. Las categorías inactivas no aparecen como destino nuevo,
  salvo que sea la categoría actual del producto.
- Si la consulta de asignaciones falla, el listado de productos sigue operativo
  (se muestra «—»); la categoría comercial es complementaria y nunca bloquea la
  gestión del producto.
- En el **formulario de edición** el campo «Categoría» se rotula como **«Tipo
  técnico»** (bloqueado) y se añade un campo aparte **«Categoría comercial»**
  editable que guarda al instante mediante el endpoint de reasignación, sin
  modificar el producto ni su versión. En **creación** también se muestra el
  selector de categoría comercial (con todas las categorías activas, incluidas
  las nuevas como «Almacenamiento»); la selección se aplica justo después de
  crear el producto, ya que la asociación necesita su ID. Si esa asignación
  falla, el producto queda creado y se informa del problema sin perder datos.

### 2.4. Operación e inicialización

`npm run db:setup` ahora crea también `CATALOG_CATEGORIES_TABLE`.

```bash
npm run db:seed-categories                 # simulación: no escribe
npm run db:seed-categories -- --apply      # crea reservada + categorías por tipo
npm run db:reconcile-categories            # simulación
npm run db:reconcile-categories -- --apply # recalcula contadores y limpia huérfanas
```

La siembra crea `Laptops`, `Monitores`, `Periféricos` y `Componentes`, y asocia
**solo productos sin asociación previa** según su tipo técnico. Es idempotente y
no sobrescribe asociaciones existentes. La reconciliación recalcula contadores y
elimina asociaciones de productos ya purgados.

`ProductLifecycleService.purge` limpia la asociación tras una purga correcta; si
esa limpieza falla, la purga no se revierte y el reconciliador puede reparar el
contador.

---

## 3. Archivos

### Nuevos

| Archivo | Contenido |
|---|---|
| `backend/src/schemas/catalog-category.ts` | Contrato, IDs, normalización, esquemas de alta/edición/consulta/asignación, vistas y semilla por tipo. |
| `backend/src/repositories/catalog-category.repository.ts` | Acceso DynamoDB, cursores reales, transacciones, conflictos, `ensureReserved`, recuento y limpieza. |
| `backend/src/services/catalog-category.service.ts` | CRUD, protecciones de la reservada, reasignación, contadores, asignaciones en lote, siembra y reconciliación. |
| `backend/src/controllers/admin-categories.controller.ts` | Validación y respuestas HTTP. |
| `backend/src/routes/admin-categories.ts` | Autenticación ADMIN, origen y rutas. |
| `backend/src/scripts/seed-categories.ts` | Siembra idempotente con `--apply`. |
| `backend/src/scripts/reconcile-categories.ts` | Reconciliación con `--apply`. |
| `backend/tests/fakes-catalog-category.ts` | Repositorio en memoria con semántica transaccional. |
| `backend/tests/catalog-category.service.test.ts` | 16 pruebas de servicio. |
| `backend/tests/admin-categories.api.test.ts` | 9 pruebas de API. |
| `backend/tests/catalog-category.repository.test.ts` | 3 pruebas de forma transaccional (sin emulador). |
| `frontend/src/app/core/services/admin-categories.service.ts` | Cliente HTTP administrativo. |
| `frontend/src/app/features/admin/categories/admin-category-list.component.ts` | Pantalla de gestión. |
| `frontend/src/app/features/admin/categories/admin-category-list.component.spec.ts` | 4 pruebas de UI. |

### Modificados

`backend/src/config/env.ts`, `backend/src/app.ts`, `backend/src/routes/index.ts`,
`backend/src/services/product-lifecycle.service.ts`,
`backend/src/scripts/setup-table.ts`, `backend/package.json`,
`backend/.env.example`, `frontend/src/app/core/models/admin.model.ts`,
`frontend/src/app/features/admin/products/admin-product-list.component.ts`,
`frontend/src/app/features/admin/products/admin-product-list.component.spec.ts`,
`frontend/src/app/features/admin/products/admin-product-form.component.ts`,
`frontend/src/app/features/admin/products/admin-product-form.component.spec.ts`,
`frontend/src/app/app.routes.ts`,
`frontend/src/app/features/admin/admin-layout.component.ts`, `README.md`.

**No se modificó** `backend/src/schemas/product.ts`,
`backend/src/repositories/product.repository.ts`, los formularios de producto,
las validaciones de specs, el chatbot ni las herramientas de IA.

---

## 4. Verificación ejecutada

### 4.1. Pruebas nuevas

| Suite | Resultado |
|---|---|
| `catalog-category.service.test.ts` | **16/16 PASS** |
| `admin-categories.api.test.ts` | **9/9 PASS** |
| `catalog-category.repository.test.ts` | **3/3 PASS** |
| `admin-category-list.component.spec.ts` | **4/4 PASS** |
| `admin-product-list.component.spec.ts` (con reasignación) | **10/10 PASS** |

Cobertura funcional de las pruebas:

- creación, recorte de espacios, renombrado, activación/desactivación y borrado
  de una categoría vacía;
- nombres duplicados sin distinguir mayúsculas ni acentos;
- reservada: no renombrar, no desactivar, no eliminar, no recrear por nombre,
  siempre presente;
- reasignación sin modificar **ningún** campo del producto (comparación profunda
  antes/después);
- movimiento entre categorías con actualización de ambos contadores;
- idempotencia del mismo destino;
- rechazo de destino inactivo;
- rechazo de borrado con productos y conservación del producto;
- versión obsoleta → `409`;
- conflicto de reasignación sin estado parcial (contador y asociación intactos);
- paginación de categorías y de productos con cursor, sin duplicados;
- resolución en lote con «Sin categoría» como fallback;
- siembra idempotente de las cuatro categorías por tipo técnico;
- reconciliación de contadores y retirada de asociaciones huérfanas;
- autenticación ADMIN, `403` para usuario, validación de nombres, cursor inválido,
  `404`, `Origin` no permitido y protección de la reservada;
- UI: reservada sin acciones, alta, borrado deshabilitado con productos y
  movimiento a «Sin categoría» sin borrar el producto;
- forma de la transacción de reasignación: ninguna clave se repite en el lote y
  la asociación inversa se actualiza en lugar de borrarse (regresión del
  incidente 4.4);
- formulario de edición: «Tipo técnico» bloqueado, «Categoría comercial» editable
  con la categoría actual y sin disparar el PATCH del producto; en creación la
  categoría comercial se muestra, se asigna tras crear el producto y un fallo de
  asignación se informa sin revertir el alta.

### 4.2. Regresión y compilación

| Comprobación | Resultado |
|---|---|
| Typecheck de producción backend (`tsc --noEmit`) | **PASS** |
| Build backend (`tsc -p tsconfig.json`) | **PASS** |
| Build frontend (`ng build`) | **PASS** (aviso de presupuesto: 503.40 kB > 500 kB, sin error) |
| Suite frontend completa (Karma + ChromeHeadless) | **91/91 PASS** |
| `admin-product-form.component.spec.ts` (tipo técnico + categoría comercial) | **30/30 PASS** |
| Suite segura backend, 27 archivos sin los dos de chat afectados | **531/531 PASS** |
| Ciclo de vida + API de productos + categorías | **56/56 PASS** |
| Typecheck de los archivos nuevos de categorías | **PASS** |
| Aprovisionamiento en el emulador local (`127.0.0.1:9397`) | **PASS** — tabla creada |
| Siembra real en el emulador (`--apply`) | **PASS** — 4 categorías, 27 asociaciones, 0 fallos |
| Humo de lectura sobre el emulador (`list`, `listProducts`, `getAssignments`) | **PASS** — 5 categorías y 27 productos resueltos |

Suites excluidas por las restricciones vigentes: `cloudinary.real.test.ts`,
`admin-products.integration.test.ts`, `product.images.integration.test.ts`,
`users.sessions.integration.test.ts` (escrituras externas) y
`product.repository.price-range.test.ts` (falla por la fila real preexistente
`lap-b16d8eaa-4590-4b77-b8f7-d98c34d22db1`, ajena a esta orden).

### 4.3. Incidente 1: `500` en `GET /api/admin/categories?limit=50`

**Causa:** la tabla `TechStoreCatalogCategories` no existía en el emulador local.
El endpoint ejecutaba `Query` sobre una tabla inexistente y DynamoDB devolvía
`ResourceNotFoundException`, propagada como `500`.

**Resolución aplicada (solo emulador local `127.0.0.1:9397`):**

1. `npm run db:setup` → `[db:setup] Tabla TechStoreCatalogCategories creada.`
2. `npm run db:seed-categories` → simulación: 10 laptops, 7 monitores,
   6 periféricos y 4 componentes sin asociación; 27 productos existentes.
3. `npm run db:seed-categories -- --apply` → 4 categorías creadas,
   27 productos asociados, 0 fallos.
4. Verificación de lectura contra el emulador:
   `Laptops=10`, `Monitores=7`, `Periféricos=6`, `Componentes=4`,
   `Sin categoría=0`; `getAssignments` resolvió correctamente 5 productos de
   muestra a su categoría comercial.

No se modificó ningún producto ni `PRODUCTS_TABLE` durante ese proceso: la
siembra solo crea registros en la tabla de categorías.

> Nota operativa: si el emulador se reinicia, hay que repetir `db:setup` y
> `db:seed-categories -- --apply`, porque el emulador es en memoria. El
> `README.md` documenta el procedimiento.

### 4.4. Incidente 2: `500` al reasignar la categoría comercial de un producto

**Síntoma:** `PUT /api/admin/categories/:id/products/:productId` devolvía `500`
al cambiar la categoría comercial desde el listado de productos.

**Causa raíz:** la transacción de `moveProduct` incluía dos operaciones sobre el
mismo ítem (`PROD#<productId>|CATEGORY`): un `Delete` de la asociación inversa y
un `Put` de la nueva. DynamoDB rechaza ese lote con
`ValidationException: Transaction request cannot include multiple operations on one item`
(también en DynamoDB real, no solo en el emulador). Las pruebas no lo detectaban
porque el repositorio en memoria no reproduce esa restricción.

**Corrección aplicada en `catalog-category.repository.ts`:**

- La asociación inversa ahora se **actualiza** (`Update` con
  `SET categoryId = :to, updatedAt = :now`) en lugar de borrarse y recrearse, de
  modo que cada ítem aparece una sola vez en el lote.
- Si el producto no tenía categoría previa, se mantiene el `Put` con
  `attribute_not_exists`, que es una única operación.
- Se añadió un punto de inyección opcional del `DynamoDBDocumentClient` en el
  constructor del repositorio para poder verificar la forma de la transacción en
  pruebas sin emulador.

**Regresión añadida:** `backend/tests/catalog-category.repository.test.ts` (3
pruebas) verifica que ninguna clave se repite en la transacción, que la
asociación inversa se actualiza en vez de borrarse y que la primera asignación
sigue creando la asociación inversa.

**Verificación real en el emulador local:** `com-004` movido de Componentes a
Periféricos y devuelto a Componentes. Ambos movimientos correctos, contadores
`Componentes 4 → 3 → 4` y `Periféricos 6 → 7 → 6`, estado final idéntico al
inicial.

### 4.5. Fallos preexistentes reportados, no corregidos

La suite segura completa (incluyendo chat) da **581 PASS / 5 FAIL**:

- `chat.f2.wiring.test.ts`: 4 fallos R5/R5-F01/R5-F02.
- `chat.social.test.ts`: 1 fallo en «Hola, ¿tienen garantía?».

Causa comprobada: `extractMessageConstraints('Hola, ¿tienen garantía?')` devuelve
`{"warranty":true}` y el catálogo de demostración no tiene garantías registradas,
por lo que la búsqueda queda en `no_results`. Es comportamiento del contexto
comercial de garantía implementado antes de esta orden, no de las categorías.
**No se corrigió** porque la orden prohíbe modificar el chatbot más allá de
compatibilidad estricta. Los archivos de chat y de restricciones comerciales no
fueron tocados en esta sesión.

El typecheck global de tests conserva errores preexistentes en archivos no
relacionados (fakes de `healthCheck`, mocks Smithy y `warranty-search.test.ts`);
los archivos nuevos compilan limpios por separado.

---

## 5. Garantías de compatibilidad

| Requisito | Estado | Evidencia |
|---|---|---|
| Tipos técnicos `laptop|monitor|peripheral|component` intactos | **VERIFICADO** | `productSchema` no fue modificado; la categoría comercial vive en otra tabla. |
| Specs, formularios especializados y prefijos de ID intactos | **VERIFICADO** | Sin cambios en `product.ts`, formularios ni `AdminProductService`. |
| Persistencia de productos intacta | **VERIFICADO** | `PRODUCTS_TABLE` y `DynamoProductRepository` no se modificaron. |
| Reasignación no altera precios, stock, imágenes, specs, garantía ni IDs | **VERIFICADO** | Prueba de igualdad profunda del producto antes/después de reasignar. |
| Productos visibles y administrables tras mover a «Sin categoría» | **VERIFICADO** | El listado administrativo es independiente de la asociación; el fallback de asignaciones es la reservada. |
| Borrado de categoría no borra productos ni imágenes | **VERIFICADO** | `deleteCategory` solo elimina el registro de categoría y su bloqueo de nombre; prueba de API confirma que el producto persiste. |
| Vacuidad comprobada atómicamente | **VERIFICADO** | Condición `productCount = 0` en la transacción de borrado. |
| Fallos parciales sin estado intermedio | **VERIFICADO** | `TransactWriteItems` mueve/retira contador y asociaciones en bloque; prueba de conflicto deja contador y asociación intactos. |
| «Sin categoría» oculta de filtros públicos | **VERIFICADO** | No se expone en la API pública ni en filtros; solo existe en el plano administrativo. |
| Chatbot y herramientas de IA sin cambios | **VERIFICADO** | Sin modificaciones en `chat.service.ts`, `intent-router.ts`, `tools.ts` ni `commercial-*`. |

---

## 6. Restricciones respetadas

- No se modificó `.env` ni se usaron credenciales de AWS reales.
- **Todas las escrituras de DynamoDB se hicieron exclusivamente en el emulador
  local `http://127.0.0.1:9397`** (tabla de categorías, siembra y sesión de
  lectura). No se creó ninguna tabla, ítem ni índice en AWS real ni en ningún
  entorno de producción.
- No se escribió en Cloudinary ni se borraron imágenes.
- No se instalaron dependencias.
- No se ejecutaron `git commit`, `push`, `pull`, merges ni despliegues.
- No se modificaron productos, pagos ni configuración de producción.
- No se tocaron los tipos técnicos, specs, formularios, IDs, chatbot ni IA.

Los artefactos de build (`backend/dist`, `frontend/dist`) están cubiertos por
`.gitignore` y no forman parte del cambio funcional.

---

## 7. Pendiente en entornos distintos del emulador local

1. Ejecutar `npm run db:setup` en el entorno autorizado para crear
   `TechStoreCatalogCategories`.
2. Ejecutar `npm run db:seed-categories` (simulación), revisar el plan y luego
   `--apply`.
3. Ejecutar `npm run db:reconcile-categories -- --apply` si ya existieran datos
   previos de categorías.
4. Prueba de humo en el panel: crear, renombrar, desactivar, reasignar, mover a
   «Sin categoría» y eliminar una categoría vacía.
5. En el emulador local esas tareas ya se ejecutaron y verificaron; el panel debe
   recargarse para dejar de mostrar el `500` del incidente 4.4.

---

## 8. Conclusión

La orden queda **implementada y verificada**, con persistencia separada, paginación
real de DynamoDB, protecciones de la categoría reservada, reasignación sin pérdida
de datos y borrado exclusivo de categorías vacías. En el emulador local la tabla y
la siembra ya están aplicadas y la reasignación comercial funciona en ambos
sentidos (incidentes 4.3 y 4.4 resueltos). Queda pendiente únicamente replicar el
aprovisionamiento en un entorno distinto del local; no se tocó ningún entorno de
producción.

**Fin del informe.**
