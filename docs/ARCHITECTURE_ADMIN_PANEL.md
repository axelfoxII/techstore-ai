# TechStore AI — Arquitectura del Panel Administrativo

> **Estado del documento:** referencia del panel administrativo implementado y de las verificaciones reportadas por `TECHSTORE-ADMIN-CHAT-03`.
> **Versión:** 1.0 (primera emisión documental).
> **Fecha:** 9 de diciembre de 2026.
> **Relación con otros documentos:** complementa `docs/ARCHITECTURE.md` §3.13, §7.3 y §12–§14. En caso de discrepancia, prevalece `docs/ARCHITECTURE.md` como documento arquitectónico principal.
> **Naturaleza de la evidencia:** las pruebas, cifras y recorridos citados provienen del informe del ejecutor de ADMIN-CHAT-03. **No** constituyen una auditoría independiente y **no** cierran F2.3, F2.3-R1 ni ADMIN-02.
> **Ámbito:** documentación. No autoriza despliegue, migraciones ni cambios de código.

### Registro de cambios

| Versión | Fecha | Cambio |
|---|---|---|
| 1.0 | 2026-12-09 | Primera emisión: autenticación, API administrativa, CRUD, baja lógica, versionado, búsqueda, galería Cloudinary, borradores locales, login y estado de verificación. |

---

## 1. Objetivo y alcance

El panel administrativo permite a un usuario con rol `ADMIN` gestionar el catálogo que consumen el sitio público y el chatbot. Este documento describe:

- la protección de rutas y la autenticación existente;
- el contrato de la API administrativa;
- las invariantes de CREATE, READ, UPDATE y DELETE;
- el control de versiones y los conflictos de concurrencia;
- la búsqueda server-side y la paginación por cursor;
- la gestión de imágenes con Cloudinary y la compatibilidad local;
- los borradores de alta y edición en `localStorage`;
- la experiencia de login («Recuérdame» y visibilidad de contraseña);
- el estado de verificación y las limitaciones conocidas.

**Fuera de alcance de este documento:** F2.4, pagos, carrito, pedidos, MFA, registro público, analítica y cualquier funcionalidad no implementada.

---

## 2. Visión de componentes

```mermaid
flowchart LR
    subgraph Navegador["Navegador (Angular 20 standalone)"]
        LOGIN["Login ADMIN"]
        GUARD["adminGuard"]
        LIST["Listado + búsqueda"]
        FORM["Alta / edición + borradores"]
        GAL["Galería del producto"]
        DRAFT[("localStorage<br/>borradores y correo recordado")]
        LOGIN --> GUARD
        GUARD --> LIST
        GUARD --> FORM
        GUARD --> GAL
        FORM --> DRAFT
        LOGIN --> DRAFT
    end

    subgraph Backend["Backend (Node.js 24 + Express)"]
        AUTH["/api/auth"]
        ADMIN["/api/admin/products"]
        IMAGES["/api/admin/products/:id/images"]
        SVC["AdminProductService<br/>ProductImageService"]
        REPO["DynamoProductRepository"]
        MEDIA["CompositeMediaStorage"]
    end

    subgraph Datos["Datos y medios"]
        DDB[("DynamoDB Local 3.3.2<br/>Docker Desktop")]
        CLOUD[("Cloudinary<br/>techstore/products/...")]
        LOCAL[("MEDIA_DIR local<br/>imágenes heredadas")]
    end

    LIST -->|"GET con q, category, cursor"| ADMIN
    FORM -->|"POST / PATCH / DELETE + expectedVersion"| ADMIN
    GAL -->|"multipart: subir / reemplazar / retirar"| IMAGES
    LOGIN -->|"login / logout / me"| AUTH
    ADMIN --> SVC
    IMAGES --> SVC
    SVC --> REPO
    SVC --> MEDIA
    REPO --> DDB
    MEDIA --> CLOUD
    MEDIA --> LOCAL
```

**Regla estructural:** el navegador nunca accede a DynamoDB ni a Cloudinary. Toda operación pasa por el backend, que custodia las credenciales y aplica autenticación, autorización, validación y versionado.

### 2.1 Stack implicado

| Capa | Tecnología | Estado |
|---|---|---|
| Frontend | Angular 20 standalone + Tailwind CSS 4 | Implementado |
| Backend | Node.js 24 + Express + TypeScript estricto | Implementado |
| Validación | Zod | Implementado |
| Base de datos | DynamoDB Local 3.3.2 en Docker Desktop (`127.0.0.1:9397`) | Implementado en local |
| SDK AWS | AWS SDK for JavaScript v3 | Implementado |
| Imágenes | Cloudinary SDK + almacenamiento local heredado | Implementado |
| Identidad | Sesiones opacas en DynamoDB + Argon2id | Implementado |

