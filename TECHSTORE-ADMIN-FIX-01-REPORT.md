# TECHSTORE-ADMIN-FIX-01 — Informe de implementación

> **Estado:** correcciones implementadas y verificadas localmente. **No** se declara el cierre: queda pendiente la verificación independiente y la decisión del Director.
> **Fecha:** 12 de diciembre de 2026.
> **Alcance:** panel administrativo de productos (creación, edición, especificaciones, imágenes y feedback de guardado).
> **Naturaleza de la evidencia:** pruebas ejecutadas por el ejecutor sobre suites aisladas y análisis del código. No sustituye una auditoría independiente.

---

## 1. Decisiones de diseño

1. **`specs` es editable.** El backend valida las especificaciones contra la categoría real del producto (`specsSchemaForCategory`) además de la validación de forma de la petición.
2. **`category` sigue siendo inmutable.** El identificador (`lap|mon|per|com-NNN`) codifica la categoría; cambiarla rompería esa coherencia. La API ahora devuelve un `400 VALIDATION_ERROR` explícito si se intenta cambiar, y la UI explica que la categoría es fija.
3. **Sistema operativo ampliado.** El enum de portátiles acepta `macOS` y `Windows 10` además de los valores existentes.
4. **Formulario de especificaciones estructurado.** Se eliminó el textarea JSON. Cada categoría presenta sus campos reales (texto, número, entero, select, multiselect y booleano) con validaciones equivalentes a Zod.
5. **La galería no se toca al editar atributos.** La actualización de producto es una única `UpdateCommand` sobre campos comerciales y `specs`; no incluye `images`. La preservación y el aislamiento entre productos ya estaban implementados y ahora cuentan con prueba de regresión.
6. **Feedback de guardado reforzado.** Indicador `Guardando…`, botón deshabilitado, bloqueo de envíos duplicados, éxito visible y errores legibles conservando los datos del formulario.

No se modificaron chatbot, funciones comerciales, dependencias, `.env` ni el esquema de almacenamiento. No hubo migración DynamoDB → MongoDB ni cambios en datos reales.

---

## 2. Archivos modificados

| Archivo | Cambio |
|---|---|
| `backend/src/schemas/product.ts` | Enum `os` con `macOS`/`Windows 10`; esquemas de specs por categoría; `productUpdateSchema` acepta `specs` y `category` (para error explícito). |
| `backend/src/repositories/product.repository.ts` | `ProductUpdateValues.specs`; escritura atómica de `specs` sin `images`. |
| `backend/src/services/admin-product.service.ts` | Revalidación de specs por categoría real; rechazo explícito de cambio de categoría; `searchText` sin cambios de comportamiento. |
| `backend/tests/helpers.ts` | El repositorio falso aplica `specs` en `update`. |
| `backend/tests/admin-products.api.test.ts` | Pruebas de macOS, edición de specs, validación por categoría y preservación de galería. |
| `backend/tests/product.admin-core.test.ts` | Prueba de `UpdateExpression` con `specs` y sin `images`. |
| `backend/tests/schemas.test.ts` | Prueba de aceptación de `macOS`/`Windows 10`. |
| `frontend/src/app/core/models/product-specs.ts` | **Nuevo.** Definición declarativa de campos por categoría, opciones de OS, ensamblado y lectura de borradores. |
| `frontend/src/app/core/models/admin.model.ts` | `AdminProductUpdateInput.specs` y comentario de categoría inmutable. |
| `frontend/src/app/features/admin/products/admin-product-form.component.ts` | Editor estructurado de specs, edición habilitada, borradores compatibles, guardado y feedback. |
| `frontend/src/app/features/admin/products/admin-product-form.component.spec.ts` | 6 pruebas nuevas de specs, categoría, guardado y borradores. |

### SHA-256

```
4D9AB482CF9320290A3D3E753E78F69304DCAEADE72DF71E8042C59B4CB24AFC  backend/src/schemas/product.ts
D6B19CC45AC6C3DCC2141911784B8EE12EDDD31B9766EF42132A27D59A328732  backend/src/repositories/product.repository.ts
79C0E67C751BA8E9184EEC30E24947EB170440F32347A6E1AF2DA0122DBAC141  backend/src/services/admin-product.service.ts
8C1E1C8CB5486B11AF5D7CEC1BF5FEC81E6AAC7C8688A5634AA4F21382B2E6A3  backend/tests/helpers.ts
FBD9174DAC5BF5B4065347D39A91AE4A2CE60EE43E88B0BC3DF78EF3D961E6BF  backend/tests/admin-products.api.test.ts
37142A19921FA9D5264824B7679DFF33FAE810008E5D6658C2BBA20CFDC771B8  backend/tests/product.admin-core.test.ts
5F2546667284E80373EF87E88459EC1444AE8F2404E76FDE3612C033DDC27EB5  backend/tests/schemas.test.ts
A478AEDB771F594FE8A08583B25927C46718B816584A31C2B63273B107FCB3E3  frontend/src/app/core/models/product-specs.ts
435B0E0D7E94CFC448FE89DA8D0A69D1E62E09CA667E89B5CE826E2CEE934FC0  frontend/src/app/core/models/admin.model.ts
A70C7A8BB4E17F55CD78C430A569BD3AAC28C8C2328D79890674AA2F227C34E0  frontend/src/app/features/admin/products/admin-product-form.component.ts
27443E7DD5949BA6A2D099835F1EF34E6469F4627C1195D2684A313D9F885239  frontend/src/app/features/admin/products/admin-product-form.component.spec.ts
```

