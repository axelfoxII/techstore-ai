# TECHSTORE-ADMIN-CHAT-03 — Informe de revisión, corrección y verificación

**Fecha:** 2026-12-09  
**Ámbito:** ADMIN producto CRUD, formularios, búsqueda administrativa, login, borradores locales, galería Cloudinary y tarjetas/modal del chatbot.  
**Estado de aceptación:** **PENDIENTE DE ACEPTACIÓN EXCLUSIVA DEL DIRECTOR ALEX SALVATIERRA**. Este informe acredita resultados técnicos, no aceptación funcional.

---

## 1. Resumen ejecutivo

Se revisaron las cuatro operaciones CRUD administrativas y los flujos de formulario, imágenes, login, búsqueda y chatbot antes de modificar código. Las dos deficiencias confirmadas en la auditoría previa quedaron corregidas y verificadas:

- **F-01 (versionado de productos heredados):** un producto sin atributo `version` se trata como versión `0`. `PATCH` y `DELETE` con `expectedVersion=1` o `999` devuelven **HTTP 409**; con `0` se aceptan y materializan la versión `1`. La condición se aplica también en la escritura atómica de DynamoDB.
- **F-02 (`searchText` obsoleto):** al cambiar nombre, marca o palabras clave, el índice `searchText` se recalcula y se escribe en la **misma operación atómica** que el resto de campos. Las búsquedas administrativa y pública reflejan el cambio y dejan de encontrar los términos antiguos.

Además se completaron las experiencias solicitadas: selección/previsualización de imágenes en el alta, borradores versionados en `localStorage` para alta y edición con aviso de conflicto, «Recuérdame» y visibilidad de contraseña, búsqueda dinámica con debounce y paginación por cursor, tarjetas de producto del chatbot con imagen local por defecto y modal de detalle accesible.

**Resultado global:** 228/228 pruebas backend, 53/53 pruebas frontend, compilación y typecheck correctos, y recorrido E2E aislado con **Cloudinary real** y **chatbot real** con 33/33 comprobaciones superadas. El catálogo principal permaneció con **24 productos**, sin datos de prueba ni activos remotos residuales.

---

## 2. Alcance, restricciones y decisiones respetadas

Se respetaron las siguientes restricciones:

- Sin commits, sin cambios de Git, sin despliegues y sin migraciones destructivas.
- Sin modificar los 24 productos reales del catálogo.
- Sin alterar el modelo de autenticación ni las protecciones ADMIN.
- Sin cambiar la estructura de categorías ni de especificaciones.
- Sin ampliar el alcance a F-03, F-04, F-06, F-07 ni a otros hallazgos.
- Sin añadir dependencias comerciales, de pago o innecesarias.
- Sin almacenar contraseñas, tokens, secretos ni archivos binarios en `localStorage`.
- Sin borrar imágenes remotas al dar de baja un producto.
- Las pruebas de datos y la tabla E2E se eliminaron al finalizar.

**F2.3, F2.3-R1 y ADMIN-02 permanecen NO CERRADAS.** Este trabajo no las declara cerradas ni sustituye sus procesos de aceptación.

---

## 3. F-01 — Versionado de productos heredados

### Problema corregido

La condición anterior aceptaba cualquier `expectedVersion` cuando el registro no tenía atributo `version`:

```text
attribute_not_exists(#version) OR #version = :expectedVersion
```

Eso permitía que un producto heredado sin versión se escribiera con `1`, `999` o cualquier valor.

### Corrección aplicada

En `backend/src/repositories/product.repository.ts` se centralizó la condición:

```text
(#version = :expectedVersion OR
 (attribute_not_exists(#version) AND :expectedVersion = :zero))
```

Se aplica en:

- `update` (PATCH administrativo),
- `softDelete` (DELETE administrativo),
- `updateImages` (operaciones de galería, por coherencia).

Además, `AdminProductService` valida en lectura que `(product.version ?? 0) === expectedVersion` antes de escribir, devolviendo 409 sin efectos. DynamoDB repite la condición de forma atómica para cubrir carreras entre lectura y escritura.

### Evidencia

- Pruebas API: PATCH y DELETE sobre producto heredado con `0` aceptan; con `1` y `999` devuelven 409 con `reason: VERSION_CONFLICT`.
- Pruebas de integración con DynamoDB Local: se inserta un ítem sin `version` y se comprueba el mismo comportamiento en el repositorio real, incluida la materialización a versión `1`.
- E2E aislado: PATCH y DELETE con `expectedVersion=999` devolvieron 409 sobre un producto real de DynamoDB.

