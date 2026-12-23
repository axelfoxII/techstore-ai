# INFORME T07-R2 — CORRECCIÓN DE HALLAZGOS Y VERIFICACIÓN FUNCIONAL

**Código:** INF-T07-R2-2026-12-03
**Fecha:** 3 de diciembre de 2026
**Director:** Alex Salvatierra
**Ejecutor:** Deep / OpenCode
**Orden:** `ORD-T07-R2-TECHSTORE-AI-2026-12-03`
**Naturaleza:** Corrección técnica limitada + pruebas de regresión

---

## 1. Hallazgos abordados

| ID | Severidad (T07-R1) | Hallazgo | Estado R2 |
|---|---|---|---|
| H-01 | ALTO | `search_products` aceptaba `cpu` y `ramGb`, pero el repositorio los ignoraba. | **CORREGIDO Y VERIFICADO** |
| H-02 | MEDIO | El saneamiento solo cubría precios con `$n`/`n USD`; specs, stock e IDs podían contradecirse. | **CORREGIDO Y VERIFICADO** (LLM simulado) |
| H-03 | MEDIO | Contrato de filtros incoherente entre herramienta, API HTTP y repositorio. | **CORREGIDO Y VERIFICADO** |
| H-04 | MEDIO | `compare_products` no estaba demostrado de extremo a extremo con DynamoDB real. | **CORREGIDO Y VERIFICADO** |

No se abordaron otros hallazgos de T07-R1 (H-05 a H-17) por estar fuera del alcance autorizado. Permanecen como deuda residual (§7).

---

## 2. Archivos modificados

### 2.1 Archivos tocados por T07-R2

| # | Archivo | Tipo | Motivo |
|---:|---|---|---|
| 1 | `README.md` | Modificado | Documentar el contrato de filtros y los nuevos comandos/pruebas. |
| 2 | `backend/package.json` | Modificado | Script `db:verify-chat`. |
| 3 | `backend/src/schemas/product.ts` | Modificado | Contrato único de filtros (`cpu`, `ramGb`, `screenInches`). |
| 4 | `backend/src/schemas/tools.ts` | Modificado | Argumentos de `search_products` alineados con el contrato. |
| 5 | `backend/src/ai/tools.ts` | Modificado | Declaración de `screenInches` y límites alineados. |
| 6 | `backend/src/repositories/product.repository.ts` | Modificado | Aplicación real de filtros de specs + paginación sin pérdida. |
| 7 | `backend/src/services/chat.service.ts` | Modificado | Separación robusta entre hechos y explicación generada. |
| 8 | `backend/tests/helpers.ts` | Modificado | `FakeRepository` aplica `cpu`, `ramGb` y `screenInches`. |
| 9 | `backend/tests/tools.test.ts` | Modificado | Pruebas H-01/H-03. |
| 10 | `backend/tests/api.test.ts` | Modificado | Pruebas HTTP de filtros y validación estricta. |
| 11 | `backend/tests/chat.service.test.ts` | Modificado | Pruebas H-02 con hechos contradictorios. |
| 12 | `backend/src/scripts/verify-chat-compare.ts` | **Nuevo** | Verificación H-04 de extremo a extremo. |
| 13 | `frontend/src/app/features/catalog/product-card.component.spec.ts` | **Nuevo** | Presentación Angular de la comparación. |
| 14 | `docs/T07_R2_INFORME_CORRECCIONES.md` | **Nuevo** | Este informe. |

### 2.2 Archivos expresamente NO modificados

`ARCHITECTURE.md`, `GUIA_ESTUDIANTES.md`, `Dockerfile`, certificado `.crt`, `backend/.env`, catálogo `backend/src/data/products.ts`, scripts de seed y tabla. Hashes fijos re-verificados al final (§6.4).

---

## 3. Descripción de las correcciones

### 3.1 H-01 — Filtros CPU y RAM reales