> **Nota de infraestructura:** el entorno verificado usa **DynamoDB Local**, no LocalStack. AWS Emulator queda como referencia histórica (T02/T04-B). Ver §11.2.

---

## 3. Autenticación y protección de rutas

### 3.1 Frontend

- `adminGuard` (`frontend/src/app/core/guards/admin-auth.guard.ts`) protege el árbol `/admin`.
- `AdminAuthService.ensureSession()` consulta `GET /api/auth/me`; el guard exige además `auth.isAdmin()` (rol `ADMIN`) para continuar.
- Rutas protegidas: `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit`, `/admin/products/:id/images`.
- El login redirige a `returnUrl` solo si empieza por `/admin`; en caso contrario va a `/admin/products`.

### 3.2 Backend

Todas las rutas de `/api/admin/products` aplican, en este orden:

1. `createOriginGuard(allowedOrigin)` — validación de `Origin`/`Referer` en mutaciones.
2. `createAuthenticate(authService)` — sesión opaca válida.
3. `authorize('ADMIN')` — rol obligatorio.

Además:

- Cookie de sesión `HttpOnly`, `SameSite=Lax`, `Secure` configurable y TTL validado en código.
- `Cache-Control: no-store` en `/api/auth` y `/api/admin`.
- Errores genéricos para credenciales inválidas; throttle local de login.
- El modelo de autenticación **no se modificó** en ADMIN-CHAT-03.

---

## 4. API administrativa

### 4.1 Productos

| Método | Ruta | Contrato relevante |
|---|---|---|
| GET | `/api/admin/products` | `q` (1–80), `category`, `minPrice`, `maxPrice`, `includeDeleted`, `limit` (1–50, por defecto 20), `cursor` opaco. |
| POST | `/api/admin/products` | Alta con `id`, `category`, `name`, `brand`, `price`, `currency?`, `stock`, `description`, `keywords`, `specs`, `imageUrl?`. |
| GET | `/api/admin/products/:id` | Detalle administrativo con `version`, auditoría y galería. |
| PATCH | `/api/admin/products/:id` | `expectedVersion` obligatorio + campos editables (`name`, `brand`, `price`, `stock`, `description`, `keywords`, `imageUrl`). |
| DELETE | `/api/admin/products/:id` | `expectedVersion` obligatorio; baja lógica (“desactivar”). |
| POST | `/api/admin/products/:id/reactivate` | `expectedVersion` obligatorio; reactiva un producto inactivo sin purga pendiente. |
| DELETE | `/api/admin/products/:id/permanent` | `expectedVersion` + `confirmation` igual al ID exacto; eliminación definitiva solo de inactivos. |

**Campos inmutables:** `id`, `category` y `specs` se fijan en el alta. `currency` por defecto `USD`.

### 4.2 Imágenes

| Método | Ruta | Contrato |
|---|---|---|
| GET | `/api/admin/products/:id/images` | `{ productId, count, images }` ordenado por posición. |
| POST | `/api/admin/products/:id/images` | Multipart, campo `image`; máximo 8 por producto. |
| PUT | `/api/admin/products/:id/images/:imageId` | Reemplazo con nuevo `imageId`, conservando posición y principalidad. |
| PATCH | `/api/admin/products/:id/images/:imageId/primary` | Una única imagen principal. |
| DELETE | `/api/admin/products/:id/images/:imageId` | `200` con `galleryRemoved: true`, `removedImageId` y resultado físico `file` (contrato F2.3-R1). |

### 4.3 Categorías comerciales

Persistidas en `CATALOG_CATEGORIES_TABLE`, nunca en `PRODUCTS_TABLE`. La
categoría técnica del producto no se modifica.

| Método | Ruta | Contrato |
|---|---|---|
| GET | `/api/admin/categories` | Lista paginada con «Sin categoría» y `productCount`. |
| POST | `/api/admin/categories` | `{ name }`; nombre único sin distinguir mayúsculas ni acentos. |
| GET | `/api/admin/categories/:id` | Detalle con `version`. |
| PATCH | `/api/admin/categories/:id` | `{ name?, isActive?, expectedVersion }`. |
| DELETE | `/api/admin/categories/:id` | `{ expectedVersion }`; solo si `productCount = 0` y no es reservada. |
| GET | `/api/admin/categories/:id/products` | Página real de asociaciones + datos de producto. |
| GET | `/api/admin/categories/assignments` | `?productIds=a,b,c` (máx. 100); fallback «Sin categoría». |
| PUT | `/api/admin/categories/:id/products/:productId` | Reasigna solo la asociación comercial. |