**Clasificación:** **DEMOSTRADO**.

---

## 4. F-02 — Recalculo atómico de `searchText`

### Problema corregido

`ProductUpdateValues` no incluía `searchText` y `DynamoProductRepository.update` no lo recalculaba. Tras cambiar nombre, marca o palabras clave, el índice almacenado seguía apuntando a los valores antiguos. Además, `FakeRepository` calculaba la búsqueda desde los campos vivos, ocultando el defecto real.

### Corrección aplicada

- Se extrajo `buildSearchText({ name, brand, category, keywords })` en el repositorio.
- `ProductUpdateValues` incluye `searchText?: string`.
- `AdminProductService.update` fusiona el producto actual con los campos modificados y, si cambió nombre, marca o palabras clave, añade `searchText` calculado.
- `DynamoProductRepository.update` escribe `searchText` en el mismo `UpdateCommand` atómico que incrementa `version` y actualiza auditoría.
- `FakeRepository` mantiene un índice por producto y **solo lo actualiza cuando la escritura recibe `searchText`**, reproduciendo el comportamiento real y evitando que una omisión pase desapercibida.

### Evidencia

- Pruebas API: alta con palabras clave, búsqueda administrativa por término inicial, cambio de nombre/marca/palabras clave, búsqueda por términos nuevos y ausencia de resultados con el término antiguo.
- Búsqueda pública: usa el mismo índice actualizado.
- Pruebas de integración: se inspecciona directamente el atributo `searchText` almacenado en DynamoDB Local tras la edición.
- E2E aislado: búsquedas administrativa y pública por nombre, marca y palabra clave nuevos; el término antiguo devolvió 0 resultados.

**Clasificación:** **DEMOSTRADO**.

---

## 5. CRUD administrativo y galería

### CREATE

- Formulario completo con identificador, categoría, nombre, marca, precio, stock, descripción, palabras clave, imagen heredada opcional, especificaciones y selector de archivos.
- Validación local alineada con el esquema del backend: formato de ID, longitudes, precio, stock entero, rango de palabras clave y JSON de especificaciones.
- Selección múltiple, previsualización, límite de 8 imágenes, formatos JPEG/PNG/WebP y límite de 5 MB por archivo.
- Selección de imagen principal y eliminación antes de guardar.
- El producto se crea primero y después se suben las imágenes; los fallos de subida se informan sin perder el producto y enlazan a su galería para reintentar.
- Los archivos no se guardan en `localStorage`.

### READ

- Listado administrativo con búsqueda, categoría, `includeDeleted`, paginación por cursor y estados de carga/vacío/error.
- Detalle administrativo con versión, metadatos, galería y proyección comercial.
- Los productos con baja lógica se excluyen por defecto y solo aparecen con `includeDeleted=true`.

### UPDATE

- Carga de datos actuales, campos editables limitados (ID, categoría y especificaciones permanecen inmutables).
- Envío de `expectedVersion` y manejo explícito de 409 con opción de recargar la versión del servidor sin perder los datos del formulario.
- Gestión de galería integrada en la edición: añadir, reemplazar, eliminar y establecer principal.

### DELETE

- Confirmación en interfaz, envío de `expectedVersion`, refresco del listado y exclusión del catálogo público y del chatbot.
- Baja lógica: se conserva el registro y su galería; no se borran imágenes remotas.
- La galería de un producto dado de baja sigue siendo consultable por ADMIN.

### Integridad de galería

- `public_id` canónico `techstore/products/<productId>/<imageId>`.
- El reemplazo genera un nuevo `imageId` y conserva posición/principalidad; el archivo anterior solo se elimina tras confirmar la nueva referencia.
- Límite de 8 imágenes y validación de formato/tamaño también en backend.
- Compatibilidad con `imageUrl` heredada y rutas `/media/...`.

**Clasificación:** **DEMOSTRADO** para CRUD, paginación, filtros, permisos, integridad de galería y baja lógica, con pruebas unitarias, de integración, API y E2E real.

---

## 6. Formulario, borradores locales y conflicto de versión

### Borradores

Se implementó `ProductDraftStore` con estructura versionada:

