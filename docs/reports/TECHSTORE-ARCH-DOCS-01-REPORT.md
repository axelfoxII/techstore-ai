# TECHSTORE-ARCH-DOCS-01 — Informe de actualización documental

**Director del proyecto:** Alex Salvatierra
**Ejecutor:** Deep
**Tipo de intervención:** documental exclusivamente
**Fecha:** 9 de diciembre de 2026
**Estado:** documentación actualizada; **aceptación final pendiente exclusivamente del Director**.

---

## 1. Resumen

Se revisó el código implementado y la documentación existente antes de editar. Se actualizó `docs/ARCHITECTURE.md` de la versión **1.4** a la **1.5** y se emitió `docs/ARCHITECTURE_ADMIN_PANEL.md` en versión **1.0**.

La documentación resultante distingue de forma explícita entre:

- la arquitectura originalmente diseñada (se conserva en el registro histórico y en los anexos);
- la implementación actualmente presente en el código;
- las verificaciones **reportadas por el ejecutor** de `TECHSTORE-ADMIN-CHAT-03`, que no son una auditoría independiente;
- las limitaciones y decisiones pendientes.

No se modificó ningún archivo fuera del alcance documental.

---

## 2. Hallazgo previo: `ARCHITECTURE_ADMIN_PANEL.md` no existía

Antes de editar se buscó el documento en:

- el repositorio (`**/*{ARCHITECTURE,ADMIN_PANEL}*.md`, `**/*ADMIN*.md`, incluidos ocultos);
- `G:\misproyectos`, `G:\misproyectos\techstore-ai-backups`;
- `C:\Users\Alex\Desktop`, `Documents`, `Downloads`, `OneDrive`, `OneDrive\TechStoreAI-Backups`;
- el historial Git completo (`git log --all --pretty=format: --name-only`).

**Resultado:** solo existe `docs/ARCHITECTURE.md`. No hay `ARCHITECTURE_ADMIN_PANEL.md` en el repositorio, en el historial Git, en las rutas habituales ni en los respaldos consultados.

**Decisión de esta orden:** crear el documento en `docs/ARCHITECTURE_ADMIN_PANEL.md`, junto al documento arquitectónico principal. **Esta ubicación debe ser confirmada por el Director**, porque la orden lo menciona «en la ubicación actual del documento» y no había ninguna ubicación previa verificable.

---

## 3. Archivos modificados y creados

| Archivo | Acción | Versión | Fecha |
|---|---|---|---|
| `docs/ARCHITECTURE.md` | Modificado | 1.4 → **1.5** | 2026-12-09 |
| `docs/ARCHITECTURE_ADMIN_PANEL.md` | Creado | **1.0** | 2026-12-09 |
| `docs/reports/TECHSTORE-ARCH-DOCS-01-REPORT.md` | Creado | — | 2026-12-09 |

No se tocó ningún otro archivo. En particular, no se modificaron:

- código frontend ni backend;
- pruebas;
- `.env` ni `.env.example`;
- DynamoDB, LocalStack ni productos reales;
- recursos de Cloudinary;
- configuración de infraestructura;
- Git (sin commits, push ni deploy).

---

## 4. Secciones actualizadas en `docs/ARCHITECTURE.md` (v1.5)