**Antes:** `cpu` y `ramGb` se validaban en `schemas/tools.ts`, pero `productFiltersSchema` no los declaraba y el repositorio no los aplicaba. El `...rest` del ejecutor ocultaba el error de tipos y el `FakeRepository` tampoco los filtraba.

**Ahora:**

- `productFiltersSchema` declara `cpu`, `ramGb` y `screenInches`; la API HTTP y la herramienta comparten el mismo tipo `ProductFilters`.
- `DynamoProductRepository` aplica los filtros de specs sobre cada fila leída de DynamoDB:
  - `cpu`: subcadena sin distinguir mayúsculas sobre `specs.cpu`.
  - `ramGb`: igualdad exacta sobre `specs.ramGb`.
  - `screenInches`: igualdad exacta sobre `specs.screenInches`.
- Los filtros se combinan con categoría, precio y disponibilidad en la misma consulta lógica.
- La paginación se reescribió: se pide a DynamoDB exactamente lo que falta y se itera hasta reunir el límite o agotar la tabla. Así una coincidencia que no está en la primera página no se pierde.
- No se generan productos: solo se descartan filas que no cumplen; todo resultado proviene de DynamoDB.

**Criterio de aceptación verificado:** `categoría=laptop`, `cpu=Ryzen 7`, `ramGb=16`, `maxPrice=700`, `inStockOnly=true` devuelve **0 productos**. No existe ninguna laptop Ryzen 7 de 16 GB por ≤ 700 USD en el catálogo (lap-002 cuesta 899), por lo que el resultado vacío es correcto.

### 3.2 H-02 — Integridad de respuestas comerciales

Se sustituyó el saneamiento por expresiones regulares de precios por una **separación de canales**:

| Canal | Origen | Uso |
|---|---|---|
| Hechos comerciales | `products` construidos exclusivamente desde DynamoDB (`toProductView`) | Precio, specs, stock, `inStock` e ID que pinta Angular. |
| Texto del asistente | Modelo + backend | Solo explicación cualitativa; nunca es fuente de datos comerciales. |

Reglas implementadas en `chat.service.ts`:

1. El mensaje base siempre lo construye el backend con el conteo y los nombres reales de los productos. No incluye precios, specs ni stock.
2. La explicación del modelo solo se anexa si supera `isSafeExplanation`.
3. Si la explicación contiene **cualquier** cifra, símbolo de moneda, término de precio/stock/disponibilidad, unidad, especificación, marca de CPU/GPU, identificador o término comercial, se descarta por completo.
4. Si no hay productos, el mensaje es el de `no_results`; nunca se usa el texto del modelo.
5. El prompt del sistema refuerza que el modelo no escriba cifras ni specs.

No es un corrector semántico de lenguaje natural: es una política conservadora de “si hay duda, se descarta”. La garantía fuerte es estructural: aunque el texto se colara, Angular no obtiene precio/specs/stock de él, sino de `products`.

**Pruebas simuladas exigidas:** precio falso (`800 dólares`), RAM falsa (`32 GB`), CPU falsa (`Ryzen 9`), stock falso (`agotado`) e ID falso (`lap-999`). Todos fueron descartados del mensaje; los `products` conservaron los valores reales.

### 3.3 H-03 — Contrato único de filtros

Contrato documentado en `README.md` y aplicado por igual en `GET /api/products` y `search_products`:

| Filtro | Tipo | Comportamiento |
|---|---|---|
| `category` | enum | Igualdad exacta. |
| `cpu` | texto 2–40 | Subcadena sin distinguir mayúsculas sobre `specs.cpu`. |
| `ramGb` | entero 4–128 | Igualdad exacta. |
| `screenInches` | número 8–60 | Igualdad exacta. |
| `minPrice` / `maxPrice` | número 0–100000 | Rango inclusivo; `minPrice ≤ maxPrice`. |
| `inStockOnly` | booleano | `stock > 0`. |
| `q` | texto 1–80 | Subcadena sobre nombre, marca, categoría y palabras clave. La herramienta lo recibe como `query`. |
| `limit` | entero | 1–50 en API; 1–10 en herramienta. |
| `cursor` | texto | Solo API; paginación opaca. |