```json
{
  "schemaVersion": 1,
  "mode": "create | edit",
  "productId": "lap-001 | null",
  "baseVersion": 0,
  "savedAt": "ISO-8601",
  "form": { "...": "solo datos serializables" }
}
```

- Autoguardado con debounce de 400 ms en alta y edición.
- Claves separadas por operación y producto.
- Recuperación tras recarga con mensaje visible y opción de descartar.
- Borradores incompatibles o corruptos se descartan y se informa.
- Se eliminan tras guardar correctamente.
- Nunca contienen archivos binarios, contraseñas, tokens ni secretos.
- En edición, si `baseVersion` no coincide con la versión del servidor, **no se aplica en silencio**: se muestra el conflicto y el administrador decide entre usar el borrador o recargar la versión. Los datos del formulario se conservan.

### Evidencia

- Pruebas unitarias de almacenamiento: versión de esquema, separación por producto/modo, JSON corrupto, esquema incompatible, limpieza y almacenamiento bloqueado.
- Pruebas de componente: recuperación de alta, aplicación automática cuando la versión coincide, conflicto cuando no coincide y limpieza tras crear.
- Navegador real: se escribió un borrador, se recargó la página, se recuperó el nombre y la marca, se verificó la estructura versionada en `localStorage` y se descartó el borrador.

**Clasificación:** **DEMOSTRADO** (alta y conflicto de edición). El borrador de edición se verificó por pruebas de componente, no por recorrido manual de navegador en esta iteración.

---

## 7. Login administrativo

- Casilla **«Recuérdame»** bajo las credenciales.
- Marcada: guarda únicamente el correo en `localStorage` (`techstore.admin.rememberedEmail.v1`).
- Desmarcada: elimina el correo inmediatamente; al iniciar sesión sin marcar tampoco se guarda.
- Al volver, restaura el correo y marca la casilla.
- Botón de ojo para mostrar/ocultar contraseña, inicialmente oculta, sin borrar el valor introducido.
- No se almacenan contraseñas, tokens ni credenciales.
- No se modificó el mecanismo de autenticación ni las protecciones ADMIN.

### Evidencia

- Navegador real: correo recordado y restaurado tras recarga; desmarcado eliminó la clave; marcado la volvió a guardar; el botón cambió `password` ↔ `text` conservando el valor.
- Pruebas unitarias del componente y de las utilidades de preferencias.

**Clasificación:** **DEMOSTRADO**.

---

## 8. Búsqueda dinámica del listado administrativo

- Búsqueda contra el endpoint administrativo real, no filtrado local de todo el catálogo.
- Debounce de 300 ms.
- Reinicio del cursor ante cualquier cambio de búsqueda, categoría o `includeDeleted`.
- Paginación por cursor con «Cargar más».
- Indicador de carga, mensaje de vacío y error de red con reintento.
- Ignora respuestas antiguas mediante token de petición.
- Mantiene la exclusión de productos dados de baja y el comportamiento de `includeDeleted`.

### Evidencia

- Navegador real: al escribir `NovaTech` se emitió `GET /api/admin/products?limit=20&q=NovaTech` y el listado se redujo a 7 productos correctos.
- Pruebas de componente: debounce, cursor, reinicio de cursor, respuestas obsoletas, vacío y error con reintento.
- Pruebas de servicio: parámetros `q`, `category`, `limit`, `cursor`, `includeDeleted`.

**Clasificación:** **DEMOSTRADO**.

---

## 9. Chatbot: tarjetas y modal de detalle

- Las tarjetas muestran imagen, nombre, marca, categoría, precio, disponibilidad, especificaciones y botón **«Ver producto»**.
- Si no hay imagen, la URL es inválida o falla la carga, se usa el recurso local `frontend/public/images/product-placeholder.svg`; nunca se muestra un icono roto.
- El botón abre un modal con imagen principal, galería si existe, nombre, marca, descripción, precio, stock/disponibilidad y especificaciones.
- El modal cierra con botón, tecla `Escape` y clic en el fondo; enfoca el botón de cierre al abrirse.
- La galería interna del modal permite cambiar la imagen mostrada.
- Los productos con baja lógica no llegan al chatbot; el catálogo público responde 404.

### Evidencia

- Navegador real: el chatbot devolvió 3 monitores reales; las 3 tarjetas usaron la imagen local por defecto; el modal mostró datos y especificaciones reales, imagen por defecto y se cerró con `Escape`.
- E2E API: el chatbot real devolvió el producto de prueba `lap-950`.
- Pruebas unitarias: prioridad de imagen principal, imagen por defecto, error de carga, galería, selección de miniatura y cierre por botón/fondo/Escape.

