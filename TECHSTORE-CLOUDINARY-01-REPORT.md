# TECHSTORE-CLOUDINARY-01 — Integración de Cloudinary con la gestión de imágenes de producto

> **Orden de referencia:** `TECHSTORE-CLOUDINARY-01`.
> **Fecha:** 2026-12-09.
> **Alcance:** backend (SDK oficial + servicio de almacenamiento + API ADMIN) y ajustes mínimos de frontend para reemplazo/galería.
> **Estado:** **IMPLEMENTADO Y VERIFICADO CON PRUEBAS SIMULADAS — INTEGRACIÓN REAL NO DETERMINABLE**.
> No se declara la integración como «plenamente operativa» porque no se ha ejecutado contra una cuenta real de Cloudinary.

---

## 1. Dictamen ejecutivo

Se añadió Cloudinary como proveedor remoto de imágenes detrás de la abstracción `MediaStorage` ya existente en F2.3. El backend elige el proveedor según las variables de entorno; si faltan credenciales conserva el almacenamiento local anterior sin cambios de comportamiento.

| Criterio | Clasificación |
|---|---|
| SDK oficial de Cloudinary instalado y encapsulado en un servicio | **DEMOSTRADO** |
| Credenciales solo en backend, validadas por entorno y `.env` ignorado por Git | **DEMOSTRADO** |
| Validación de contenido real, formatos JPEG/PNG/WebP, 5 MB y máximo 8 imágenes | **DEMOSTRADO** (suite existente + pruebas nuevas) |
| `public_id`, `secure_url` y versión de recurso persistidos en DynamoDB | **DEMOSTRADO** (unitario + integración con DynamoDB Local) |
| Asociación imagen-producto, lectura de galería y catálogo público | **DEMOSTRADO** |
| Añadir / reemplazar / retirar imágenes individuales con concurrencia optimista | **DEMOSTRADO** |
| Borrado lógico del producto sin borrar imágenes de Cloudinary | **DEMOSTRADO** |
| Errores de Cloudinary, red y respuestas incompletas → 502 sin contaminar la galería | **DEMOSTRADO** (simulado) |
| Autorización ADMIN en todos los endpoints de imágenes | **DEMOSTRADO** (401/403) |
| Compatibilidad con CRUD, catálogo, chatbot, filtros y F2.3 | **DEMOSTRADO** (221 pruebas backend + 18 frontend) |
| Subida/consulta/borrado contra una cuenta real de Cloudinary | **NO DETERMINABLE** (sin credenciales) |
| Integración declarada «plenamente operativa» | **NO DETERMINABLE** — no se declara |

---

## 2. Decisiones de diseño

1. **Servicio encapsulado.** Ni controladores ni rutas importan el SDK. Toda la interdependencia con Cloudinary vive en `backend/src/services/cloudinary-storage.ts`, que implementa la interfaz `MediaStorage` (`save`, `delete`, `exists`, `isOwnKey`).
2. **Selección de proveedor por composición.** `backend/src/services/image-storage.factory.ts` construye:
   - `LocalMediaStorage` si falta cualquiera de las tres variables.
   - `CompositeMediaStorage(local, cloudinary)` si están las tres. Las claves nuevas (`techstore/products/...`) se enrutan a Cloudinary; las claves locales heredadas (`products/...`) siguen resolviéndose en disco para lectura y borrado explícito. El backend continúa sirviendo `/media` para las imágenes antiguas.
3. **`storageKey` como identificador opaco del proveedor.**
   - Local: `products/<productId>/<imageId>.<ext>` (sin cambios F2.3).
   - Cloudinary: `techstore/products/<productId>/<imageId>` (el `public_id` remoto).
   - `secureUrl` es relativa en local y absoluta (`https://res.cloudinary.com/...`) en Cloudinary. El frontend ya devuelve intactas las URLs absolutas, por lo que no hizo falta reescribir la resolución de medios.