| Sección | Cambio |
|---|---|
| Cabecera (estado, versión, fecha) | Versión 1.5, fecha 2026-12-09 y advertencia de que las evidencias son reportadas, no una auditoría independiente. |
| Registro de cambios | Nueva fila 1.5 con el alcance ADMIN-CHAT-03 / ARCH-DOCS-01. |
| §3 (nota inicial) | Se eliminó la afirmación de que «todas las tecnologías son previstas»; ahora describe el estado implementado. |
| §3.7 IA | Se documenta DeepSeek con `DEEPSEEK_BASE_URL`/`DEEPSEEK_MODEL` configurables y contrato compatible con OpenRouter, aclarando que **no** hay integración específica de OpenRouter verificada. |
| §3.10 Stack | Frontend, Tailwind, backend, DynamoDB Local, IA y Cloudinary pasan a estado «implementado». |
| §3.13 (nueva) | Almacenamiento de imágenes: SDK de Cloudinary, variables de entorno, `CloudinaryMediaStorage`, `CompositeMediaStorage`, metadatos, operaciones, límites (incl. 4096 × 4096 px) y conservación en baja lógica. |
| §5.1 Angular | Se añaden panel administrativo, borradores, tarjetas y modal accesible. |
| §6.2 Herramientas | Se sustituyen los contratos «previstos» por los implementados: parámetros reales de `search_products`, `get_product_details`, `check_product_stock` y `compare_products`, y sus resultados (`items`, `missing`, `appliedFilters`, `adjusted`). |
| §6.6 Búsqueda | Se fija el límite real de resultados (por defecto 5, máximo 10). |
| §7 Seguridad | El encabezado pasa de «implementación prevista» a «implementación». |
| §7.3 Imágenes | Se conserva la decisión histórica de F2.3 y se marca su ampliación por AD-17 (Cloudinary como escritura, local como compatibilidad). |
| §8 y §8.1 Estructura | Árbol y tabla actualizados con `features/admin`, `core/guards`, `core/utils`, servicios de imágenes, `docs/ARCHITECTURE_ADMIN_PANEL.md`, `docs/reports/`, `frontend/public/images` y la aclaración de que `backend/src/tools/` solo contiene un README (la implementación está en `ai/tools.ts`). Se corrige la nota que situaba todas las imágenes en `backend/var/media`. |
| §9.2 Contrato del chatbot | Se actualiza al contrato implementado: `resultType`, `alternatives`, `status` real y límites efectivos (8 productos y 3 alternativas en `ChatService`); se retira la nota de «contrato propuesto». |
| §9 flujo | El paso 13 refleja los seis campos reales de la respuesta (`conversationId`, `message`, `resultType`, `products`, `alternatives`, `status`). |
| §10.1 / §10.2 Alcance | Se añade el panel administrativo y se aclara que S3 sigue fuera de alcance pero se usa Cloudinary + local. |
| §12 (nueva) | Panel administrativo: autenticación, API, invariantes del CRUD, versionado, F-01, búsqueda, F-02 y gestión de imágenes. |
| §13 (nueva) | Borradores locales versionados y experiencia de login («Recuérdame», visibilidad de contraseña). |
| §14 (nueva) | Tarjetas del chatbot, imagen por defecto, botón «Ver producto», modal, cierre accesible y exclusión de eliminados. |
| Anexo A | AD-04 pasa a histórica (sustituida por AD-13); AD-09 se marca como ampliada por el contrato de §9.2; AD-16 pasa a «histórica, ampliada por AD-17»; se añaden AD-17 (Cloudinary), AD-18 (CRUD/versionado/búsqueda), AD-19 (borradores/login) y AD-20 (tarjetas/modal). |
| Anexo B | PD-06 se amplía a Cloudinary; se añade PD-07 (integración específica con OpenRouter no verificada). |

---

## 5. Contenido de `docs/ARCHITECTURE_ADMIN_PANEL.md` (v1.0)

| Sección | Contenido |
|---|---|
| 1 | Objetivo y alcance del panel administrativo. |
| 2 | Visión de componentes con diagrama Mermaid y stack implicado. |
| 3 | Autenticación y protección de rutas (frontend y backend). |
| 4 | API administrativa de productos, imágenes, usuarios y autenticación. |
| 5 | CRUD e invariantes (CREATE, READ, UPDATE, DELETE). |
| 6 | Versionado, condición atómica y productos heredados sin `version`. |
| 7 | Búsqueda server-side, `searchText`, debounce, cursor y estados. |
| 8 | Cloudinary, compatibilidad local, validaciones, operaciones y limitación transaccional. |
| 9 | Borradores locales: estructura, claves, ciclo de vida y conflicto. |
| 10 | «Recuérdame» y visibilidad de contraseña. |
| 11 | Matriz de evidencia, discrepancias y limitaciones. |
| 12 | Mapa de archivos implicados y pruebas citadas. |
| 13 | Tabla de coherencia con `docs/ARCHITECTURE.md`. |

