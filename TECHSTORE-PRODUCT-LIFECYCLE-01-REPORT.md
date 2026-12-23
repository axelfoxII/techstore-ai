# TECHSTORE-PRODUCT-LIFECYCLE-01 — Informe de implementación

**Estado:** implementado y validado en local. **No constituye aceptación**: la
decisión de cierre corresponde al Director.

**Fecha:** 2026-12-13

**Alcance autorizado:** reactivación de productos inactivos, administración de la
galería de productos inactivos, eliminación definitiva (solo inactivos) con
confirmación por ID exacto, purga reintentable e idempotente, protección de
archivos compartidos, inclusión de productos activos con stock cero en búsquedas
genéricas del chatbot, pruebas y documentación.

---

## 1. Resumen de decisiones

| Tema | Decisión implementada |
|---|---|
| Estado inactivo | Se reutiliza `isDeleted` como baja lógica reversible. |
| Reactivación | `POST /api/admin/products/:id/reactivate` restaura `isDeleted=false`, conserva ID, datos, stock e imágenes. |
| Baja lógica | `DELETE /api/admin/products/:id` se mantiene como “desactivar”. |
| Eliminación definitiva | `DELETE /api/admin/products/:id/permanent`, solo sobre inactivos y con `confirmation === id`. |
| Purga | Reclamo con `purgeState='purging'`, borrado idempotente de archivos, borrado condicional de la fila. |
| Fallo parcial | La fila se conserva con `purgeState='failed'`, `purgeError` y una nueva versión para reintentar. |
| Archivos compartidos | Antes de borrar se buscan referencias `storageKey` en otros productos (incluidos inactivos). Si existe otra referencia, el archivo se preserva. |
| Galería de inactivos | Se permite leer y escribir; solo se bloquea durante una purga en curso o fallida. |
| Stock cero | Las búsquedas genéricas dejan de forzar `inStockOnly=true`; los productos activos agotados se devuelven con `inStock=false`. |
| Concurrencia | Todas las mutaciones conservan `expectedVersion` y responden `409 CONFLICT` ante desfase. |
| Autorización | Todos los endpoints nuevos exigen sesión y rol `ADMIN`. |

No se añadieron tablas, índices, dependencias ni cambios de arquitectura.

---

## 2. Backend

### 2.1 Esquema

`backend/src/schemas/product.ts`

- Nuevos metadatos internos opcionales: `purgeState` (`purging` | `failed`),
  `purgeRequestedAt`, `purgeRequestedBy`, `purgeError`.
- Nuevos contratos:
  - `productReactivateSchema`: `{ expectedVersion }`.
  - `productPurgeSchema`: `{ expectedVersion, confirmation }`.
- Nuevos resultados de purga: `ProductPurgeFileResult` y `ProductPurgeResult`.
- La proyección administrativa expone los metadatos de purga; la comercial no.

### 2.2 Repositorio

`backend/src/repositories/product.repository.ts`

- `restore(id, options)`: solo si el producto existe, está inactivo, la versión
  coincide y no tiene purga en curso/fallida.
- `claimPurge(id, options)`: solo si está inactivo; admite reintento si
  `purgeState='failed'` o si el *lease* de `purging` caducó.
- `markPurgeFailed(id, options)`: pasa a `failed` conservando la fila.
- `hardDelete(id, options)`: borra solo si sigue en `purging` y la versión
  reclamada no cambió.
- `findStorageKeyReferences(storageKeys, excludeProductId)`: scan paginado que
  devuelve las referencias a las claves indicadas en otros productos.
- `normalizeStorageKey`: comparación conservadora (barras y mayúsculas).
- Las escrituras de datos e imágenes quedan bloqueadas si existe `purgeState`.

### 2.3 Servicio de ciclo de vida

`backend/src/services/product-lifecycle.service.ts`

- `reactivate`: valida existencia, versión, inactividad y ausencia de purga.
- `purge`:
  1. Valida existencia, versión, inactividad y confirmación exacta.
  2. Rechaza una purga activa (lease de 5 minutos).
  3. Reclama la fila (`purging`, nueva versión).
  4. Busca referencias de archivos en otros productos.
  5. Borra solo archivos propios y no compartidos.
  6. Si algún borrado falla, marca `failed` y responde `502 UPSTREAM_ERROR`
     dejando la fila para reintento.
  7. Si todo fue bien, ejecuta `hardDelete` condicional y responde
     `{ purged: true, state: 'completed', files }`.

