# TechStore AI — Informe de auditoría READ-ONLY del chatbot

> **Orden:** TECHSTORE-CHAT-NATURAL-01
> **Tipo:** auditoría técnica READ-ONLY y clasificación de hallazgos.
> **Versión:** 1.0 (primera emisión).
> **Fecha:** 9 de diciembre de 2026.
> **Programador ejecutor:** Deep. **Director:** Alex Salvatierra. **Consultor:** ChatGPT.
> **Base auditada:** código del repositorio en el commit `12665a2` más el estado de trabajo actual. No se modificó ningún archivo de implementación.
> **Documento complementario:** `docs/plans/TECHSTORE-CHAT-NATURAL-01-DESIGN.md`.
> **Naturaleza:** inspección estática de código y documentación. **No** se ejecutaron pruebas, llamadas reales a DeepSeek, migraciones ni operaciones sobre DynamoDB o Cloudinary.
> **Estado de fases:** este informe **no** cierra F2.3, F2.3-R1, ADMIN-02 ni ninguna otra fase. La aceptación final corresponde al Director.

### Clasificación usada

| Clasificación | Significado |
|---|---|
| **DEMOSTRADO** | Comprobado directamente en el código o en la configuración del repositorio. |
| **REPORTADO** | Informado por documentación o por el ejecutor de otra orden; no auditado de forma independiente. |
| **NO DETERMINABLE** | No comprobado: requiere ejecución, proveedor real, entorno productivo o información externa. |

---

## 1. Resumen ejecutivo

El chatbot implementado es un **buscador de catálogo con redacción controlada**, no un asesor conversacional. La arquitectura de integridad comercial es sólida: las cuatro herramientas son de solo lectura, el backend reescribe los filtros, valida cada producto contra las restricciones del cliente y construye los campos comerciales desde DynamoDB. Esa parte **debe conservarse**.

El defecto principal está en la capa de conversación:

- **«Hola» no puede producir un saludo.** El servicio no tiene ninguna ruta conversacional. Si el modelo responde texto sin invocar herramientas, `resultType` queda en `no_results` y el backend devuelve la plantilla «No encontré productos…». Si el modelo responde vacío y sin herramientas, el servicio lanza un `502`. Ambos caminos están **demostrados**.
- **El texto libre del modelo se descarta** salvo en `match`, `detail` y `comparison`. Una explicación general, un agradecimiento o una aclaración nunca llegan al cliente tal como los redacta el modelo.
- **No hay clasificación de intenciones, contexto estructurado ni resolución de referencias.** El historial es una lista de mensajes ya formateados; no conserva categoría, presupuesto, uso, preferencias ni productos mostrados.
- **No existe un `resultType` conversacional.** El contrato solo contempla resultados comerciales y `no_results`.
- **El endpoint es público y no tiene límite de peticiones**, lo que expone el consumo de tokens.

La propuesta de diseño adjunta corrige estos puntos sin debilitar ninguna regla comercial. No se ha implementado nada.

---

## 2. Alcance, método y limitaciones

### 2.1 Qué se inspeccionó

- Endpoint, controlador, ruta y esquemas de `POST /api/chat`.
- `ChatService`, `ConversationStore`, `ToolExecutor`, restricciones comerciales y cliente DeepSeek.
- Las cuatro herramientas y sus esquemas.
- Repositorio de productos en lo relativo a scope comercial, baja lógica y búsqueda.
- Componente de chat, servicio HTTP, modelos, tarjetas, modal y manejo de errores del frontend.
- Pruebas backend y frontend relacionadas.
- Scripts de verificación del chatbot.
- Documentación existente (`docs/ARCHITECTURE.md`, informes de ADMIN-CHAT-03 y Cloudinary).

### 2.2 Qué no se hizo

- No se ejecutaron pruebas unitarias, de integración ni E2E.
- No se realizaron llamadas reales a DeepSeek.
- No se consultó DynamoDB ni Cloudinary.
- No se modificaron productos, imágenes, usuarios, variables de entorno ni prompts.
- No se instalaron dependencias, no se hicieron commits, push ni deploy.

### 2.3 Limitaciones