- Los esquemas son `.strict()`: un parámetro no admitido produce `400 VALIDATION_ERROR` (API) o `INVALID_ARGUMENTS` (herramienta), nunca se ignora.
- Se añadió `screenInches` a la definición JSON de la herramienta.
- Se alinearon los máximos de precio (100000) entre herramienta y API.

### 3.4 H-04 — Comparación de extremo a extremo

Se añadió `backend/src/scripts/verify-chat-compare.ts` y el comando `npm run db:verify-chat`. El script recorre la cadena completa:

1. `POST /api/chat` con Express real (supertest) y petición del chatbot.
2. `ChatService` y bucle de herramientas.
3. Validación Zod de `compare_products`.
4. `DynamoProductRepository` real.
5. AWS Emulator en `https://127.0.0.1:9297`.
6. Respuesta estructurada `ChatResponse`.
7. Presentación Angular mediante `ProductCardComponent` (pruebas Karma).

Casos cubiertos: dos IDs existentes (`lap-002`, `mon-002`), un ID inexistente (`lap-999`) y entrada inválida (un solo ID). Los precios, stock y specs de la respuesta se compararon campo a campo contra una lectura independiente de DynamoDB.

---

## 4. Pruebas ejecutadas y resultados

Todos los comandos se ejecutaron realmente. No se declara ninguna prueba sin salida.

### 4.1 Backend

```text
cd backend
npm run typecheck   → OK (sin errores)
npm test            → 5 archivos, 36 pruebas, 36 passed
npm run build       → OK (tsc -p tsconfig.json)
```

| Archivo | Antes | Ahora | Nuevas pruebas |
|---|---:|---:|---|
| `tests/schemas.test.ts` | 5 | 5 | — |
| `tests/tools.test.ts` | 7 | 11 | 4 (H-01/H-03) |
| `tests/chat.service.test.ts` | 7 | 9 | 2 (H-02) |
| `tests/api.test.ts` | 8 | 10 | 2 (H-03) |
| `tests/deepseek.test.ts` | 1 | 1 | — |
| **Total** | **28** | **36** | **8** |

Casos nuevos destacados:

- Ryzen 7 + 16 GB + máx. 700 → lista vacía.
- Ryzen 7 + 16 GB + máx. 1000 → solo `lap-002`.
- `screenInches=27` en monitores → `mon-002`, `mon-003`, `mon-005`.
- API HTTP con los mismos filtros → mismo resultado.
- `foo=bar` y `minPrice>maxPrice` → `400 VALIDATION_ERROR`.
- Herramienta con filtro desconocido o rango invertido → `INVALID_ARGUMENTS`.
- Explicaciones con precio, RAM, CPU, stock e ID falsos → descartadas.
- Explicación puramente cualitativa → conservada.

### 4.2 DynamoDB / emulador

```text
npm run db:verify        → 6/6 comprobaciones correctas
npm run db:verify-chat   → 14/14 comprobaciones correctas
```

Evidencia de `db:verify-chat`:

```text
PASS | chat compare_products (2 IDs reales) | status=ok ids=lap-002,mon-002
PASS | datos estructurados coinciden con DynamoDB | 2 fila(s) leídas de DynamoDB
PASS | texto del modelo no introduce hechos falsos | message="Encontré 2 productos..."
PASS | chat compare_products con ID inexistente | ids=lap-002
PASS | chat compare_products con entrada inválida | status=no_results products=0
PASS | validación de argumentos (1 ID) | code=INVALID_ARGUMENTS
PASS | herramienta reporta IDs ausentes | missing=lap-999
PASS | DynamoDB: Ryzen 7 + 16 GB + máx. 700 no devuelve incumplidores | 0 resultado(s)
PASS | DynamoDB: Ryzen 7 + 16 GB devuelve lap-002 sin incumplidores | lap-002
PASS | DynamoDB: paginación encuentra una coincidencia fuera de la primera página | lap-007
PASS | HTTP + DynamoDB: mismos filtros, mismo resultado vacío | status=200 items=0
PASS | HTTP: parámetro no admitido rechazado | status=400 code=VALIDATION_ERROR
PASS | POST /api/chat + compare_products + DynamoDB | status=200 ids=lap-002,mon-002
PASS | POST /api/chat descarta hechos falsos del modelo | message="Encontré 2 productos..."
```