La operación es reintentable: los archivos ya ausentes devuelven
`already-absent`; los compartidos se informan como `preserved`.

### 2.4 Rutas y controlador

- `POST /api/admin/products/:id/reactivate` → `200 AdminProduct`.
- `DELETE /api/admin/products/:id/permanent` → `200 ProductPurgeResult`.
- Errores:
  - `400 VALIDATION_ERROR` (`CONFIRMATION_MISMATCH`).
  - `403` sin rol ADMIN.
  - `404` producto inexistente.
  - `409 CONFLICT` (`ALREADY_ACTIVE`, `PRODUCT_ACTIVE`, `VERSION_CONFLICT`,
    `PURGE_IN_PROGRESS`, `PURGE_CONFLICT`).
  - `502 UPSTREAM_ERROR` con la fila conservada y `purgeState='failed'`.

### 2.5 Galería

`backend/src/services/product-image.service.ts`

- Se eliminó el rechazo `409` por `isDeleted`.
- La galería de un producto inactivo ahora es editable.
- Se añadió bloqueo si `purgeState` existe.
- `updateImages` también condiciona a `attribute_not_exists(purgeState)`.

### 2.6 Chatbot y stock cero

`backend/src/services/commercial-constraints.ts`, `backend/src/ai/tools.ts`,
`backend/src/services/chat.service.ts`, `backend/src/schemas/tools.ts`

- `enforceSearchArgs` usa `inStockOnly: false` por defecto.
- Se eliminó la violación de validación por `stock <= 0`.
- Las alternativas relajadas también incluyen agotados.
- Se actualizaron descripciones y prompt del sistema.
- El estado comercial sigue dependiendo de `isDeleted` mediante el scope
  comercial del repositorio; el stock solo se informa en la tarjeta/mensaje.

> Los informes históricos T23/T24 y `TECHSTORE-CLOUDINARY-01-REPORT.md`
> describen el comportamiento anterior (stock positivo forzado y galería de
> inactivos en solo lectura). Este informe lo sustituye para el estado actual.

---

## 3. Frontend

### 3.1 Modelo y servicio

- `AdminProduct` incluye los metadatos de purga.
- Nuevos tipos `PurgeFileResult` y `ProductPurgeResult`.
- `AdminProductsService` añade:
  - `reactivate(id, expectedVersion)`.
  - `permanentDelete(id, expectedVersion, confirmation)`.

### 3.2 Listado administrativo

`admin-product-list.component.ts`

- Productos activos: “Editar” y “Desactivar”.
- Productos inactivos: “Reactivar” y “Eliminar definitivamente”.
- Badges “Purga en curso” y “Purga fallida”.
- Diálogo de eliminación definitiva:
  - Explica que es irreversible.
  - Exige escribir el ID exacto.
  - El botón de confirmación permanece deshabilitado hasta que coincida.
  - Permite reintentar si la purga anterior falló.

### 3.3 Galería

`admin-product-images.component.ts`

- `readOnly` ahora depende de `purgeState`, no de `isDeleted`.
- Producto inactivo: banner informativo y controles habilitados.
- Purga en curso/fallida: banner de bloqueo y controles deshabilitados.

---

## 4. Pruebas añadidas o actualizadas

- `backend/tests/admin-product-lifecycle.test.ts` (nuevo, 9 pruebas):
  - Reactivación conserva datos, stock y galería.
  - Rechazo de reactivación de producto activo.
  - Rechazo por versión obsoleta.
  - Rechazo de purga de producto activo.
  - Confirmación por ID exacto.
  - Purga completa con borrado de archivos propios.
  - Preservación de archivo compartido.
  - Fallo parcial + reintento + bloqueo de reactivación.
  - Autorización ADMIN/USER/anónimo.
- `backend/tests/admin-products.api.test.ts`: migrado de IDs manuales
  `lap-900` a IDs UUID generados por el backend.
- `backend/tests/product.images.test.ts`: la prueba de soft delete ahora exige
  galería editable para inactivos.
- `backend/tests/tools.test.ts`, `commercial-validation.test.ts`,
  `chat.service.test.ts`, `api.test.ts`: expectativas actualizadas para incluir
  `lap-008` (activo, stock 0).