**Clasificación:** **DEMOSTRADO**.

---

## 10. Pruebas ejecutadas y evidencia

### Backend

| Comprobación | Resultado |
|---|---|
| `npm run typecheck` | Correcto |
| `npm run build` | Correcto |
| Suite completa `npm test` (21 archivos) | **228/228 OK** |
| Suite CRUD/versión/búsqueda dirigida | **18/18 OK** |
| DynamoDB Local aislado | Correcto |
| Prueba real Cloudinary incluida en la suite | Correcta, con limpieza |

### Frontend

| Comprobación | Resultado |
|---|---|
| `tsc -p tsconfig.app.json --noEmit` | Correcto |
| `tsc -p tsconfig.spec.json --noEmit` | Correcto |
| `npm run build` | Correcto |
| `ng test --watch=false` | **53/53 OK** |

Cobertura frontend añadida: borradores, preferencias de correo, login (recuérdame/contraseña), formulario (borradores, conflicto, validación de archivos, límite de 8, principal, limpieza), listado (debounce, cursor, respuestas obsoletas, vacío, error), tarjeta, modal y utilidades de especificaciones.

### E2E aislado con servicios reales

Se creó la tabla aislada `TechStoreAdminChat03E2E` en DynamoDB Local y se levantó una instancia backend en el puerto `3010` con esa tabla. Se usaron las credenciales reales de Cloudinary ya configuradas en el entorno local y el chatbot real del backend.

Resultado: **33/33 comprobaciones superadas**, incluyendo:

- login ADMIN y cookie de sesión;
- alta de dos productos y versión inicial `0`;
- subida real de dos imágenes a Cloudinary;
- galería con 2 imágenes, cambio de principal y lectura administrativa;
- búsqueda administrativa por nombre, marca y palabra clave;
- recálculo de `searchText` y desaparición del término antiguo;
- búsqueda pública actualizada y entrega de imágenes;
- PATCH y DELETE con `expectedVersion=999` → 409;
- consulta real al chatbot con el producto creado;
- baja lógica, exclusión del listado por defecto, visibilidad con `includeDeleted`, 404 público y galería conservada;
- destrucción de las dos imágenes de prueba en Cloudinary;
- eliminación de la tabla E2E y parada de la instancia aislada.

### Verificación final de integridad

- Catálogo principal: **24 productos activos**, sin `lap-950` ni `mon-950`.
- Activos Cloudinary bajo `techstore/products/lap-950` y `techstore/products/mon-950`: **0**.
- Tabla E2E: eliminada.
- Backend auxiliar del puerto 3010: detenido.
- No se crearon productos desde el navegador; el borrador de prueba se descartó.

---

## 11. Matriz de clasificación

| Requisito / resultado | Clasificación | Evidencia |
|---|---|---|
| F-01 versiones heredadas 0/1/999 en PATCH | **DEMOSTRADO** | API + integración DynamoDB |
| F-01 versiones heredadas 0/1/999 en DELETE | **DEMOSTRADO** | API + integración DynamoDB |
| F-02 recálculo de `searchText` en escritura atómica | **DEMOSTRADO** | API + integración + E2E |
| Búsqueda administrativa y pública con índice actualizado | **DEMOSTRADO** | E2E y pruebas |
| CRUD administrativo y paginación | **DEMOSTRADO** | API, componente, E2E |
| Validación de formato/tamaño y límite de 8 imágenes | **DEMOSTRADO** | Unitarias frontend + suite backend |
| Subida real a Cloudinary desde backend | **DEMOSTRADO** | E2E con activos reales |
| Reemplazo/eliminación/principal de galería | **DEMOSTRADO** | Suite backend real/simulada + componentes |
| Baja lógica sin borrar imágenes remotas | **DEMOSTRADO** | E2E: galería conservada; limpieza posterior controlada |
| Eliminación de imágenes remotas de prueba | **DEMOSTRADO** | Cloudinary destroy `ok` ×2 y consulta final 0 |
| Selección/previsualización/validación en el formulario | **DEMOSTRADO** | Pruebas de componente |
| Subida mediante el selector nativo del navegador automatizado | **NO DETERMINABLE** | No se automatizó el diálogo nativo; la ruta equivalente se verificó por API real y la lógica de selección por pruebas unitarias |
| Borrador de alta: autoguardado, recuperación y descarte | **DEMOSTRADO** | Navegador real + unitarias |
| Borrador de edición y conflicto con versión del servidor | **DEMOSTRADO** | Pruebas de componente |
| «Recuérdame» y restauración del correo | **DEMOSTRADO** | Navegador real + unitarias |
| Mostrar/ocultar contraseña sin borrar el valor | **DEMOSTRADO** | Navegador real + unitarias |
| Búsqueda dinámica con debounce y cursor | **DEMOSTRADO** | Navegador real + componentes |
| Ignorar respuestas obsoletas | **DEMOSTRADO** | Prueba de componente |
| Tarjetas del chatbot con datos reales | **DEMOSTRADO** | Navegador real + E2E API |
| Imagen local por defecto y fallback ante error | **DEMOSTRADO** | Navegador real + unitarias |
| Modal con detalle, galería y cierre accesible | **DEMOSTRADO** | Navegador real + unitarias |
| Productos con baja lógica fuera del catálogo/chatbot | **DEMOSTRADO** | E2E + pruebas existentes |
| Catálogo real de 24 productos intacto | **DEMOSTRADO** | Consulta final |
| F2.3 / F2.3-R1 / ADMIN-02 | **NO CERRADAS** | Fuera del alcance de esta autorización |

