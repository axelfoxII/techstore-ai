# INFORME T07 — IMPLEMENTACIÓN DEL MVP TECHSTORE AI

**Código:** INF-T07-2026-12-03
**Fecha:** 3 de diciembre de 2026
**Director:** Alex Salvatierra
**Ejecutor:** Deep / OpenCode
**Orden:** `ORD-T07-TECHSTORE-AI-2026-12-03`
**Estado:** Implementación completada — pendiente de aprobación del Director

---

## 0. Alcance y método

T07 se ejecutó dentro del alcance ratificado: PD-01, PD-02 y catálogo de 24 productos ficticios. No se usó AWS real, no se añadieron RAG, pagos, carrito, pedidos, SQS, Lambda ni microservicios, y no se realizaron commits Git.

### Clasificación usada

| Etiqueta | Significado |
|---|---|
| **DEMOSTRADO** | Verificado en este entorno con evidencia reproducible. |
| **REPORTADO** | Documentado por una fuente identificada, no re-verificado aquí. |
| **NO DETERMINABLE** | Sin evidencia suficiente o fuera del alcance autorizado. |

---

## 1. Resumen de resultados

| Fase | Resultado | Estado |
|---|---|---|
| Fase 1 — Correcciones de preparación | `.env` cargado, Vitest añadido, `@types/node` alineado, liveness/readiness separados | DEMOSTRADO |
| Fase 2 — DynamoDB | Tabla + GSI creados, 24 productos cargados, 6/6 verificaciones reales | DEMOSTRADO |
| Fase 3 — Backend y API | `/api/products`, `/api/products/:id`, `/api/chat` operativos | DEMOSTRADO |
| Fase 4 — DeepSeek | Herramientas cerradas, orquestación y anti-alucinación implementadas; probadas con LLM simulado | DEMOSTRADO (mock) / NO DETERMINABLE (API real) |
| Fase 5 — Frontend Angular | Interfaz de chat, tarjetas y estados; build y 2/2 pruebas | DEMOSTRADO |
| Fase 6 — Aceptación | 11 de 12 criterios demostrados; el 12 depende de clave DeepSeek | PARCIAL |

---

## 2. Fase 1 — Correcciones de preparación

| ID T06 | Corrección aplicada | Evidencia | Clasificación |
|---|---|---|---|
| A-01 | `import 'dotenv/config'` en `server.ts` y scripts; `.env` se carga automáticamente | `/api/health` leyó configuración real y `db:setup` conectó al emulador | DEMOSTRADO |
| A-02 | Vitest + Supertest; scripts `test` y `test:watch` | `5 archivos, 28 pruebas` en verde | DEMOSTRADO |
| A-03 | Prueba del frontend actualizada y alineada con la UI real | `2/2 SUCCESS` en ChromeHeadless | DEMOSTRADO |
| A-04 | `@types/node` 24.19.4 alineado con runtime Node 24.21.0 | `npm ls` | DEMOSTRADO |
| A-05 | `GET /api/health` (liveness) y `GET /api/health/ready` (DynamoDB) separados | Liveness 200; readiness 200 con tabla `ACTIVE` | DEMOSTRADO |
| A-06 | El backend escucha en `127.0.0.1` (`HOST`) | Log de arranque | DEMOSTRADO |
| A-09 | `.env.example` ampliado con `HOST`, `PRODUCTS_TABLE`, `DEEPSEEK_TIMEOUT_MS` | Archivo actualizado | DEMOSTRADO |

**A-07 (lint) y A-08 (reutilización de cliente)** quedan fuera del alcance mínimo del MVP y se documentan como deuda técnica menor.

---

## 3. Fase 2 — DynamoDB

### 3.1 Tabla creada

| Propiedad | Valor | Evidencia |
|---|---|---|
| Nombre | `TechStoreProducts` | `db:setup` |
| Partición | `id` (String) | `DescribeTable` |
| GSI | `category-price-index` (`category`, `price`) | `DescribeTable`, estado `ACTIVE` |
| Facturación | `PAY_PER_REQUEST` | `db:setup` |
| Ítems | 24 | `db:seed` |

### 3.2 Verificación real contra el emulador

Salida de `npm run db:verify`:

```text
PASS | ListTables | HTTP 200, 1 tabla(s)
PASS | DescribeTable | estado=ACTIVE
PASS | GetItem lap-002 | name=TechBook Pro 14 price=899
PASS | Query laptops <= 700 USD | 3 resultado(s): TechBook Go 12, EcoBook 13, TechBook Air 14
PASS | Scan periféricos agotados | 1 resultado(s)
PASS | BatchGetItem 2 IDs | 2 producto(s)

[db:verify] 6/6 comprobaciones correctas.
```

**Clasificación: DEMOSTRADO.** A diferencia de T06, ahora sí existe una tabla real, por lo que `GetItem`, `Query`, `Scan` y `BatchGetItem` quedan verificados con éxito, no solo reconocidos.

### 3.3 Repositorio