4. **`publicId` canónico y determinista.** Se usa `techstore/products/<productId>/<imageId>` como `public_id`, con `overwrite: false`, `unique_filename: false`, `use_filename: false` y `allowed_formats: ['jpg','jpeg','png','webp']`.
5. **Reemplazo sin mezclar metadatos.** Reemplazar una imagen genera un `imageId` nuevo, conserva `position` e `isPrimary` del elemento sustituido y elimina el recurso remoto anterior mediante una operación explícita de gestión de imágenes. Así no se reutiliza un `public_id` con metadatos (hash, dimensiones, formato) de otro archivo.
6. **Borrado del producto sigue siendo lógico.** `AdminProductService` no conoce el almacenamiento; eliminar un producto marca `isDeleted` y conserva la galería y los recursos remotos. Solo las operaciones explícitas `PUT .../images/:imageId` y `DELETE .../images/:imageId` destruyen recursos.
7. **Sin migración destructiva.** No se movieron ni borraron imágenes locales existentes. `CompositeMediaStorage` permite convivir con ellas.

---

## 3. Archivos añadidos y modificados

### Backend — añadidos

| Archivo | Propósito |
|---|---|
| `backend/src/services/cloudinary-storage.ts` | `CloudinaryMediaStorage`: subida por stream, borrado, existencia, validación de clave canónica y mapeo de errores a `AppError(502, UPSTREAM_ERROR)`. |
| `backend/src/services/image-storage.factory.ts` | Lectura de credenciales, `CompositeMediaStorage` y factoría por defecto. |
| `backend/tests/cloudinary-fake.ts` | Doble en memoria del SDK (sin red). |
| `backend/tests/cloudinary-storage.test.ts` | 11 pruebas del servicio, configuración y enrutado. |
| `backend/tests/cloudinary-images.test.ts` | 10 pruebas HTTP de la galería ADMIN sobre Cloudinary simulado. |
| `backend/tests/cloudinary.real.test.ts` | Prueba real opcional; se omite automáticamente sin credenciales. |

### Backend — modificados

| Archivo | Cambio |
|---|---|
| `backend/src/config/env.ts` | Variables opcionales `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` con `emptyToUndefined`. |
| `backend/src/services/media-storage.ts` | `StoredImageFile` amplía `publicId` y `resourceVersion`; `MediaStorage.isOwnKey` formaliza la comprobación de clave propia. |
| `backend/src/services/product-image.service.ts` | Persiste `publicId`/`resourceVersion`; limpieza segura vía `storage.isOwnKey`; nuevo método `replace`. |
| `backend/src/controllers/product-images.controller.ts` | Acción `replace` (`PUT /:id/images/:imageId`). |
| `backend/src/routes/admin-products.ts` | Ruta `PUT /:id/images/:imageId` con multer. |
| `backend/src/app.ts` | Uso de `createDefaultMediaStorage()`; `/media` solo si hay raíz local. |
| `backend/.env.example` | Documentación de las tres variables, vacías por defecto. |
| `backend/package.json` / `package-lock.json` | Dependencia oficial `cloudinary@2.11.0`. |
| `backend/tests/product.images.integration.test.ts` | Nueva prueba I6 de persistencia íntegra de una imagen Cloudinary en DynamoDB Local. |

### Frontend — modificados

| Archivo | Cambio |
|---|---|
| `frontend/src/app/core/services/admin-product-images.service.ts` | Método `replace` (multipart `image`, `PUT`). |
| `frontend/src/app/features/admin/products/admin-product-images.component.ts` | Acción «Reemplazar» con confirmación, bloqueo de edición si el producto está eliminado y aviso de proveedor remoto. |
| `frontend/src/app/core/models/admin.model.ts` | `resourceVersion` opcional en `AdminProductImage`. |

No se modificaron estructuras de categorías/especificaciones, el catálogo de 24 productos ni las galerías heredadas.

---

## 4. Seguridad de credenciales

- Las tres variables se leen **solo en el backend** (`backend/src/config/env.ts` + `image-storage.factory.ts`).
- El **API Secret** nunca se serializa: no aparece en respuestas, ni en logs, ni en mensajes de error. Los fallos de Cloudinary se traducen a mensajes genéricos `UPSTREAM_ERROR`.
- El frontend no tiene ninguna referencia a `CLOUDINARY_*`; el navegador solo recibe `secureUrl` y metadatos públicos.
- `backend/.env` está ignorado por Git:
  ```
  git check-ignore -v backend/.env
  .gitignore:9:.env	backend/.env
  ```