- `frontend/src/app/features/admin/products/admin-product-list.component.spec.ts`:
  reactivación, confirmación por ID exacto y refresco de versión tras un fallo
  de purga para permitir el reintento.
- `frontend/src/app/features/admin/products/admin-product-images.component.spec.ts`
  (nuevo): galería editable en inactivos y bloqueada durante purga fallida.

---

## 5. Validación ejecutada

### 5.1 Backend

```powershell
cd backend
npm run typecheck
npm run build
npx vitest run --reporter=dot --exclude tests/cloudinary.real.test.ts --exclude tests/admin-products.integration.test.ts --exclude tests/product.images.integration.test.ts --exclude tests/users.sessions.integration.test.ts --exclude tests/product.repository.price-range.test.ts
```

Resultado:

- `tsc --noEmit`: **sin errores**.
- `tsc -p tsconfig.json`: **sin errores**.
- Vitest: **481/481 pruebas aprobadas** en 23 archivos.
- Suite específica `tests/admin-product-lifecycle.test.ts`: **9/9**.

### 5.2 Frontend

```powershell
cd frontend
npm run build
npx ng test --watch=false --browsers=ChromeHeadless
```

Resultado:

- `ng build`: **correcto**.
- Karma/ChromeHeadless: **65/65 pruebas aprobadas**.

### 5.3 Suites no ejecutadas

Por indicación de seguridad se evitaron las suites que dependen de recursos
reales o de datos de trabajo:

- `tests/cloudinary.real.test.ts`
- `tests/admin-products.integration.test.ts`
- `tests/product.images.integration.test.ts`
- `tests/users.sessions.integration.test.ts`
- `tests/product.repository.price-range.test.ts` (ver incidencia).

---

## 6. Incidencias y límites

### 6.1 Pruebas administrativas desactualizadas (corregido)

La línea base mostraba 9 fallos en `admin-products.api.test.ts` porque las
pruebas seguían enviando `id` manual mientras el backend ya genera UUID. Se
migraron a capturar el ID devuelto por el backend.

### 6.2 Datos preexistentes en DynamoDB Local (no modificados)

`product.repository.price-range.test.ts` falla porque la tabla local contiene un
producto adicional dentro del rango 500–1000:

- `lap-b16d8eaa-4590-4b77-b8f7-d98c34d22db1`
- Nombre: `Lenovo IdeaPad Gaming 3`
- `createdAt`: `2026-12-13T05:39:02.358Z`
- `createdBy`: `usr-3a511cca-3ca9-4719-a75c-f3ebef8e75b6`
- `isDeleted`: `false`

Se inspeccionó en modo lectura y **no se modificó ni eliminó**. El fallo es de
datos de entorno, no del código de ciclo de vida. Requiere decisión del Director
sobre si se limpia el entorno local o se hace la prueba tolerante a datos
adicionales.

### 6.3 Fuera de alcance / no ejecutado

- No se desplegó nada.
- No se ejecutaron purgas reales ni borrados en Cloudinary de producción.
- No se modificaron `.env`, credenciales ni secretos.
- No se hicieron operaciones Git.
- No se añadieron tablas, índices ni dependencias.
- El script `verify:commercial` se actualizó al nuevo comportamiento de stock,
  pero no se ejecutó contra DynamoDB Local porque la tabla contiene el producto
  adicional descrito en 6.2; las mismas reglas quedan cubiertas por Vitest.

---

## 7. Clasificación de entrega

| Elemento | Clasificación |
|---|---|
| Reactivación backend/frontend | **DEMOSTRADO** |
| Eliminación definitiva solo inactivos | **DEMOSTRADO** |
| Confirmación por ID exacto | **DEMOSTRADO** |
| Purga idempotente y reintentable | **DEMOSTRADO** |
| Protección de archivos compartidos | **DEMOSTRADO** |
| Galería editable en inactivos | **DEMOSTRADO** |
| Stock cero en búsquedas genéricas | **DEMOSTRADO** |
| Typecheck y build backend | **DEMOSTRADO** |
| Build y pruebas frontend | **DEMOSTRADO** |
| Suite DynamoDB Local de rango de precios | **REPORTADO** (datos preexistentes) |
| Pruebas contra Cloudinary real / integraciones reales | **NO EJECUTADO** por seguridad |
| Aceptación final | **PENDIENTE DE DECISIÓN DEL DIRECTOR** |