Ambos documentos usan la misma terminología, las mismas claves de `localStorage`, los mismos límites y las mismas clasificaciones de evidencia. Se evita duplicar el detalle: el documento principal contiene la arquitectura completa y el del panel remite a él para las decisiones transversales.

---

## 6. Decisiones arquitectónicas documentadas

1. **Angular 20 standalone + Tailwind CSS 4**, backend Node.js 24 + Express + TypeScript estricto.
2. **DynamoDB Local 3.3.2 en Docker Desktop** (`127.0.0.1:9397`) mediante AWS SDK v3; backend como único intermediario.
3. **Cloudinary** como proveedor de escritura de imágenes nuevas, encapsulado en `CloudinaryMediaStorage`, con `CompositeMediaStorage` para compatibilidad local y sin migración destructiva.
4. **Catálogo como fuente de verdad** y herramientas del chatbot exclusivamente de lectura.
5. **CRUD administrativo con baja lógica** y versionado optimista obligatorio.
6. **Productos heredados sin `version` = versión 0**; solo `expectedVersion = 0` se acepta y materializa la versión 1 (F-01).
7. **Recálculo atómico de `searchText`** al cambiar nombre, marca o palabras clave (F-02).
8. **Búsqueda server-side** con debounce, cursor, reinicio de cursor e ignorado de respuestas obsoletas.
9. **Borradores versionados en `localStorage`**, separados por operación/producto, con `baseVersion` y conflicto explícito; sin binarios, contraseñas ni tokens.
10. **«Recuérdame» limitado al correo** y contraseña mostrable/ocultable sin almacenamiento.
11. **Tarjetas y modal del chatbot** con imagen local por defecto, galería, especificaciones y cierre por botón/fondo/`Escape`.
12. **Exclusión de productos con baja lógica** del catálogo público y del chatbot.

Las decisiones históricas AD-04 (AWS Emulator), AD-07 (S3 fuera del MVP), AD-12 (alcance limitado de T02) y AD-16 (almacenamiento local) se conservan. AD-04 y AD-16 se marcan como históricas; AD-13 y AD-17 documentan respectivamente la sustitución por DynamoDB Local y la ampliación a Cloudinary, sin borrar el registro original.

---

## 7. Evidencias consultadas

### 7.1 Código y configuración

- `backend/package.json`, `frontend/package.json` — versiones de Angular 20.3, Tailwind 4.3, Node `>=24`, SDK de Cloudinary y AWS SDK v3.
- `backend/src/config/env.ts` — variables de Cloudinary, DeepSeek, DynamoDB y `MEDIA_DIR`.
- `backend/src/ai/deepseek.ts` — contrato `chat/completions` con Tool Calling y URL/modelo configurables.
- `backend/src/routes/index.ts`, `backend/src/routes/admin-products.ts`, `backend/src/routes/products.ts` — superficie de endpoints y middleware.
- `backend/src/services/cloudinary-storage.ts`, `image-storage.factory.ts`, `media-storage.ts` — `CloudinaryMediaStorage`, `CompositeMediaStorage`, `LocalMediaStorage`.
- `backend/src/services/product-image.service.ts` — límites, alta, reemplazo, retirada y contrato F2.3-R1.
- `backend/src/services/admin-product.service.ts` — CRUD, `expectedVersion`, recálculo de `searchText` y 409.
- `backend/src/repositories/product.repository.ts` — condición de versión, `buildSearchText`, filtros y exclusión de eliminados.
- `backend/src/schemas/product.ts`, `backend/src/schemas/chat.ts` — proyecciones y contrato de respuesta.
- `backend/src/ai/tools.ts`, `backend/src/services/chat.service.ts` — herramientas de solo lectura, exclusión de eliminados y construcción de `products`.
- `frontend/src/app/app.routes.ts` — rutas `/admin` y `adminGuard`.
- `frontend/src/app/core/utils/product-draft.ts`, `admin-preferences.ts` — claves, esquema y límites de borradores y correo recordado.
- `frontend/src/app/features/admin/login/admin-login.component.ts` — «Recuérdame» y botón de ojo.
- `frontend/src/app/features/admin/products/admin-product-list.component.ts` — debounce de 300 ms, cursor, token de petición y estados.
- `frontend/src/app/features/admin/products/admin-product-form.component.ts` — alta, borradores, conflicto, selección/previsualización y subida posterior.
- `frontend/src/app/features/admin/products/admin-product-images.component.ts` — alta, reemplazo, retirada y principal.
- `frontend/src/app/features/catalog/product-card.component.ts`, `product-detail-modal.component.ts`, `frontend/src/app/features/chat/chat.component.ts` — tarjetas, imagen por defecto, modal y cierre.
- `Dockerfile`, `infra/aws-emulator/README.md`, `README.md` — contraste de infraestructura histórica y cifras desactualizadas.