- En `.env` las tres variables quedaron **vacías** (sin credenciales inventadas). En `.env.example` también están vacías y documentadas.
- `npm install cloudinary` informó **0 vulnerabilidades** en la auditoría de instalación.

---

## 5. Modelo persistido

Cada elemento de `product.images` mantiene el contrato F2.3 y añade metadatos remotos:

```jsonc
{
  "imageId": "img-…",
  "publicId": "techstore/products/lap-001/img-…",
  "secureUrl": "https://res.cloudinary.com/<cloud>/image/upload/v…/techstore/products/lap-001/img-…",
  "storageKey": "techstore/products/lap-001/img-…",
  "resourceVersion": 1734567890,
  "format": "png",
  "mimeType": "image/png",
  "width": 800,
  "height": 600,
  "sizeBytes": 45678,
  "bytes": 45678,
  "sha256": "…",
  "isPrimary": true,
  "position": 0
}
```

- La proyección pública (`toProductImageView`) sigue ocultando `storageKey`, `sha256`, `sizeBytes`, `mimeType` y `resourceVersion`.
- La proyección administrativa conserva los metadatos internos para la galería.
- Las imágenes locales heredadas siguen siendo válidas: `storageKey` local, `secureUrl` `/media/...`, sin `resourceVersion`.

---

## 6. Comportamiento CRUD

| Operación | Endpoint | Comportamiento con Cloudinary |
|---|---|---|
| Crear/asociar imagen | `POST /api/admin/products/:id/images` | Valida contenido y límites → sube a Cloudinary → persiste `public_id`/`secure_url` en la galería con `expectedVersion`. |
| Leer galería | `GET /api/admin/products/:id/images` | Devuelve las imágenes con `secureUrl` absoluta; funciona también para productos eliminados lógicamente (solo lectura). |
| Establecer principal | `PATCH /api/admin/products/:id/images/:imageId/primary` | Solo modifica metadatos en DynamoDB; no toca Cloudinary. |
| Reemplazar | `PUT /api/admin/products/:id/images/:imageId` | Sube una nueva imagen, conserva posición/principal, actualiza la galería con `expectedVersion` y destruye el recurso anterior si ya no está referenciado. |
| Retirar imagen | `DELETE /api/admin/products/:id/images/:imageId` | Retira la imagen de la galería y destruye explícitamente el recurso remoto; informa por separado `file.status` (`deleted`, `already-absent`, `preserved`, `delete-failed`). |
| Eliminar producto | `DELETE /api/admin/products/:id` | **Borrado lógico**. No se invoca Cloudinary; las imágenes y sus recursos se conservan. |

La concurrencia optimista se mantiene: toda escritura de galería usa `expectedVersion` y la versión leída del producto; un conflicto devuelve `409 CONFLICT`.

---

## 7. Pruebas

### 7.1 Comandos ejecutados

```text
backend:  npm run typecheck     → OK
backend:  npm run build         → OK
backend:  npm test              → 20 archivos OK + 1 omitido; 221 pruebas OK + 1 omitida
frontend: npx ng build          → OK
frontend: npx ng test --watch=false → 18/18 OK
```

La prueba omitida es `tests/cloudinary.real.test.ts`, que solo se activa con credenciales reales. No se ejecutó ninguna llamada de red a Cloudinary.

### 7.2 Pruebas simuladas (sin red)

`backend/tests/cloudinary-storage.test.ts` (11):

- Configuración del SDK oficial con `cloud_name`, `api_key`, `api_secret` y `secure: true`.
- Subida con `folder`/`public_id` canónicos y datos binarios correctos.
- Respuesta de subida incompleta → 502.
- Fallo de red en subida → 502.
- `destroy`: `ok` → `deleted`, `not found` → `already-absent`, estado desconocido → 502.
- Fallo de red en borrado → 502.
- `exists`: presente, 404 y error de red.
- `isOwnKey` acepta solo la clave canónica del producto/imagen.
- Configuración: exige las tres credenciales; sin ellas mantiene local.
- Enrutado compuesto: claves locales al disco, claves Cloudinary al proveedor remoto.