`uncategorized` («Sin categoría») es un registro reservado permanente: no se
renombra, desactiva ni elimina, y es el destino seguro de reasignación. Los
movimientos y contadores se ejecutan en una sola transacción.

### 4.4 Usuarios y autenticación (contexto)

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/api/auth/login` | Público + validación de origen |
| POST | `/api/auth/logout` | Público + validación de origen |
| GET | `/api/auth/me` | Autenticado |
| GET/POST | `/api/admin/users` | ADMIN |
| GET/PATCH | `/api/admin/users/:userId` | ADMIN |
| POST | `/api/admin/users/:userId/password` | ADMIN |

---

## 5. CRUD e invariantes

### 5.1 CREATE

- Formulario completo con validación local alineada con Zod: ID `^(lap|mon|per|com)-\d{3}$`, longitudes, precio, stock entero, palabras clave y JSON de especificaciones.
- El producto se crea con `version: 0`, `isDeleted: false`, `images: []`, `createdAt`/`updatedAt` y `createdBy`/`updatedBy`.
- Un ID duplicado devuelve `409 CONFLICT`.
- Las imágenes seleccionadas se suben **después** de crear el producto; si alguna falla, el producto se conserva y la UI informa para reintentar desde la galería.
- La imagen principal elegida se aplica tras la subida.

### 5.2 READ

- Listado administrativo con búsqueda, categoría, `includeDeleted`, paginación por cursor y estados de carga, vacío y error.
- Detalle administrativo con lectura fuerte (`consistentRead: true`) y `includeDeleted: true` para poder editar o auditar.
- Los productos con baja lógica se excluyen por defecto del listado y siempre del catálogo público y del chatbot.

### 5.3 UPDATE

- Carga los datos actuales y bloquea `id`, `category` y `specs`.
- Envía `expectedVersion`; un conflicto devuelve `409` con `reason: VERSION_CONFLICT`.
- La UI muestra el conflicto, permite recargar la versión del servidor y **conserva** los datos del formulario.
- Si cambian nombre, marca o palabras clave, el backend recalcula `searchText` en la misma escritura atómica.

### 5.4 DELETE

- Confirmación explícita en la interfaz.
- Baja **lógica** con `expectedVersion`, `deletedAt` y `deletedBy`.
- El registro y la galería se conservan; **no** se borran imágenes remotas.
- El producto deja de aparecer en el catálogo público y en el chatbot. La galería
  sigue consultable **y editable** por ADMIN, salvo que exista una purga en curso
  o fallida.
- Un producto ya eliminado no admite PATCH ni DELETE (`409`), pero sí
  reactivación y administración de su galería.

### 5.5 Reactivación y eliminación definitiva

- `POST .../reactivate` restaura `isDeleted=false` conservando ID, datos, stock e
  imágenes. Exige `expectedVersion`, que el producto esté inactivo y que no tenga
  una purga en curso o fallida; en caso contrario responde `409`.
- `DELETE .../permanent` exige `expectedVersion` y `confirmation === id`, y solo
  opera sobre productos inactivos.
- La purga reclama la fila con `purgeState='purging'`, busca referencias de cada
  `storageKey` en otros productos y borra únicamente archivos propios no
  compartidos. Después ejecuta un borrado condicional de la fila.
- Si el borrado físico falla, la fila se conserva con `purgeState='failed'` y
  `purgeError` para reintentar. Una purga abandonada puede reclamarse tras el
  *lease* de 5 minutos. Las operaciones son idempotentes: archivos ausentes se
  informan como `already-absent` y los compartidos como `preserved`.
- Mientras exista `purgeState`, las escrituras de producto y galería quedan
  bloqueadas.

---

## 6. Versionado y concurrencia

### 6.1 Contrato

- Toda escritura exige `expectedVersion`.
- `AdminProductService` valida `(product.version ?? 0) === expectedVersion` antes de escribir y devuelve `409` sin efectos.
- DynamoDB repite la condición de forma atómica en `update`, `softDelete` y `updateImages`:

```text
(#version = :expectedVersion OR
 (attribute_not_exists(#version) AND :expectedVersion = :zero))
```

### 6.2 Productos heredados sin `version`

- Un registro sin atributo `version` se interpreta como versión `0`.
- `expectedVersion = 0` se acepta y materializa `version = 1`.
- `expectedVersion = 1` o `999` devuelve `409`.
- La comprobación existe en el servicio **y** en la condición atómica de DynamoDB, de modo que una carrera entre lectura y escritura no permite sobreescribir una versión ajena.

### 6.3 Contexto histórico

Antes de la corrección, la condición aceptaba cualquier `expectedVersion` cuando faltaba `version`. Esa deficiencia (F-01) quedó corregida bajo la autorización de ADMIN-CHAT-03. Su aceptación final sigue pendiente del Director.

---

## 7. Búsqueda administrativa y paginación

### 7.1 Índice almacenado

- Cada producto guarda `searchText`: concatenación en minúsculas de `name`, `brand`, `category` y `keywords`.
- La búsqueda usa `contains(searchText, :query)`; no se descarga el catálogo completo para filtrar en el navegador.
- Al cambiar nombre, marca o palabras clave, `searchText` se recalcula y se escribe en la **misma** operación atómica que incrementa `version` y actualiza auditoría.

### 7.2 Comportamiento de la UI

- Debounce de 300 ms.
- Cualquier cambio de búsqueda, categoría o `includeDeleted` reinicia el cursor y descarta respuestas anteriores mediante un token de petición.
- Paginación con «Cargar más» y `nextCursor`.
- Estados visibles: carga (esqueleto o «Actualizando resultados…»), vacío («No hay productos que coincidan.») y error con reintento.
- El parámetro `includeDeleted` se conserva tal como se definió en F2.3: por defecto oculta los dados de baja.

### 7.3 Contexto histórico

La ausencia de recálculo de `searchText` (F-02) hacía que términos antiguos siguieran encontrando el producto y los nuevos no. Corregido bajo ADMIN-CHAT-03; pendiente de aceptación final.

---

## 8. Imágenes: Cloudinary y compatibilidad local

### 8.1 Componentes

| Componente | Función |
|---|---|
| `CloudinaryMediaStorage` | `upload_stream`, `destroy` y `api.resource`; `storageKey` = `public_id`; persiste `publicId`, `secureUrl` y `resourceVersion`. |
| `LocalMediaStorage` | Almacenamiento en `MEDIA_DIR`; sirve `/media/...`; se conserva para imágenes heredadas. |
| `CompositeMediaStorage` | Enruta por clave: `techstore/products/...` → Cloudinary; el resto → local. |
| `createDefaultMediaStorage()` | Con las tres variables de Cloudinary usa `CompositeMediaStorage`; sin ellas, solo local. |

### 8.2 Configuración y secretos

- Variables: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- El API Secret **solo** vive en el backend; no se envía al navegador ni se guarda en `localStorage`.
- `backend/.env` está ignorado por Git; `.env.example` solo enumera nombres de variables.

### 8.3 Validaciones y límites

- Formatos: JPEG, PNG y WebP.
- Tamaño máximo: 5 MB por archivo y 4096 × 4096 px de dimensión.
- Máximo: 8 imágenes por producto.
- Validación por contenido real en el servidor (`detectImage`: firma, formato, dimensiones), no por extensión ni `Content-Type`.
- Una única imagen principal; posiciones normalizadas.

### 8.4 Operaciones y garantías

- **Alta:** se sube y se asocia al producto en una escritura condicionada por versión.
- **Reemplazo:** nuevo `imageId`; se conserva posición/principalidad; el archivo anterior se elimina solo después de confirmar la nueva referencia.
- **Retirada:** el contrato F2.3-R1 separa `galleryRemoved` del resultado físico `file` y protege claves compartidas o inválidas.
- **Baja lógica del producto:** conserva imágenes y registro.
- **Sin migración destructiva:** las rutas locales heredadas siguen funcionando.

### 8.5 Limitación conocida

No existe transacción atómica entre DynamoDB y Cloudinary (ni entre DynamoDB y el sistema de archivos). Un fallo físico o un commit tardío puede dejar un huérfano. Se documenta como PD-06 en `docs/ARCHITECTURE.md`.

---

## 9. Borradores locales

### 9.1 Estructura

`ProductDraftStore` guarda en `localStorage` un objeto versionado:

```json
{
  "schemaVersion": 1,
  "mode": "create | edit",
  "productId": "lap-001 | null",
  "baseVersion": 0,
  "savedAt": "2026-12-09T10:00:00.000Z",
  "form": {
    "id": "lap-001",
    "category": "laptop",
    "name": "…",
    "brand": "…",
    "price": 899,
    "stock": 5,
    "description": "…",
    "keywords": "ultraligero, trabajo, portátil",
    "imageUrl": "",
    "specs": "{…}"
  }
}
```

Claves:

- `techstore.admin.productDraft.v1:create`
- `techstore.admin.productDraft.v1:edit:<productId>`

### 9.2 Ciclo de vida

- Autoguardado con debounce de 400 ms cuando el formulario está listo; suspendido durante la carga y el envío.
- Recuperación tras recarga con mensaje visible y opción de descartar.
- Borradores corruptos o con `schemaVersion` incompatible se descartan y se informa.
- Se elimina el borrador tras guardar correctamente.

### 9.3 Alta y edición

- **Alta:** el borrador recuperado se aplica automáticamente.
- **Edición:** si `baseVersion === product.version`, el borrador se aplica. Si no coincide, **no se sobrescribe en silencio**: se muestra el conflicto y el administrador elige entre aplicar el borrador o recargar la versión del servidor. Los datos del formulario se conservan en ambos casos.

### 9.4 Datos excluidos

Nunca se guardan contraseñas, tokens, secretos, credenciales ni archivos binarios. Solo datos serializables y la URL de imagen heredada ya asociada. Los archivos seleccionados para subir deben volver a elegirse tras una recarga.

---

## 10. Login: «Recuérdame» y contraseña

- «Recuérdame» aparece bajo las credenciales.
- Marcado: guarda **solo** el correo en `techstore.admin.rememberedEmail.v1`.
- Desmarcado: elimina el correo de inmediato; iniciar sesión sin marcar tampoco lo guarda.
- Al volver, se restaura el correo y la casilla marcada.
- Botón de ojo: la contraseña empieza oculta; alterna `password` ↔ `text` sin borrar el valor introducido.
- No se almacenan contraseñas, tokens ni credenciales; el mecanismo de autenticación no cambia.

---

## 11. Estado de verificación y discrepancias

### 11.1 Clasificación de la evidencia

| Aspecto | Clasificación | Base |
|---|---|---|
| CRUD administrativo y baja lógica | **DEMOSTRADO** (reportado) | Pruebas automatizadas y E2E aislado de ADMIN-CHAT-03 |
| Versionado y conflicto `409` | **DEMOSTRADO** (reportado) | Pruebas API, integración DynamoDB Local y E2E |
| Productos heredados sin `version` (F-01) | **DEMOSTRADO** (reportado) | PATCH/DELETE con 0, 1 y 999 |
| Recálculo atómico de `searchText` (F-02) | **DEMOSTRADO** (reportado) | API, integración y E2E |
| Búsqueda server-side con debounce y cursor | **DEMOSTRADO** (reportado) | Pruebas de componente y navegador |
| Galería Cloudinary (alta/reemplazo/retirada/principal) | **DEMOSTRADO** (reportado) | E2E con Cloudinary real y limpieza controlada |
| Conservación de imágenes en baja lógica | **DEMOSTRADO** (reportado) | E2E |
| Borradores de alta | **DEMOSTRADO** (reportado) | Navegador y pruebas de componente |
| Borrador de edición y conflicto | **DEMOSTRADO** (reportado) | Pruebas de componente |
| «Recuérdame» y visibilidad de contraseña | **DEMOSTRADO** (reportado) | Navegador y pruebas de componente |
| Diálogo nativo del selector de archivos | **NO DETERMINABLE** | No se automatizó el diálogo del sistema; la subida real se verificó por API |
| Integración específica con OpenRouter | **NO VERIFICADA** | El contrato es compatible; no se probó OpenRouter |

> Las clasificaciones anteriores reproducen lo reportado por el ejecutor de ADMIN-CHAT-03. No son una auditoría independiente.

### 11.2 Discrepancias documentales detectadas

1. **`ARCHITECTURE_ADMIN_PANEL.md` no existía** en el repositorio ni en las ubicaciones buscadas antes de esta orden. Se creó en `docs/ARCHITECTURE_ADMIN_PANEL.md`; el Director debe confirmar que esa es la ubicación esperada.
2. **LocalStack:** la orden menciona DynamoDB mediante LocalStack, pero el entorno verificado usa `amazon/dynamodb-local:3.3.2` en Docker Desktop (`127.0.0.1:9397`). LocalStack fue descartado en T04-B y sustituido primero por AWS Emulator y luego por DynamoDB Local. La documentación refleja el estado real.
3. **OpenRouter:** la orden menciona un proveedor compatible con OpenRouter; la implementación usa DeepSeek con `DEEPSEEK_BASE_URL`/`DEEPSEEK_MODEL` configurables y contrato `chat/completions`. No hay integración específica de OpenRouter verificada.
4. **Documentos históricos desactualizados:** `README.md`, `infra/aws-emulator/README.md` y el `Dockerfile` aún describen AWS Emulator y cifras antiguas de pruebas. Quedan **fuera del alcance autorizado** y no se modificaron; se registran en el informe de la orden.

### 11.3 Limitaciones y decisiones pendientes

- F2.3, F2.3-R1 y ADMIN-02 **no se declaran cerradas**.
- La aceptación final corresponde exclusivamente al Director Alex Salvatierra.
- No hay transacción atómica entre DynamoDB y Cloudinary/local (PD-06).
- La verificación de Cloudinary real no se repitió en esta orden documental para no tocar recursos.
- El historial de conversaciones del chatbot sigue en memoria (AD-06).

---

## 12. Mapa de archivos

### Frontend

- `frontend/src/app/app.routes.ts`
- `frontend/src/app/core/guards/admin-auth.guard.ts`
- `frontend/src/app/core/services/admin-auth.service.ts`
- `frontend/src/app/core/services/admin-products.service.ts`
- `frontend/src/app/core/services/admin-product-images.service.ts`
- `frontend/src/app/core/utils/product-draft.ts`
- `frontend/src/app/core/utils/admin-preferences.ts`
- `frontend/src/app/core/utils/media-url.ts`
- `frontend/src/app/features/admin/login/admin-login.component.ts`
- `frontend/src/app/features/admin/products/admin-product-list.component.ts`
- `frontend/src/app/features/admin/products/admin-product-form.component.ts`
- `frontend/src/app/features/admin/products/admin-product-images.component.ts`
- `frontend/src/app/features/catalog/product-card.component.ts`
- `frontend/src/app/features/catalog/product-detail-modal.component.ts`
- `frontend/public/images/product-placeholder.svg`

### Backend

- `backend/src/routes/admin-products.ts`
- `backend/src/controllers/admin-products.controller.ts`
- `backend/src/controllers/product-images.controller.ts`
- `backend/src/services/admin-product.service.ts`
- `backend/src/services/product-image.service.ts`
- `backend/src/services/cloudinary-storage.ts`
- `backend/src/services/image-storage.factory.ts`
- `backend/src/services/media-storage.ts`
- `backend/src/services/image-validation.ts`
- `backend/src/repositories/product.repository.ts`
- `backend/src/schemas/product.ts`
- `backend/src/config/env.ts`

### Pruebas citadas (reportadas)

- `backend/tests/admin-products.api.test.ts`
- `backend/tests/admin-products.integration.test.ts`
- `backend/tests/cloudinary.real.test.ts`
- `backend/tests/helpers.ts`
- `frontend/src/app/core/utils/product-draft.spec.ts`
- `frontend/src/app/core/utils/admin-preferences.spec.ts`
- `frontend/src/app/features/admin/login/admin-login.component.spec.ts`
- `frontend/src/app/features/admin/products/admin-product-form.component.spec.ts`
- `frontend/src/app/features/admin/products/admin-product-list.component.spec.ts`
- `frontend/src/app/features/catalog/product-card.component.spec.ts`
- `frontend/src/app/features/catalog/product-detail-modal.component.spec.ts`

---

## 13. Coherencia con `docs/ARCHITECTURE.md`

| Tema | `docs/ARCHITECTURE.md` | Este documento |
|---|---|---|
| Cloudinary y compatibilidad local | §3.13, §7.3 | §8 |
| Panel administrativo | §12 | §3–§8 |
| Borradores y login | §13 | §9–§10 |
| Chatbot y modal | §14 | No se duplica aquí; los archivos implicados se listan en §12. |
| Decisiones | Anexo A (AD-17…AD-20) | §11 |
| Limitaciones | Anexo B (PD-06, PD-07) | §8.5 y §11.3 |

> **Aceptación:** la decisión final sobre estas funcionalidades corresponde exclusivamente al Director Alex Salvatierra.