- Las cifras de pruebas de ADMIN-CHAT-03 son **REPORTADAS**; no se reejecutaron.
- El comportamiento real del modelo ante «Hola» es **NO DETERMINABLE** sin una llamada real; lo que sí está demostrado es que **ningún camino del backend produce un saludo**.
- La latencia y el coste reales del router propuesto son **NO DETERMINABLES** sin implementación y medición.

---

## 3. Flujo real del chatbot (DEMOSTRADO)

```text
POST /api/chat
  ▼
chatRequestSchema (Zod)  message 1..1000, conversationId opcional
  ▼
ChatService.chat
  ├─ conversationId = existente o conv_<uuid>
  ├─ history = ConversationStore.get(id)        [memoria; TTL 30 min; 12 mensajes]
  ├─ messages = [SYSTEM_PROMPT, ...history, user]
  ├─ extractMessageConstraints(message)         [reglas: categoría, CPU, precio, RAM]
  ├─ hasta 4 rondas:
  │    ├─ DeepSeek /chat/completions (tools, auto, T=0.2, max_tokens=800, timeout 20 s)
  │    ├─ si tool_calls → ToolExecutor:
  │    │     search_products | get_product_details | check_product_stock | compare_products
  │    ├─ resultados se guardan en mapas por tipo
  │    └─ si no hay tool_calls → finalText = content
  ├─ resultType = match > comparison > detail > stock > no_results
  ├─ buildResponseMessage: plantilla + (texto del modelo solo en match/detail/comparison)
  ├─ chatResponseSchema.parse
  └─ ConversationStore.append(user + mensaje formateado)
  ▼
{ conversationId, message, resultType, products[], alternatives[], status }
```

Evidencia principal: `backend/src/services/chat.service.ts:224-408`, `backend/src/ai/tools.ts:186-369`, `backend/src/services/conversation.store.ts:3-37`.

---

## 4. Hallazgos

### 4.1 Comportamiento conversacional

| ID | Clasificación | Hallazgo | Evidencia |
|---|---|---|---|
| H-01 | **DEMOSTRADO** | «Hola» termina en «No encontré productos…». No existe ninguna rama que produzca un saludo. | `chat.service.ts:189-193` (plantilla `no_results`), `:327-343` (sin productos → `no_results`), `:385-391` (mensaje). |
| H-02 | **DEMOSTRADO** | El texto libre del modelo solo se publica en `match`, `detail` y `comparison`; en cualquier otro caso se descarta. | `chat.service.ts:195-203`. |
| H-03 | **DEMOSTRADO** | No hay clasificador de intenciones ni enrutador conversacional. | Ausencia de módulo; único antecedente `hasAlternativeIntent` (`commercial-constraints.ts:555-558`). |
| H-04 | **DEMOSTRADO** | El `SYSTEM_PROMPT` pide «indicar amablemente» lo no relacionado con el catálogo, pero el constructor de respuesta sobrescribe esa salida. | `chat.service.ts:431` frente a `:189-193`. |
| H-05 | **DEMOSTRADO** | El contrato no tiene `resultType` para conversación ni aclaración. | `schemas/chat.ts:22-29`. |
| H-06 | **DEMOSTRADO** | Si el modelo responde sin contenido y sin herramientas, el servicio lanza `502 UPSTREAM_ERROR`; un saludo depende del texto del proveedor. | `chat.service.ts:371-382`. |
| H-07 | **DEMOSTRADO** | No hay resolución de referencias («esa laptop», «la otra», «compara esos dos»). El modelo solo ve texto histórico. | `conversation.store.ts:3-9`; `chat.service.ts:402-405`. |
| H-08 | **DEMOSTRADO** | El historial guarda el mensaje ya formateado, no la respuesta real del modelo ni las entidades consultadas. | `chat.service.ts:402-405`. |

### 4.2 Contexto y restricciones