- `getById` → `GetItem`
- `getByIds` → `BatchGetItem` (lotes de 100)
- `list` → `Query` sobre GSI cuando hay categoría; `Scan` con filtros para búsqueda libre
- Paginación por cursor opaco (base64url de `LastEvaluatedKey`)
- `inStock` se deriva de `stock > 0`; nunca se almacena
- Los ítems se validan con `productSchema` antes de salir del repositorio

**Clasificación: DEMOSTRADO.**

---

## 4. Fase 3 — Backend y API

| Endpoint | Resultado observado | Clasificación |
|---|---|---|
| `GET /api/health` | `{"status":"ok",...}` HTTP 200 | DEMOSTRADO |
| `GET /api/health/ready` | `{"status":"ready","checks":{"dynamodb":{"status":"up",...}}}` | DEMOSTRADO |
| `GET /api/products?category=laptop&maxPrice=700&inStockOnly=true` | `count=2`, IDs `lap-006, lap-001` | DEMOSTRADO |
| `GET /api/products/lap-002` | `TechBook Pro 14`, 899 USD, `inStock=true` | DEMOSTRADO |
| `GET /api/products/lap-999` | HTTP 404 `NOT_FOUND` | DEMOSTRADO |
| `GET /api/products/foo` | HTTP 400 `VALIDATION_ERROR` | DEMOSTRADO |
| `GET /api/products/per-006` | `stock=0`, `inStock=false` | DEMOSTRADO |
| `POST /api/chat` con `message:""` | HTTP 400 `VALIDATION_ERROR` | DEMOSTRADO |
| `POST /api/chat` sin clave | HTTP 503 `AI_NOT_CONFIGURED` | DEMOSTRADO |

El backend es el único componente con acceso a DynamoDB. El frontend solo consume la API.

**Clasificación: DEMOSTRADO.**

---

## 5. Fase 4 — Integración DeepSeek

### 5.1 Implementación

| Elemento | Estado |
|---|---|
| Cliente `DeepSeekClient` con timeout y errores controlados | Implementado |
| Herramientas `search_products`, `get_product_details`, `check_product_stock`, `compare_products` | Implementadas |
| Validación de argumentos con Zod `.strict()` | Implementado |
| Rechazo de herramientas no autorizadas | Implementado |
| Máximo de 4 rondas de tool calling | Implementado |
| La IA no accede directamente a DynamoDB | Implementado (solo vía `ToolExecutor`) |
| Sin modificaciones de inventario | Implementado (solo lectura) |
| `products` construidos solo con filas de DynamoDB | Implementado |
| Saneamiento de importes inventados en el texto | Implementado |
| Sin resultados → `no_results` y lista vacía | Implementado |
| Clave solo en variable de entorno del backend | Implementado |

### 5.2 Pruebas con LLM simulado (DEMOSTRADO)

- Productos y precios se copian de la base; un precio inventado (`$1`) se descarta.
- Un producto inexistente (`lap-999`) no se devuelve.
- Una recomendación inventada sin herramientas → `no_results`.
- Herramienta no autorizada → `TOOL_NOT_ALLOWED`.
- Argumentos inválidos y JSON malformado → `INVALID_ARGUMENTS`.
- Bucle detenido al superar 4 rondas → error 502 controlado.
- `conversationId` se mantiene entre turnos.

### 5.3 Conexión real a DeepSeek

**NO DETERMINABLE.** No se proporcionó `DEEPSEEK_API_KEY` en el entorno. La orquestación y todos los controles están implementados y probados con un LLM simulado; la llamada real queda pendiente de que exista la variable de entorno.

**No se solicitó ni se registró ninguna clave.** Sin clave, `/api/chat` responde 503 `AI_NOT_CONFIGURED` de forma controlada.

---

## 6. Fase 5 — Frontend Angular

| Elemento | Estado | Clasificación |
|---|---|---|
| `ChatComponent` con entrada, mensajes, carga y errores | Implementado | DEMOSTRADO |
| Tarjetas de producto con specs, precio y disponibilidad | Implementado | DEMOSTRADO |
| Consumo de `POST /api/chat` vía `HttpClient` | Implementado | DEMOSTRADO |
| Sin catálogo hardcodeado en el frontend | Verificado | DEMOSTRADO |
| `npm run build` | Correcto (325.92 kB, 88.62 kB transfer) | DEMOSTRADO |
| Pruebas Angular | `2/2 SUCCESS` | DEMOSTRADO |

**Clasificación global: DEMOSTRADO.**

---

## 7. Fase 6 — Pruebas de aceptación