### 7.2 Comprobaciones de entorno (solo lectura)

- `docker ps` mostró `amazon/dynamodb-local:3.3.2` con `127.0.0.1:9397->8000/tcp`.
- `backend/.env.example` enumera `CLOUDINARY_*`, `DEEPSEEK_*`, `AWS_ENDPOINT_URL`, etc. (solo nombres, sin valores).
- `git status` y `git log` usados para localizar el documento y verificar el alcance de los cambios.

### 7.3 Informes previos citados como fuente reportada

- `TECHSTORE-ADMIN-CHAT-03-REPORT.md` — 228/228 backend, 53/53 frontend, 33/33 E2E aislado.
- `TECHSTORE-CLOUDINARY-01-REPORT.md` y `TECHSTORE-CLOUDINARY-02-REPORT.md` — activación y verificación de Cloudinary real.

Estos datos se presentan como **reportados por el ejecutor**, no como auditoría independiente.

---

## 8. Discrepancias encontradas

| # | Discrepancia | Tratamiento |
|---|---|---|
| 1 | `ARCHITECTURE_ADMIN_PANEL.md` no existía en el repositorio ni en las rutas/buscadores consultados. | Se creó en `docs/ARCHITECTURE_ADMIN_PANEL.md`. **Requiere confirmación del Director.** |
| 2 | La orden indica «DynamoDB mediante LocalStack»; el entorno real usa DynamoDB Local 3.3.2 en Docker (`127.0.0.1:9397`). LocalStack fue descartado en T04-B. | La documentación refleja DynamoDB Local y conserva la historia de AWS Emulator/LocalStack. |
| 3 | La orden indica «proveedor de IA compatible con OpenRouter»; el código implementa DeepSeek con base URL y modelo configurables, sin integración específica de OpenRouter. | Se documenta la compatibilidad de contrato y se declara no verificada la integración OpenRouter (PD-07). |
| 4 | `docs/ARCHITECTURE.md` v1.4 contenía afirmaciones obsoletas: «todas las tecnologías de esta sección son previstas», «Herramientas previstas», «contrato propuesto» del chat, «estructura prevista», tabla de stack en estado «prevista» y referencias a AWS Emulator como entorno de desarrollo. | Corregidas o anotadas como históricas; se conserva la decisión original de F2.3 y se añaden AD-17…AD-20. |
| 5 | `README.md` sigue indicando AWS Emulator, 36 pruebas backend y 5 frontend, y referencia `ARCHITECTURE.md` v1.2. | **Fuera del alcance autorizado**: no se modificó; se registra aquí. |
| 6 | `Dockerfile` e `infra/aws-emulator/README.md` describen el AWS Emulator histórico. | **Fuera del alcance**: no se modificaron; se registra aquí. |
| 7 | La orden pide distinguir pruebas reportadas de auditorías independientes. | Se añadió una advertencia explícita en la cabecera y en las secciones de clasificación de evidencia de ambos documentos (§12–§14 de `ARCHITECTURE.md` y §11 del documento del panel). |

---

## 9. Aspectos no verificables en esta orden