| ID | Clasificación | Hallazgo | Evidencia |
|---|---|---|---|
| H-09 | **DEMOSTRADO** | El contexto es solo el historial textual: no conserva categoría, presupuesto, uso, preferencias, IDs mostrados ni pregunta pendiente. | `conversation.store.ts:3-9`; `chat.service.ts:224-244`. |
| H-10 | **DEMOSTRADO** | Las restricciones se extraen por turno y no se reutilizan; «algo más barato» no tiene estado sobre el que refinar. | `chat.service.ts:234-236`; `commercial-constraints.ts:238-275`. |
| H-11 | **DEMOSTRADO** | Un `conversationId` desconocido no produce error: se crea un contexto vacío y se pierde la referencia anterior. | `conversation.store.ts:14-27`; `chat.service.ts:225-227`. |
| H-12 | **DEMOSTRADO** | El frontend pierde mensajes y `conversationId` al recargar; no hay persistencia local. | `chat.component.ts:171-177`. |
| H-13 | **DEMOSTRADO** | La memoria es de una sola instancia; no hay *sticky sessions* ni persistencia durable. | `conversation.store.ts:11-13`; `docs/ARCHITECTURE.md` §6.7. |

### 4.3 Herramientas e integridad comercial

| ID | Clasificación | Hallazgo | Evidencia |
|---|---|---|---|
| H-14 | **DEMOSTRADO** | Existen exactamente cuatro herramientas de solo lectura con contratos cerrados: `search_products`, `get_product_details`, `check_product_stock`, `compare_products`. | `ai/tools.ts:21-124`; `schemas/tools.ts`. |
| H-15 | **DEMOSTRADO** | `search_products` reescribe los filtros para no relajar restricciones y fuerza stock positivo. | `commercial-constraints.ts:408-471`; `ai/tools.ts:241-250`. |
| H-16 | **DEMOSTRADO** | Cada producto se valida de nuevo antes de publicarse como coincidencia. | `commercial-constraints.ts:482-553`; `chat.service.ts:291-302`. |
| H-17 | **DEMOSTRADO** | Las herramientas desconocidas, los argumentos inválidos y el JSON malformado se rechazan sin tocar el repositorio. | `ai/tools.ts:186-229`; `:139-155, 157-163`. |
| H-18 | **DEMOSTRADO** | Un error de herramienta no detiene el turno; si se agotan las rondas se conservan resultados parciales. | `chat.service.ts:283-323`; prueba `conserva resultados parciales…`. |
| H-19 | **DEMOSTRADO** | El saneador comercial prohíbe cualquier cifra y decenas de términos técnicos; solo deja pasar texto puramente cualitativo. | `chat.service.ts:47-130, 195-203`. |
| H-20 | **DEMOSTRADO** | Los campos comerciales de la respuesta se construyen desde DynamoDB con `toProductView`; el texto del modelo nunca los aporta. | `chat.service.ts:393-400`; `schemas/product.ts`. |
| H-21 | **DEMOSTRADO** | El scope comercial excluye productos con baja lógica y `getById` devuelve `null` para ellos; la herramienta responde `NOT_FOUND`. | `product.repository.ts:457-477`; `ai/tools.ts:286-300`. |
| H-22 | **DEMOSTRADO** | El servicio publica como máximo 8 productos y 3 alternativas; el esquema admite hasta 10. | `chat.service.ts:32-34`; `schemas/chat.ts:36-37`. |
| H-23 | **DEMOSTRADO** | La búsqueda de alternativas consulta solo 3 candidatos y luego descarta los que sí cumplen; puede devolver cero aunque existan otras opciones. | `chat.service.ts:353-364`. |
| H-24 | **DEMOSTRADO** | Si el modelo no invoca ninguna herramienta en una consulta comercial, no hay reintento correctivo; según el contenido, se devuelve `no_results` o `502`. | `chat.service.ts:252-255, 371-382`. |

### 4.4 Contrato, errores y operación

| ID | Clasificación | Hallazgo | Evidencia |
|---|---|---|---|
| H-25 | **DEMOSTRADO** | La petición limita el mensaje a 1–1000 caracteres y el `conversationId` a `^conv_[A-Za-z0-9-]{6,64}$`; el objeto es estricto. | `schemas/chat.ts:4-12`. |
| H-26 | **DEMOSTRADO** | `status` se deriva solo de `products.length`: una respuesta conversacional con texto quedaría como `no_results`. | `chat.service.ts:384`. |
| H-27 | **DEMOSTRADO** | DeepSeek se invoca en `chat/completions` con `tool_choice: auto`, `temperature: 0.2`, `max_tokens: 800` y timeout configurable; no hay reintentos ante error HTTP. | `deepseek.ts:77-97, 116-133`. |
| H-28 | **DEMOSTRADO** | Los errores del proveedor se traducen a `503 AI_NOT_CONFIGURED`, `502 UPSTREAM_ERROR` o `504 UPSTREAM_TIMEOUT`. | `deepseek.ts:69-75, 98-133`. |
| H-29 | **DEMOSTRADO** | `POST /api/chat` es público: no tiene autenticación ni *rate limit*. | `routes/chat.ts:5-11`; `app.ts:121-134`. |
| H-30 | **DEMOSTRADO** | No hay *streaming*; el cliente espera la respuesta completa. | `chat.component.ts:112-118, 219-240`. |
| H-31 | **DEMOSTRADO** | No se aplican cabeceras `no-store` al chat (solo a `/api/auth` y `/api/admin`). | `app.ts:113-119`. |