La prueba de paginación es relevante: con `limit=1`, `cpu=Core i7`, `ramGb=32` se encuentra `lap-007`, que no está en la primera página del GSI. Esto demuestra que el bucle de paginación no pierde coincidencias.

### 4.3 Frontend

```text
cd frontend
npx ng test --watch=false --browsers=ChromeHeadless  → 5/5 SUCCESS
npm run build                                       → 325.92 kB (88.62 kB transfer)
```

| Prueba | Resultado |
|---|---|
| `App` (2 pruebas existentes) | 2/2 |
| `ProductCardComponent` (nuevas) | 3/3 |
| **Total** | **5/5** |

Las pruebas nuevas presentan `lap-002` y `mon-002` con los mismos datos validados contra DynamoDB: nombre, `$899`/`$249`, CPU, RAM, panel, pulgadas y disponibilidad. También verifican el estado `Agotado` con stock 0.

---

## 5. Evidencia de comparación de extremo a extremo

| Capa | Evidencia | Clasificación |
|---|---|---|
| Petición del chatbot | `POST /api/chat` vía supertest → 200 | DEMOSTRADO |
| Orquestador | `ChatService` ejecuta `compare_products` y recoge productos | DEMOSTRADO |
| Validación de argumentos | 1 ID → `INVALID_ARGUMENTS`; ID inexistente → `missing: ["lap-999"]` | DEMOSTRADO |
| Repositorio real | `DynamoProductRepository.getByIds` → `BatchGetItem` | DEMOSTRADO |
| DynamoDB | AWS Emulator 1.0.1036, tabla `TechStoreProducts` activa | DEMOSTRADO |
| Respuesta estructurada | 2 productos con precio/stock/specs idénticos a DynamoDB | DEMOSTRADO |
| Presentación Angular | 3 pruebas de `ProductCardComponent` en Karma/ChromeHeadless | DEMOSTRADO |

La comparación usada fue `lap-002` (`TechBook Pro 14`, 899 USD, stock 8) y `mon-002` (`VisionView 27 QHD`, 249 USD, stock 14). Ambas filas se leyeron de DynamoDB en la misma ejecución.

---

## 6. Inventario Git exacto

### 6.1 Resolución de la discrepancia 42 / 43

La confusión de T07-R1 provino de mezclar dos formas de contar:

- `git status --short` **colapsa** directorios no versionados: muestra una entrada por directorio.
- `git status --porcelain -uall` **enumera cada archivo**.

Cifras exactas:

| Momento | Entradas colapsadas | Archivos reales (`-uall`) |
|---|---:|---:|
| T07 + informe R1 (inicio de R2) | **42** | **49** = 16 modificados + 33 nuevos |
| T07-R2 antes de este informe | **43** | **51** = 16 modificados + 35 nuevos |
| T07-R2 con este informe | **44** | **52** = 16 modificados + 36 nuevos |

Por tanto: **no eran 43 archivos**. El “43” del resumen de R1 era una suma mixta (16 + 26 entradas colapsadas + 1 informe). El inventario reproducible es el de `-uall`.

### 6.2 Archivos modificados (16, todos de T07)