1. **Estado actual de la cuenta de Cloudinary**: no se consultó ni modificó para no tocar recursos reales. La evidencia de Cloudinary real es la reportada por `TECHSTORE-CLOUDINARY-02` y `TECHSTORE-ADMIN-CHAT-03`.
2. **Respuestas en vivo del proveedor de IA**: no se ejecutó el chatbot. La documentación describe el contrato y el comportamiento del código, no una nueva prueba en vivo.
3. **Datos reales del catálogo**: no se consultó ni modificó DynamoDB; no se verificó el conteo de 24 productos en esta orden.
4. **Suites de pruebas**: no se re-ejecutaron. Las cifras 228/228 y 53/53 son las reportadas por ADMIN-CHAT-03.
5. **Diálogo nativo del selector de archivos**: no es automatizable con las herramientas usadas; sigue clasificado como **NO DETERMINABLE**.
6. **Borrador de edición en navegador**: se documenta como verificado por pruebas de componente según el informe previo, no por un recorrido manual completo en esta orden.
7. **Integración específica con OpenRouter**: no implementada ni verificada; solo se documenta la compatibilidad del contrato.

---

## 10. Cumplimiento de las restricciones

| Restricción | Cumplimiento |
|---|---|
| Modificar código frontend/backend | **No** se modificó. |
| Modificar pruebas | **No** se modificó. |
| Modificar `.env` / `.env.example` | **No** se modificó; `.env.example` ya figuraba modificado en el árbol de trabajo antes de esta orden. |
| Modificar DynamoDB/LocalStack/productos reales | **No** se accedió ni modificó. |
| Modificar recursos de Cloudinary | **No** se accedió ni modificó. |
| Ejecutar migraciones | **No** se ejecutó ninguna. |
| Crear funcionalidades nuevas | **No** se creó ninguna; solo documentación. |
| Commits, push o deploy | **No** se realizó ninguno. |
| Declarar cerradas F2.3, F2.3-R1 o ADMIN-02 | **No** se declararon cerradas; se indica expresamente que siguen abiertas. |
| Cambiar decisiones técnicas fuera del alcance | **No** se cambió ninguna; las históricas se conservan y las nuevas se documentan como implementadas, no como aprobadas. |
| Documentos autorizados | Solo se modificó/creó dentro de `docs/`: `ARCHITECTURE.md`, `ARCHITECTURE_ADMIN_PANEL.md` y el presente informe. |

**Verificación del alcance:** `git status --porcelain` confirma como cambios de esta orden únicamente:

```text
 M docs/ARCHITECTURE.md
?? docs/ARCHITECTURE_ADMIN_PANEL.md
?? docs/reports/
```

El árbol de trabajo ya contenía modificaciones y archivos no rastreados previos, ajenos a esta orden; no se tocaron.

---

## 11. Trazabilidad con la orden

| Apartado de la orden | Dónde se documenta |
|---|---|
| A. Arquitectura general | `ARCHITECTURE.md` §3.1–§3.10, §4, §5, §6; `ARCHITECTURE_ADMIN_PANEL.md` §2. |
| B. Almacenamiento de imágenes | `ARCHITECTURE.md` §3.13, §7.3, AD-17; `ARCHITECTURE_ADMIN_PANEL.md` §8. |
| C. Panel administrativo | `ARCHITECTURE.md` §12, AD-18; `ARCHITECTURE_ADMIN_PANEL.md` §3–§7. |
| D. Borradores y autenticación | `ARCHITECTURE.md` §13, AD-19; `ARCHITECTURE_ADMIN_PANEL.md` §9–§10. |
| E. Chatbot y catálogo | `ARCHITECTURE.md` §14, AD-20; `ARCHITECTURE_ADMIN_PANEL.md` §12 (referencia de archivos). |
| Reglas de documentación | Cabeceras de ambos documentos, §11 del documento del panel y este informe §7–§9. |
| Verificación final | Este informe §3, §10 y §12. |

---

## 12. Conclusión

La documentación arquitectónica refleja el estado implementado y las verificaciones reportadas, con separación explícita entre diseño histórico, implementación actual, evidencia reportada y limitaciones. Los dos documentos son coherentes entre sí y trazables al código revisado.

**La aceptación final corresponde exclusivamente al Director Alex Salvatierra.** Esta orden no declara cerradas F2.3, F2.3-R1 ni ADMIN-02, y no autoriza implementar, corregir ni ampliar funcionalidades.