### 4.5 Frontend

| ID | Clasificación | Hallazgo | Evidencia |
|---|---|---|---|
| H-32 | **DEMOSTRADO** | El componente muestra la burbuja del asistente y pinta tarjetas y alternativas cuando existen; conserva el modal. | `chat.component.ts:58-110, 156-161`. |
| H-33 | **DEMOSTRADO** | `resultType` se guarda en el mensaje pero no se usa para ramificar la UI; los nuevos valores aditivos no romperían el componente. | `chat.component.ts:224-231`; modelo `product.model.ts:52-58`. |
| H-34 | **DEMOSTRADO** | Los errores se muestran en un *banner*; no hay botón de reintento ni recuperación automática. | `chat.component.ts:121-128, 235-240, 253-273`. |
| H-35 | **DEMOSTRADO** | El mensaje del usuario permanece en la lista tras un error; el siguiente envío reutiliza el `conversationId` si existe. | `chat.component.ts:210-240`. |
| H-36 | **DEMOSTRADO** | El placeholder de imagen y las tarjetas/modal se conservan; no dependen del formato conversacional. | `product-card.component.ts:16, 80-82`; `product-detail-modal.component.ts:30, 91-95, 214-215`. |

### 4.6 Pruebas y evidencia

| ID | Clasificación | Hallazgo | Evidencia |
|---|---|---|---|
| H-37 | **DEMOSTRADO** | Existen 39 pruebas backend relacionadas con chat y herramientas: 9 de `ChatService`, 18 de validación comercial, 11 de herramientas y 1 del cliente DeepSeek. | Conteo estático de `it(` en `backend/tests/chat.service.test.ts`, `commercial-validation.test.ts`, `tools.test.ts`, `deepseek.test.ts`. |
| H-38 | **DEMOSTRADO** | No hay pruebas de saludos, intenciones, contexto estructurado ni referencias. | Contenido de los archivos anteriores. |
| H-39 | **DEMOSTRADO** | No existe `chat.component.spec.ts`; sí hay pruebas de tarjeta y modal. | `frontend/src/app/features/chat/` sin `*.spec.ts`; `features/catalog/*.spec.ts`. |
| H-40 | **DEMOSTRADO** | `product.images.test.ts` envía «Hola» pero solo comprueba `200` y que `message` sea string; no verifica un saludo. | `backend/tests/product.images.test.ts:735-740`. |
| H-41 | **DEMOSTRADO** | La prueba de `ChatService` «no inventa productos cuando el modelo responde sin herramientas» espera `no_results`; el comportamiento actual está fijado por prueba. | `backend/tests/chat.service.test.ts:43-59`. |
| H-42 | **REPORTADO** | ADMIN-CHAT-03 reporta 228/228 pruebas backend, 53/53 frontend, 33/33 E2E aislado con Cloudinary y chatbot reales, y 24 productos en catálogo. | `TECHSTORE-ADMIN-CHAT-03-REPORT.md`. No reejecutado. |
| H-43 | **REPORTADO** | La activación y verificación de Cloudinary consta en los informes CLOUDINARY-01/02. | `TECHSTORE-CLOUDINARY-01-REPORT.md`, `TECHSTORE-CLOUDINARY-02-REPORT.md`. |
| H-44 | **NO DETERMINABLE** | Comportamiento real de DeepSeek ante «Hola» (texto, tool call o vacío), calidad de sus explicaciones y tasa de acierto de un futuro router. | Requiere llamada real; no ejecutada. |
| H-45 | **NO DETERMINABLE** | Latencia y coste reales por turno, incluido el router propuesto. | Requiere implementación y medición. |
| H-46 | **NO DETERMINABLE** | Comportamiento en un despliegue multi-instancia o con *sticky sessions*. | No hay entorno de producción auditado. |
| H-47 | **NO DETERMINABLE** | Compatibilidad real con OpenRouter. | El código usa el contrato de DeepSeek; la URL es configurable, pero no hay integración OpenRouter verificada. |
| H-48 | **NO DETERMINABLE** | Estado real del catálogo, de las imágenes y de la tabla en el entorno del Director. | No se consultó DynamoDB ni Cloudinary. |