### Paquete de entrega

```
Archivo: TECHSTORE-ADMIN-FIX-01-files.zip
Ruta:    C:\Users\Alex\AppData\Local\Temp\opencode\TECHSTORE-ADMIN-FIX-01-files.zip
SHA-256: E9C50C4E7ACF3159047D147D72FDBFDDD1C1F548D465E26C79099FD100663943
Tamaño:  42498 bytes
Entradas: 11 (rutas relativas preservadas)
```

---

## 3. Comportamiento resultante

### Creación
- Especificaciones por campos según la categoría; sin JSON manual.
- Validaciones de rango, patrón, longitud, enteros y selección múltiple.
- OS de portátil seleccionable: `Windows 11`, `Windows 11 Home`, `Windows 10`, `macOS`, `Linux`, `Sin sistema`.
- Al cambiar de categoría se reconstruyen los campos y se conservan los valores comunes por defecto.

### Edición
- Categoría e identificador bloqueados con explicación.
- Especificaciones cargadas desde el producto y editables; el guardado las envía completas y validadas.
- La versión (`expectedVersion`) sigue controlando conflictos; ante 409 se conserva lo escrito y se ofrece recargar la versión.
- Los borradores antiguos con `specs` en texto JSON se interpretan sin romper el formulario.

### Imágenes
- La actualización de producto no modifica `images`; el backend devuelve la galería intacta.
- El frontend no envía `images` en el PATCH.
- Se mantienen las operaciones de subida/reemplazo/principal/borrado con la política existente de “escribir primero, borrar después” y el aislamiento por `productId`.
- No se ejecutaron operaciones reales contra Cloudinary ni se alteraron archivos de imágenes reales.

### Feedback de guardado
- Botón `Guardando…`/`Subiendo imágenes…` deshabilitado durante el proceso.
- Envíos duplicados bloqueados (prueba con dos `submit()` concurrentes → una sola llamada).
- Éxito visible: `Cambios guardados correctamente.` / `Producto creado con sus imágenes.`
- Errores HTTP descriptivos; los datos permanecen en el formulario.

---

## 4. Pruebas ejecutadas

### Backend

| Comando | Resultado |
|---|---|
| `npm run typecheck` | exit 0 |
| `vitest run tests/admin-products.api.test.ts tests/product.admin-core.test.ts tests/schemas.test.ts tests/product.images.test.ts tests/cloudinary-storage.test.ts tests/cloudinary-images.test.ts tests/product.repository.images.test.ts tests/product.pagination.test.ts tests/auth.api.test.ts tests/auth.service.test.ts tests/api.test.ts` | **11 archivos, 154/154 pruebas** |
| `vitest run` con exclusión de suites no herméticas | **23 archivos, 477 pasadas, 5 omitidas** |
| `npm run build` | exit 0 |

Suites excluidas por escribir en DynamoDB local/Cloudinary real o cargar `.env`: `cloudinary.real.test.ts`, `admin-products.integration.test.ts`, `product.images.integration.test.ts`, `users.sessions.integration.test.ts`.

### Frontend

| Comando | Resultado |
|---|---|
| `npx tsc -p tsconfig.app.json --noEmit` | exit 0 |
| `npx tsc -p tsconfig.spec.json --noEmit` | exit 0 |
| `npx ng build` | exit 0 (bundle generado) |
| `ng test --watch=false --browsers=ChromeHeadless` | **60/60 SUCCESS** |
| Suite focal del formulario | **12/12 SUCCESS** |

Cobertura nueva relevante:
- OS con `macOS` y `Windows 10` visibles en el formulario.
- Cambio de categoría reconstruye campos (monitor: `refreshHz`, `ports`; sin `os`).
- Edición carga specs y envía `specs` sin `images`.
- Specs inválidas bloquean el envío.
- Doble envío bloqueado, botón deshabilitado y mensaje de éxito.
- Borrador de alta restaura specs estructuradas.

---

## 5. Clasificación de evidencia

- **DEMOSTRADO:** compilación backend/frontend; validación de schemas; edición de specs por API y servicio; rechazo de categoría distinta; preservación de galería en actualización de specs/precio; formulario estructurado; OS ampliado; bloqueo de doble envío; borradores compatibles.
- **REPORTADO:** el código de almacenamiento mantiene el patrón “nuevo confirmado antes de borrar antiguo”; no se modificó. Las suites de imágenes y Cloudinary simuladas pasan.
- **NO DETERMINABLE en esta ejecución:** comportamiento contra Cloudinary real y DynamoDB real; recorrido manual en navegador con datos reales; verificación visual final; comportamiento de la fila real `lap-053` (no se tocó). La documentación `docs/ARCHITECTURE_ADMIN_PANEL.md` aún describe `specs` como inmutable y queda desactualizada.

---

## 6. Límites y observaciones

- La edición de `specs` es de objeto completo: el PATCH debe enviar el conjunto válido de la categoría, no un campo aislado.
- `category` no se puede cambiar por diseño; se devuelve un error de negocio explícito.
- No se ejecutaron las suites de integración que escriben tablas locales ni la suite real de Cloudinary.
- No se modificaron datos reales, imágenes reales, `.env`, credenciales ni dependencias.

## 7. Estado de cierre

**Abierto.** La implementación requiere verificación independiente y decisión del Director antes de considerarse aceptada.