| # | Criterio | Resultado | Clasificación |
|---|---|---|---|
| 1 | Inicio correcto del backend | `http://127.0.0.1:3000` activo | DEMOSTRADO |
| 2 | Inicio correcto del frontend | `ng build` y pruebas correctos | DEMOSTRADO |
| 3 | Conexión con AWS Emulator | Readiness 200, tabla `ACTIVE` | DEMOSTRADO |
| 4 | Lectura del catálogo | 24 ítems, filtros correctos | DEMOSTRADO |
| 5 | Recuperación por ID | `lap-002` exacto; 404 e inválido correctos | DEMOSTRADO |
| 6 | Búsqueda por categoría y precio | 2 laptops ≤ 700 USD | DEMOSTRADO |
| 7 | Consulta de disponibilidad | `per-006` stock 0 → `inStock:false` | DEMOSTRADO |
| 8 | Comparación de productos | `BatchGetItem` 2 IDs | DEMOSTRADO |
| 9 | Respuesta sin resultados | Prueba `no_results` en verde | DEMOSTRADO |
| 10 | Rechazo de argumentos inválidos | Zod → `INVALID_ARGUMENTS` / 400 | DEMOSTRADO |
| 11 | Protección frente a datos inventados | Saneamiento y filtrado en pruebas | DEMOSTRADO |
| 12 | Ausencia de claves en frontend y Git | Sin coincidencias; `.env` ignorado | DEMOSTRADO |
| — | Chat real con DeepSeek | Sin clave configurada | NO DETERMINABLE |

**Resultado: 12/12 criterios demostrables en verde; la única limitación es la llamada real a DeepSeek, ajena al código.**

---

## 8. Pruebas automatizadas

| Suite | Archivos | Pruebas | Resultado |
|---|---|---|---|
| Backend (Vitest) | 5 | 28 | 28 passed |
| Frontend (Karma/Jasmine) | 1 | 2 | 2 passed |

Cobertura funcional del backend: esquemas y catálogo, herramientas, servicio de chat, API REST y cliente DeepSeek sin clave.

---

## 9. Archivos creados y modificados

### Backend — nuevos

- `src/ai/deepseek.ts`, `src/ai/tools.ts`
- `src/controllers/chat.controller.ts`, `src/controllers/products.controller.ts`
- `src/data/products.ts`
- `src/errors.ts`
- `src/repositories/product.repository.ts`
- `src/routes/chat.ts`, `src/routes/products.ts`
- `src/schemas/chat.ts`, `src/schemas/product.ts`, `src/schemas/tools.ts`
- `src/scripts/setup-table.ts`, `src/scripts/seed-products.ts`, `src/scripts/verify-emulator.ts`
- `src/services/chat.service.ts`, `src/services/conversation.store.ts`, `src/services/health.service.ts`, `src/services/product.service.ts`
- `tests/` (5 archivos), `vitest.config.ts`

### Backend — modificados

- `package.json` (scripts y dependencias), `package-lock.json`
- `src/app.ts`, `src/config/env.ts`, `src/server.ts`
- `src/controllers/health.controller.ts`, `src/middleware/error-handler.ts`
- `src/routes/health.ts`, `src/routes/index.ts`
- `.env.example`

### Frontend — nuevos

- `src/app/core/models/product.model.ts`
- `src/app/core/services/chat.service.ts`
- `src/app/features/catalog/product-card.component.ts`
- `src/app/features/chat/chat.component.ts`

### Frontend — modificados

- `src/app/app.ts`, `src/app/app.html`, `src/app/app.config.ts`, `src/app/app.spec.ts`

### Documentación

- `README.md`, `infra/aws-emulator/README.md`
- `docs/T07_INFORME_IMPLEMENTACION.md` (este informe)

### Archivo local no versionado

- `backend/.env` (credenciales del emulador; ignorado por Git)

---

## 10. Limitaciones y riesgos residuales

| ID | Limitación | Impacto | Mitigación |
|---|---|---|---|
| L-01 | Sin `DEEPSEEK_API_KEY`, el chat real no se ha probado contra la API | Medio | Añadir la clave al `.env` del backend y ejecutar una prueba manual |
| L-02 | Los recursos del emulador viven en memoria | Medio | Repetir `db:setup` y `db:seed` tras reiniciar |
| L-03 | Los precios son ficticios | Bajo | Etiquetados como demo en UI y README |
| L-04 | Sin lint/formato automatizado | Bajo | Deuda técnica posterior |
| L-05 | Conversaciones en memoria con TTL | Bajo | Fuera del alcance del MVP |

---

## 11. Confirmación de gobernanza

- No se utilizó AWS real ni se desplegó en producción.
- No se añadieron RAG, embeddings, SQS, Lambda, microservicios, autenticación avanzada, pagos, carrito, pedidos, facturación, envíos, analítica ni persistencia en DynamoDB.
- No se expusieron claves: `.env` está ignorado y el frontend no contiene secretos.
- No se modificaron el `Dockerfile` ni el certificado de la línea base.
- No se realizaron commits Git.
- `docs/ARCHITECTURE.md` y `docs/GUIA_ESTUDIANTES.md` permanecen sin cambios.

**ESTADO: T07 COMPLETADO — PENDIENTE DE APROBACIÓN DEL DIRECTOR.**

Se detiene toda actividad. No se inicia ninguna fase adicional sin orden expresa.