---

## 5. Contratos verificados

### 5.1 Petición

```json
{
  "conversationId": "conv_opcional",
  "message": "texto de 1 a 1000 caracteres"
}
```

`conversationId` debe cumplir `^conv_[A-Za-z0-9-]{6,64}$`. `strict()` rechaza campos desconocidos.

### 5.2 Respuesta

```json
{
  "conversationId": "conv_...",
  "message": "texto de 1 a 4000 caracteres",
  "resultType": "match | detail | stock | comparison | alternative | no_results",
  "products": [],
  "alternatives": [],
  "status": "ok | no_results | error"
}
```

- `products`: máximo 10 en esquema; máximo 8 en servicio.
- `alternatives`: máximo 10 en esquema; máximo 3 en servicio.
- `status`: derivado de `products.length` en el servicio.

### 5.3 Herramientas

| Herramienta | Entrada | Resultado | Límite |
|---|---|---|---|
| `search_products` | `category`, `query`, `cpu`, `ramGb`, `minRamGb`, `maxRamGb`, `screenInches`, `minPrice`, `maxPrice`, `inStockOnly`, `limit` | `{ items, count, appliedFilters, adjusted }` | `limit` 1–10, por defecto 5; stock positivo forzado |
| `get_product_details` | `id` | Producto completo o `NOT_FOUND` | Patrón de ID |
| `check_product_stock` | `id` | `{ id, name, stock, inStock }` o `NOT_FOUND` | Patrón de ID |
| `compare_products` | `ids` | `{ items, missing }` | 2–4 IDs únicos |

### 5.4 Modelo

- URL: `${DEEPSEEK_BASE_URL}/chat/completions`.
- Modelo: `DEEPSEEK_MODEL` (por defecto `deepseek-chat`).
- `temperature: 0.2`, `max_tokens: 800`, `tool_choice: auto`.
- Timeout: `DEEPSEEK_TIMEOUT_MS` (por defecto 20 000 ms).
- Sin reintentos ante error HTTP.
- La clave solo vive en el backend.

### 5.5 Historial

- `Map<conversationId, { messages, updatedAt }>`.
- TTL: 30 minutos.
- Máximo: 12 mensajes.
- Solo se guardan el mensaje del usuario y el mensaje formateado del asistente.
- Se pierde al reiniciar el backend.

---

## 6. Pruebas existentes

| Archivo | Pruebas | Cobertura observada | Brecha |
|---|---|---|---|
| `backend/tests/chat.service.test.ts` | 9 | Saneamiento, sin herramientas, detalle, herramientas no autorizadas, rondas, `conversationId`, error 503. | No hay saludos, intenciones, contexto ni referencias. |
| `backend/tests/commercial-validation.test.ts` | 18 | Presupuesto, RAM, CPU, stock, categoría, rondas, alternativas, truncado a 8. | No cubre conversación general. |
| `backend/tests/tools.test.ts` | 11 | Búsqueda, CPU/RAM, pantalla, detalle, stock, comparación, argumentos inválidos. | No cubre IDs fuera del contexto. |
| `backend/tests/deepseek.test.ts` | 1 | Falta de clave → 503. | No cubre timeout, HTTP 5xx, contrato inválido ni JSON mode. |
| `backend/tests/api.test.ts` | — | Endpoint de chat, respuesta con productos, petición inválida. | No cubre saludo ni aclaración. |
| `backend/tests/product.images.test.ts` | — | Envía «Hola» y comprueba 200 + string. | No verifica contenido conversacional. |
| `frontend` | 0 de chat | — | No existe `chat.component.spec.ts`. |
| `frontend` (catálogo) | — | Tarjeta y modal. | No cubre integración con respuestas conversacionales. |