`backend/tests/cloudinary-images.test.ts` (10):

- 401 sin sesión y 403 con rol `USER`; Cloudinary no recibe ninguna subida.
- Subida + asociación + lectura de galería con `secureUrl` remota.
- Reemplazo: nuevo `imageId`, posición/principal preservadas, recurso anterior destruido.
- Retirada: galería actualizada y recurso remoto destruido.
- Borrado lógico del producto: la galería y el recurso remoto se conservan.
- Contenido inválido y archivo > 5 MB rechazados sin subir.
- Límite de 8 imágenes (la novena → `409`).
- Fallo de Cloudinary → 502 sin asociación.
- Respuesta incompleta → 502 sin asociación.
- Conflicto de versión → 409 y limpieza del recurso recién subido.

### 7.3 Integridad DynamoDB (DynamoDB Local aislado)

`backend/tests/product.images.integration.test.ts` → prueba **I6** contra `TechStoreProductsF23R1Test` (creada y eliminada por la propia suite; nunca la tabla comercial):

- Persiste una imagen con `storageKey` `techstore/products/...`, `secureUrl` HTTPS de Cloudinary y `resourceVersion`.
- Recarga con lectura fuerte y verifica el round-trip completo.
- La prueba solo se ejecuta contra DynamoDB Local (`127.0.0.1`/`localhost`).

### 7.4 Compatibilidad existente

La suite completa del backend (221 pruebas) cubre CRUD administrativo, autenticación ADMIN, concurrencia optimista, catálogo público, filtros/búsquedas, exclusión de productos eliminados, herramientas del chatbot y toda la suite F2.3/F2.3-R1. El frontend compila y sus 18 pruebas pasan.

### 7.5 Prueba real (pendiente)

`backend/tests/cloudinary.real.test.ts` se omite si falta cualquiera de `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` o `CLOUDINARY_API_SECRET`. Cuando existan credenciales:

1. Sube un PNG real.
2. Comprueba `secure_url`, `public_id` y que el API Secret no aparece en la URL.
3. Verifica existencia en Cloudinary.
4. Destruye el recurso y confirma que deja de existir.

Incluye limpieza defensiva del recurso si una aserción falla después de la subida.

---

## 8. Matriz requisito → evidencia

| Requisito | Evidencia | Clasificación |
|---|---|---|
| SDK oficial | `cloudinary@2.11.0`, importado solo en `cloudinary-storage.ts` | DEMOSTRADO |
| Credenciales por entorno | `env.ts`, `.env.example`, prueba de configuración | DEMOSTRADO |
| API Secret nunca al frontend/logs/respuestas | ausencia de `CLOUDINARY_*` en frontend; errores genéricos; prueba real comprueba que no aparece en URL | DEMOSTRADO (simulado) |
| `.env` ignorado | `git check-ignore` | DEMOSTRADO |
| Validación de contenido real | `detectImage` + pruebas de contenido inválido y tamaño | DEMOSTRADO |
| JPEG/PNG/WebP, 5 MB, 8 imágenes | validación existente + `allowed_formats` + pruebas de límite | DEMOSTRADO |
| `public_id` y `secure_url` persistidos | pruebas unitarias + integración DynamoDB I6 | DEMOSTRADO |
| Asociación producto-imagen | `product.images` + `cloudinaryPublicIdFor` + pruebas HTTP | DEMOSTRADO |
| Lectura en galería ADMIN y catálogo público | pruebas HTTP + proyecciones `toAdminProductView`/`toProductView` | DEMOSTRADO |
| Añadir/reemplazar/retirar individualmente | pruebas HTTP de los tres flujos | DEMOSTRADO |
| Concurrencia optimista | `expectedVersion` en servicio + prueba de conflicto 409 | DEMOSTRADO |
| Borrado lógico sin borrar imágenes | prueba de `DELETE /api/admin/products/:id` + `api.destroyed` vacío | DEMOSTRADO |
| Servicio encapsulado | controladores sin SDK; `MediaStorage` | DEMOSTRADO |
| Catálogo/chat/CRUD/auth intactos | suite completa 221 + frontend 18 | DEMOSTRADO |
| Errores de Cloudinary/red/respuestas incompletas | pruebas simuladas 502 | DEMOSTRADO |
| Prueba real con cuenta Cloudinary | sin credenciales | **NO DETERMINABLE** |