```text
README.md
backend/.env.example
backend/package-lock.json
backend/package.json
backend/src/app.ts
backend/src/config/env.ts
backend/src/controllers/health.controller.ts
backend/src/middleware/error-handler.ts
backend/src/routes/health.ts
backend/src/routes/index.ts
backend/src/server.ts
frontend/src/app/app.config.ts
frontend/src/app/app.html
frontend/src/app/app.spec.ts
frontend/src/app/app.ts
infra/aws-emulator/README.md
```

### 6.3 Archivos nuevos (36)

**Backend — código (20):**

```text
backend/src/ai/deepseek.ts
backend/src/ai/tools.ts
backend/src/controllers/chat.controller.ts
backend/src/controllers/products.controller.ts
backend/src/data/products.ts
backend/src/errors.ts
backend/src/repositories/product.repository.ts
backend/src/routes/chat.ts
backend/src/routes/products.ts
backend/src/schemas/chat.ts
backend/src/schemas/product.ts
backend/src/schemas/tools.ts
backend/src/scripts/seed-products.ts
backend/src/scripts/setup-table.ts
backend/src/scripts/verify-chat-compare.ts
backend/src/scripts/verify-emulator.ts
backend/src/services/chat.service.ts
backend/src/services/conversation.store.ts
backend/src/services/health.service.ts
backend/src/services/product.service.ts
```

**Backend — pruebas y configuración (7):**

```text
backend/tests/api.test.ts
backend/tests/chat.service.test.ts
backend/tests/deepseek.test.ts
backend/tests/helpers.ts
backend/tests/schemas.test.ts
backend/tests/tools.test.ts
backend/vitest.config.ts
```

**Frontend (5):**

```text
frontend/src/app/core/models/product.model.ts
frontend/src/app/core/services/chat.service.ts
frontend/src/app/features/catalog/product-card.component.spec.ts
frontend/src/app/features/catalog/product-card.component.ts
frontend/src/app/features/chat/chat.component.ts
```

**Documentación (4):**

```text
docs/T06_INFORME_PREPARACION_TECNICA.md
docs/T07_INFORME_IMPLEMENTACION.md
docs/T07_R1_INFORME_AUDITORIA.md
docs/T07_R2_INFORME_CORRECCIONES.md
```

### 6.4 Integridad

```text
git log --oneline  →  12665a2 (único commit; sin commits nuevos)
```