**Total estático de pruebas de chat/herramientas:** 39 (9 + 18 + 11 + 1).

> No se ejecutaron. Los totales globales de ADMIN-CHAT-03 son **REPORTADOS** (H-42).

---

## 7. Evidencia REPORTADA (no auditada)

| Fuente | Evidencia reportada | Uso en este informe |
|---|---|---|
| `TECHSTORE-ADMIN-CHAT-03-REPORT.md` | Backend 228/228, frontend 53/53, E2E aislado 33/33 con Cloudinary y chatbot reales; catálogo de 24 productos; activos de prueba eliminados. | Contexto de estado; no se reejecutó. |
| `TECHSTORE-CLOUDINARY-01-REPORT.md` | Activación de Cloudinary y configuración. | Contexto de almacenamiento de imágenes. |
| `TECHSTORE-CLOUDINARY-02-REPORT.md` | Verificación con Cloudinary real. | Contexto de imágenes; no se consultó Cloudinary. |
| `docs/ARCHITECTURE.md` v1.5 | Arquitectura implementada, contratos y límites. | Contraste documental. |

---

## 8. Discrepancias y observaciones sobre la orden

| ID | Observación | Clasificación |
|---|---|---|
| O-01 | La orden menciona «DeepSeek/OpenRouter». El código implementa DeepSeek; `DEEPSEEK_BASE_URL` es configurable, pero no hay código específico de OpenRouter ni verificación de compatibilidad. | DeepSeek: **DEMOSTRADO**; OpenRouter: **NO DETERMINABLE**. |
| O-02 | La orden pide revisar «gestión de sesiones o identificadores de conversación». Existe `conversationId` e historial en memoria, pero **no** hay sesión autenticada ni persistencia. | **DEMOSTRADO**. |
| O-03 | La orden pide revisar «límites de contexto y tokens, si existen». Existe `max_tokens: 800` de salida y 12 mensajes de historial; no hay conteo de tokens de entrada ni presupuesto por conversación. | **DEMOSTRADO**. |
| O-04 | La orden exige conservar la estructura de respuestas salvo justificación. La propuesta añade `conversational`, `clarification` y `suggestedReplies` de forma aditiva, con justificación en el diseño §6.4. | **DEMOSTRADO** (propuesta documentada). |
| O-05 | `docs/plans/` no existía en el repositorio; se creó para alojar el entregable. | **DEMOSTRADO**. |
| O-06 | Las cifras de pruebas de ADMIN-CHAT-03 no se reejecutaron; se citan como reportadas. | **REPORTADO**. |
| O-07 | El endpoint público sin *rate limit* no está mencionado en la orden, pero es un riesgo operativo relevante. | **DEMOSTRADO**. |

---

## 9. Riesgos de la situación actual

| ID | Riesgo | Impacto |
|---|---|---|
| RC-01 | Todo saludo o charla recibe una respuesta de «sin resultados», lo que rompe la experiencia y la percepción de asesor. | Alto |
| RC-02 | El cliente no puede recibir explicaciones generales ni orientación fuera del catálogo. | Alto |
| RC-03 | Sin contexto estructurado, los refinamientos y referencias dependen del texto y fallan con facilidad. | Alto |
| RC-04 | El endpoint público sin límite permite abuso de tokens y costo. | Alto |
| RC-05 | La búsqueda de alternativas puede devolver cero aunque existan opciones. | Medio |
| RC-06 | El historial formateado degrada la comprensión del modelo en turnos posteriores. | Medio |
| RC-07 | La memoria de una sola instancia limita el despliegue horizontal. | Medio |
| RC-08 | No hay pruebas de la UI de chat. | Medio |
| RC-09 | El contrato no distingue conversación de «sin resultados». | Medio |
| RC-10 | El saneador actual impide reutilizar el texto del modelo para explicaciones técnicas. | Medio |

---

## 10. Cumplimiento de las restricciones absolutas