---

## 12. Archivos principales modificados o creados

### Backend

- `backend/src/repositories/product.repository.ts`
- `backend/src/services/admin-product.service.ts`
- `backend/tests/helpers.ts`
- `backend/tests/admin-products.api.test.ts`
- `backend/tests/admin-products.integration.test.ts`

### Frontend

- `frontend/public/images/product-placeholder.svg`
- `frontend/src/app/core/models/product.model.ts`
- `frontend/src/app/core/utils/spec-format.ts`
- `frontend/src/app/core/utils/admin-preferences.ts`
- `frontend/src/app/core/utils/product-draft.ts`
- `frontend/src/app/features/admin/login/admin-login.component.ts`
- `frontend/src/app/features/admin/products/admin-product-form.component.ts`
- `frontend/src/app/features/admin/products/admin-product-list.component.ts`
- `frontend/src/app/features/admin/products/admin-product-images.component.ts`
- `frontend/src/app/features/catalog/product-card.component.ts`
- `frontend/src/app/features/catalog/product-detail-modal.component.ts`
- `frontend/src/app/features/chat/chat.component.ts`

### Pruebas frontend añadidas

- `core/utils/product-draft.spec.ts`
- `core/utils/admin-preferences.spec.ts`
- `features/admin/login/admin-login.component.spec.ts`
- `features/admin/products/admin-product-form.component.spec.ts`
- `features/admin/products/admin-product-list.component.spec.ts`
- `features/catalog/product-detail-modal.component.spec.ts`
- Ampliación de `features/catalog/product-card.component.spec.ts`

---

## 13. Limitaciones y notas de honestidad técnica

1. La aceptación final corresponde exclusivamente al **Director Alex Salvatierra**. Este informe no la presume.
2. El selector nativo de archivos del navegador no se automatizó mediante el diálogo del sistema. La validación, previsualización, principal y límite se probaron con pruebas de componente; la subida real se demostró contra Cloudinary a través de la API del backend.
3. El chatbot depende del proveedor LLM configurado. En esta ejecución respondió correctamente y devolvió el producto real; no se modificó su modelo ni sus permisos de lectura.
4. Las pruebas E2E usaron una tabla DynamoDB aislada y una instancia backend auxiliar, ya eliminadas. El catálogo principal no se modificó.
5. Las imágenes de prueba se destruyeron expresamente después de verificar la conservación en la baja lógica. No se borró ninguna imagen real preexistente.
6. No se realizaron commits, pushes ni despliegues. El árbol de trabajo sigue siendo local.

---

## 14. Conclusión técnica

Las deficiencias **F-01** y **F-02** quedan corregidas en código y demostradas con pruebas unitarias, de integración, API, navegador y E2E con servicios reales. Los flujos solicitados de CRUD, formularios, galería, borradores, login, búsqueda dinámica y chatbot/modal están implementados y verificados técnicamente.

**Queda pendiente la decisión de aceptación del Director.** F2.3, F2.3-R1 y ADMIN-02 no se declaran cerradas por este trabajo.