| Archivo | SHA-256 | Estado |
|---|---|---|
| `docs/ARCHITECTURE.md` | `E978F081…E3D0AC` | Intacto |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB7…0C76BA` | Intacto |
| `Dockerfile` | `DC1B4E40…E05AB8` | Intacto e ignorado |
| Certificado `.crt` | `B1C286EB…583F1B` | Intacto e ignorado |
| `backend/.env` | — | Ignorado por Git |

No se detectaron secretos en archivos versionados. No se realizaron commits ni operaciones Git de escritura.

---

## 7. Riesgos y limitaciones pendientes

| ID | Riesgo / limitación | Severidad | Estado |
|---|---|---|---|
| L-01 | La API real de DeepSeek no se ejercitó: sin `DEEPSEEK_API_KEY`. H-02 se verificó con LLM simulado, como exige la orden. | — | **NO DETERMINABLE** |
| L-02 | El filtrado de specs se hace en memoria sobre filas de DynamoDB, no con `FilterExpression` anidado. Es correcto y no inventa datos, pero con catálogos grandes implicaría más lecturas. | BAJA | Aceptado para MVP (24 productos) |
| L-03 | `cpu` usa subcadena; `ramGb`/`screenInches` usan igualdad exacta. Está documentado, pero no hay búsqueda por rango de RAM o pulgadas. | BAJA | Contrato definido |
| L-04 | `q` busca en nombre, marca, categoría y palabras clave; no en `description` ni `specs`. | BAJA | Documentado |
| L-05 | El saneamiento H-02 es una denylist conservadora, no análisis semántico. La separación estructural (hechos solo desde `products`) es la garantía principal. | BAJA | Aceptado |
| L-06 | Persisten hallazgos de R1 fuera de alcance: JSON malformado → 500 (H-05), `UnprocessedItems/Keys` sin reintento (H-06), sin rate limiting (H-12), 8 specs máximo en tarjeta (H-13). | BAJA/MEDIA | PENDIENTE (futuro) |
| L-07 | La prueba Angular usa fixtures con los mismos valores validados contra DynamoDB; no es un navegador contra backend vivo. | BAJA | Cubierto por capas |
| L-08 | El emulador es en memoria: al reiniciarlo se pierden tabla y datos. | MEDIA | Operativo (re-ejecutar `db:setup`/`db:seed`) |

---

## 8. Clasificación de evidencia

| Evidencia | Clasificación |
|---|---|
| Correcciones de código H-01/H-02/H-03 | **DEMOSTRADO** (inspección + pruebas ejecutadas) |
| 36 pruebas backend en verde | **DEMOSTRADO** |
| 5 pruebas frontend en verde | **DEMOSTRADO** |
| `db:verify` 6/6 | **DEMOSTRADO** |
| `db:verify-chat` 14/14 | **DEMOSTRADO** |
| Comparación `lap-002`/`mon-002` contra DynamoDB | **DEMOSTRADO** |
| Presentación Angular de esos datos | **DEMOSTRADO** |
| Typecheck y build backend | **DEMOSTRADO** |
| Build frontend 325.92 kB | **DEMOSTRADO** |
| Integridad de archivos fijos | **DEMOSTRADO** |
| Chat con DeepSeek real | **NO DETERMINABLE** (sin clave) |
| Estado del emulador tras un reinicio futuro | **NO DETERMINABLE** |

No se usa la etiqueta REPORTADO para ningún criterio de cierre de R2: todo lo declarado se ejecutó en esta sesión.

---

## 9. Dictamen técnico final

### DICTAMEN: **APTO PARA APROBACIÓN DE CIERRE**

**Este dictamen es técnico y no sustituye la aprobación del Director.**

Justificación:

- **H-01 CORREGIDO Y VERIFICADO:** los filtros `cpu`, `ramGb` y `screenInches` se aplican sobre datos reales; el caso Ryzen 7 + 16 GB + ≤700 devuelve vacío y no se pierden coincidencias por paginación.
- **H-02 CORREGIDO Y VERIFICADO:** precios, RAM, CPU, stock e IDs falsos simulados no llegan al mensaje; los hechos comerciales solo se renderizan desde `products` de DynamoDB.
- **H-03 CORREGIDO Y VERIFICADO:** un único contrato de filtros, documentado y probado en API y herramienta; parámetros no admitidos fallan con error claro.
- **H-04 CORREGIDO Y VERIFICADO:** comparación de extremo a extremo por `POST /api/chat`, orquestador, Zod, repositorio real, emulador, respuesta estructurada y presentación Angular.
- **Regresión:** 36/36 backend, 5/5 frontend, 6/6 `db:verify`, 14/14 `db:verify-chat`, typecheck y builds correctos.
- **Inventario Git coherente:** 16 modificados + 36 nuevos = 52 archivos con `-uall`; 44 entradas colapsadas. Sin commits.
- **Sin modificaciones fuera de alcance.**

### Condición única para la demo

Configurar `DEEPSEEK_API_KEY` y ejecutar una conversación real antes de la demostración. Es el único punto **NO DETERMINABLE** y no afecta a las correcciones H-01 a H-04, que están verificadas con LLM simulado y DynamoDB real.

---

## 10. Control de cierre

- Informe creado: `docs/T07_R2_INFORME_CORRECCIONES.md`.
- Sin commits.
- Sin claves reales.
- Sin despliegues.
- Sin cambios en `ARCHITECTURE.md`, `GUIA_ESTUDIANTES.md`, `Dockerfile`, certificado, `.env` ni catálogo.
- Emulador: solo lecturas y pruebas; no se ejecutaron seeds en R2.

**ESTADO: T07-R2 COMPLETADO — STOP ABSOLUTO.**