| Restricción | Cumplimiento | Evidencia |
|---|---|---|
| Modificar código | **No** | Solo se crearon documentos en `docs/plans/` y `docs/reports/`. |
| Modificar pruebas | **No** | Sin cambios en `backend/tests` ni `frontend/**/*.spec.ts`. |
| Modificar `.env` | **No** | Sin cambios. |
| Modificar DynamoDB | **No** | No se ejecutaron scripts ni consultas. |
| Modificar productos reales | **No** | Sin operaciones de escritura. |
| Modificar Cloudinary | **No** | Sin llamadas ni cambios. |
| Cambiar prompts activos | **No** | Los prompts se proponen en el diseño; el código no se tocó. |
| Cambiar proveedor de IA | **No** | Se mantiene DeepSeek. |
| Instalar dependencias | **No** | Sin `npm install`. |
| Modificar frontend/backend | **No** | Sin cambios de implementación. |
| Migraciones | **No** | Ninguna. |
| Commits / push / deploy | **No** | Ninguno. |
| Pruebas destructivas o con datos reales | **No** | No se ejecutaron pruebas. |
| Cerrar fases | **No** | F2.3, F2.3-R1, ADMIN-02 y demás siguen abiertas. |

### 10.1 Verificación del árbol de trabajo

```text
?? docs/plans/
?? docs/reports/
   ├── TECHSTORE-ARCH-DOCS-01-REPORT.md        (orden anterior)
   └── TECHSTORE-CHAT-NATURAL-01-AUDIT-REPORT.md (esta orden)
```

Los demás archivos modificados o no rastreados del repositorio son **preexistentes** a esta orden. No se modificó ningún archivo de `backend/`, `frontend/`, `infra/`, `scripts/`, `.env` ni `.env.example` durante esta auditoría.

---

## 11. Criterios de finalización de la orden

| Criterio | Estado |
|---|---|
| Flujo real del chatbot identificado | **Cumplido** (§3). |
| Contratos actuales conocidos | **Cumplido** (§5). |
| Funcionamiento de las herramientas documentado | **Cumplido** (§5.3). |
| Arquitectura compatible diseñada | **Cumplido** (`docs/plans/TECHSTORE-CHAT-NATURAL-01-DESIGN.md`). |
| Riesgos y dependencias identificados | **Cumplido** (§9 y diseño §12). |
| Ambos documentos preparados | **Cumplido**. |
| Confirmación de que no se modificó implementación | **Cumplido** (§10). |
| Fases existentes no cerradas | **Cumplido**. |

---

## Anexo A — Archivos inspeccionados

**Backend**

- `src/routes/chat.ts`, `src/controllers/chat.controller.ts`, `src/schemas/chat.ts`, `src/schemas/tools.ts`
- `src/services/chat.service.ts`, `src/services/conversation.store.ts`, `src/services/commercial-constraints.ts`
- `src/ai/deepseek.ts`, `src/ai/tools.ts`
- `src/repositories/product.repository.ts`
- `src/config/env.ts`, `src/app.ts`, `src/routes/index.ts`, `src/middleware/error-handler.ts`
- `src/scripts/verify-chat-compare.ts`, `src/scripts/verify-commercial-integrity.ts`
- `tests/chat.service.test.ts`, `tests/commercial-validation.test.ts`, `tests/tools.test.ts`, `tests/deepseek.test.ts`, `tests/api.test.ts`, `tests/product.images.test.ts`, `tests/helpers.ts`, `tests/fakes.ts`

**Frontend**

- `src/app/features/chat/chat.component.ts`, `chat-page.component.ts`
- `src/app/core/services/chat.service.ts`
- `src/app/core/models/product.model.ts`
- `src/app/features/catalog/product-card.component.ts`
- `src/app/features/catalog/product-detail-modal.component.ts`
- Inventario de `*.spec.ts`

**Documentación**

- `docs/ARCHITECTURE.md` (v1.5)
- `TECHSTORE-ADMIN-CHAT-03-REPORT.md`
- `TECHSTORE-CLOUDINARY-01-REPORT.md`
- `TECHSTORE-CLOUDINARY-02-REPORT.md`

## Anexo B — Comandos de inspección (READ-ONLY)

- `Get-ChildItem` y `Select-String` sobre los archivos anteriores.
- `git log -1 --format=...` para fijar el commit base.
- `git status --porcelain -- docs/plans docs/reports` para verificar el alcance.
- `Test-Path docs/plans` para comprobar la ausencia previa del directorio.

No se ejecutaron pruebas, scripts de verificación, llamadas a DeepSeek ni operaciones de escritura.

---

**Fin del informe de auditoría.**
