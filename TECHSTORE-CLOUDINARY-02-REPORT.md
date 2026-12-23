# TECHSTORE-CLOUDINARY-02 — Activación y verificación real de Cloudinary

> **Orden de referencia:** `TECHSTORE-CLOUDINARY-02`.
> **Fecha:** 2026-12-09.
> **Ámbito:** activación real, verificación funcional del CRUD administrativo y evidencias de persistencia.
> **Estado:** **ACTIVACIÓN REAL VERIFICADA — DEMOSTRADO**.
> Cloudinary funcionó contra la cuenta real; no se requirieron correcciones de código.

---

## 1. Credenciales y arranque

- Las tres variables (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) están presentes y no vacías en `backend/.env`.
- Los valores **no se imprimieron** en ningún momento, ni en la consola ni en este informe.
- `backend/.env` sigue ignorado por Git.
- Se reinició el backend para que cargara la configuración. Arranque correcto y `/api/health` → **HTTP 200**.

---

## 2. Prueba real de Cloudinary

```text
npx vitest run tests/cloudinary.real.test.ts
→ 1 archivo / 1 prueba: OK
```

Cubre contra la cuenta real:

- Subida de un PNG real.
- `public_id` y `secure_url` reales.
- Existencia del recurso vía Admin API.
- Borrado real y confirmación de ausencia.
- Verificación de que el API Secret no aparece en la URL.

Además, la suite completa se ejecutó con credenciales activas:

```text
npm test
→ 21 archivos OK · 222 pruebas OK · 0 omitidas
```

La prueba real ya no se omite: se ejecutó dentro de la suite.

---

## 3. Verificación del CRUD administrativo (real, sin simulaciones)

Se usó un producto aislado `lap-991` (`Laptop Cloudinary E2E`), creado y eliminado por la propia verificación. Los 24 productos reales no se tocaron.

| Operación | Resultado real |
|---|---|
| Crear producto | `201`; producto `lap-991` persistido en DynamoDB |
| Subir imagen A | `201`; `secureUrl` de `res.cloudinary.com`; recurso confirmado en Cloudinary |
| Subir imagen B (añadir a existente) | `201`; segundo recurso confirmado en Cloudinary |
| Ver galería ADMIN | `200`; `count: 2`, ambas con URL remota |
| Ver catálogo público | `200`; 2 imágenes con `secureUrl`; sin `storageKey`/`sha256` |
| Reemplazar imagen A por C | `200`; nuevo `imageId`, misma posición/principal; A destruida y C confirmada en Cloudinary |
| Retirar imagen B | `200`; `galleryRemoved: true`, `file.status: "deleted"`; B destruida en Cloudinary |
| Galería tras reemplazo/retirada | `200`; `count: 1` |
| Baja lógica del producto | `200`; `isDeleted: true` |
| Galería tras baja lógica | `200`; la imagen remota C sigue presente en DynamoDB y en Cloudinary |
| Catálogo público tras baja lógica | `404`; el producto ya no se muestra |

Evidencia de Cloudinary (existencia real consultada con la Admin API):

```text
A y B subidas                  → existen
A tras reemplazo               → no existe
C (reemplazo)                  → existe
B tras retirada                → no existe
C tras baja lógica del producto→ existe
```

Evidencia de DynamoDB:

```text
Galería ADMIN antes:  count 2
Galería tras retirada: count 1
Galería tras baja lógica: conserva la imagen C
```

---

## 4. Catálogo público

- `GET /api/products/lap-991` devolvió las dos imágenes con `secureUrl` HTTPS de Cloudinary.
- La proyección pública no expuso `storageKey`, `sha256` ni otros metadatos internos.
- Tras la baja lógica, el producto dejó de aparecer (`404`) y la búsqueda pública quedó vacía.

---

## 5. Chatbot

- La herramienta real `search_products` del `ToolExecutor`, ejecutada contra DynamoDB, encontró el producto y sus imágenes con `secureUrl` de Cloudinary.
- `POST /api/chat` real respondió **HTTP 200** e incluyó el producto de prueba (`incluye producto: true`).
- Tras la baja lógica, la herramienta dejó de devolver el producto, conservando la exclusión de eliminados.

Observación: en un primer intento aislado, `/chat` devolvió un `500` transitorio; el reintento con el backend estable respondió `200`. No se modificó código por ello y no afecta a Cloudinary.

---

## 6. Imágenes locales heredadas

- El catálogo local no contenía imágenes con `storageKey` local (`products/...`); por tanto no había una imagen heredada real que reutilizar.
- Se verificó la ruta de compatibilidad con una imagen local sintética creada mediante el mismo `LocalMediaStorage` y asociada al producto de prueba.
- `GET /media/...` respondió **HTTP 200** con `Content-Type: image/png`.
- La imagen local sintética se eliminó al finalizar; no quedaron residuos en `backend/var/media`.

---

## 7. Errores encontrados y correcciones

- **Ningún error en el código de integración.** No fue necesario modificar fuente en esta orden.
- El primer guion de verificación se interrumpió porque el proceso del backend lanzado de forma separada dejó de estar disponible; se repitió con el ciclo de vida del servidor controlado en la misma ejecución y finalizó correctamente. Fue un problema del arnés de verificación, no del producto.
- El `500` transitorio del chatbot descrito arriba se resolvió al reintentar, sin cambios de código.

---

## 8. Limpieza y no regresión

Tras la verificación:

```text
Productos de prueba restantes: 0
Total de productos en DynamoDB: 24
Activos remotos bajo techstore/products/: 0
Residuos locales en var/media/products/lap-991: 0
```

No se modificaron los 24 productos del catálogo real, no se hicieron commits ni despliegues y no se ampliaron funcionalidades. F2.3, F2.3-R1 y ADMIN-02 siguen **NO CERRADAS**. F-01, F-02 y los demás hallazgos del CRUD no se abordaron.

---

## 9. Dictamen

**Cloudinary funciona realmente desde el CRUD administrativo**: subida, visualización, adición, reemplazo, retirada, persistencia en DynamoDB, publicación en catálogo y conservación ante baja lógica, todo verificado contra la cuenta real. La herramienta del chatbot ve las imágenes y respeta la baja lógica. La compatibilidad con `/media` local se mantiene.

**Pendientes:** ninguno para la activación de Cloudinary. Queda fuera de alcance cualquier recolector de huérfanos, políticas de retención o limpieza masiva de activos remotos.