---

## 9. Limitaciones y riesgos conocidos

- **R-01 — Prueba real pendiente.** Las opciones concretas de la API (`folder`, `public_id`, `allowed_formats`, `overwrite`, `invalidate`) están validadas solo con un doble del SDK. La compatibilidad exacta con la cuenta/plan de Cloudinary del Director es **NO DETERMINABLE** hasta ejecutar `cloudinary.real.test.ts` y una prueba manual.
- **R-02 — Configuración parcial.** Si solo se define una o dos variables, el backend cae silenciosamente a almacenamiento local. Se documenta como comportamiento intencional (todo o nada); se recomienda definir las tres o ninguna.
- **R-03 — Claves heredadas.** Reemplazar o retirar explícitamente una imagen local antigua sigue borrando su archivo local, como en F2.3. No hay migración automática ni borrado masivo.
- **R-04 — Resultado ambiguo de DynamoDB.** Si la subida a Cloudinary tiene éxito pero la escritura en DynamoDB queda en estado desconocido, el recurso remoto puede quedar huérfano. Se registra `[media-integrity] outcome-unknown`; no existe recolector automático. Es la misma semántica conservadora de F2.3.
- **R-05 — Detección de claves compartidas.** `sharesStorageKey` normaliza a minúsculas por compatibilidad con Windows. Los `public_id` de Cloudinary distinguen mayúsculas, pero los identificadores generados son siempre minúsculas, por lo que el efecto práctico es nulo y, en todo caso, conservador (nunca borra de más).
- **R-06 — `exists` usa Admin API.** No está en la ruta crítica de la galería; si se usara masivamente podría consumir cuota de administración.

---

## 10. Qué falta para la prueba real

1. El Director aporta `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` en `backend/.env` (nunca en el repositorio ni en el frontend).
2. Reiniciar el backend y confirmar que las subidas nuevas devuelven `secure_url` de `res.cloudinary.com`.
3. Ejecutar `npx vitest run tests/cloudinary.real.test.ts` desde `backend/`.
4. Prueba manual ADMIN: subir JPG/PNG/WebP, ver la imagen en listado/detalle/galería, reemplazarla, retirarla y comprobar en la consola de Cloudinary que el recurso se destruye solo en la retirada/reemplazo.
5. Eliminar lógicamente un producto y verificar que sus recursos remotos siguen existiendo.
6. Revisar que el API Secret no aparece en respuestas de red, bundles del frontend, logs ni en este informe.

Hasta completar esos pasos, la integración queda **preparada y probada de forma simulada**, no declarada operativa.

---

## 11. Prohibiciones respetadas

- No se modificó el catálogo real de 24 productos.
- No se ejecutaron migraciones destructivas.
- No se borraron imágenes locales existentes.
- No se inventaron credenciales ni se escribieron valores reales en `.env`.
- No se publicó ni desplegó nada.
- No se hicieron commits ni cambios de Git.
- No se alteraron estructuras de categorías/especificaciones.
- F2.3 y F2.3-R1 permanecen **NO CERRADAS**; este trabajo no las cierra.

---

## 12. Conclusión

La integración de Cloudinary está implementada de forma encapsulada, segura y compatible con la gestión de imágenes F2.3 y el CRUD administrativo existente. Todo el comportamiento simulable está **DEMOSTRADO** con 221 pruebas de backend, 18 de frontend y compilación completa. La validación contra una cuenta real de Cloudinary y la declaración de «plenamente operativa» quedan **NO DETERMINABLES** hasta que el Director aporte credenciales y se ejecute la prueba real descrita.
