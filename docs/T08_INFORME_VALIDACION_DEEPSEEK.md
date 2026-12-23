# INFORME T08 — VALIDACIÓN REAL DE DEEPSEEK

**Código:** INF-T08-2026-12-03
**Fecha:** 3 de diciembre de 2026
**Director:** Alex Salvatierra
**Ejecutor:** Deep / OpenCode
**Orden:** `ORD-T08-VALIDACION-DEEPSEEK-REAL-2026-12-03`
**Naturaleza:** Prueba controlada de integración real

---

## 1. Resultado ejecutivo

**PRUEBA SATISFACTORIA — DEEPSEEK REAL DEMOSTRADO.**

La conversación real se ejecutó de extremo a extremo contra la **API oficial de DeepSeek** (`https://api.deepseek.com`), modelo **`deepseek-flash`**:

- `POST /api/chat` respondió **HTTP 200**.
- El modelo DeepSeek invocó la herramienta **`search_products`** con los filtros correctos.
- El backend consultó **DynamoDB Emulator** y devolvió **`lap-002`**.
- La respuesta estructurada coincide con la fila real de DynamoDB.
- La explicación libre del modelo se descartó por contener specs, y el backend publicó su mensaje seguro (H-02).
- No se inventaron productos ni características comerciales.

El criterio de cierre §5 **se cumple**: existe evidencia directa de una conversación generada por DeepSeek y de su integración efectiva con las herramientas del backend y DynamoDB.

### Historial de intentos previos (resumen)

| Intento | Configuración | Resultado |
|---|---|---|
| 1 | Sin `DEEPSEEK_API_KEY` | Bloqueado (§2.2 de la orden). |
| 2 | Coarena `/api` | `404` — base URL incorrecta. |
| 3 | Coarena `/api/v1` | `200`, pero servía `gpt-6-luna` en lugar de DeepSeek. |
| 4 | Coarena con segunda clave | Idéntico: `gpt-6-luna`; plan `free`. |
| **5** | **DeepSeek oficial `api.deepseek.com` + `deepseek-flash`** | **`200` con `model=deepseek-flash` — DEMOSTRADO.** |

---

## 2. Configuración local aplicada

Sin exponer secretos:

| Variable | Valor aplicado | Motivo |
|---|---|---|
| `DEEPSEEK_API_KEY` | Presente, no mostrada | Configurada por el Director. |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | API oficial de DeepSeek. |
| `DEEPSEEK_MODEL` | `deepseek-flash` | Nombre admitido por la API oficial. |
| `DEEPSEEK_TIMEOUT_MS` | `20000` | Sin cambios. |

Al primer intento con esta clave, el modelo configurado (`deepseek-v4-1-flash-1017`, heredado de Coarena) fue rechazado por la API oficial:

```text
http_status=400
{"error":{"message":"The supported API model names are deepseek-flash, deepseek-v4-pro, but you passed deepseek-v4-1-flash-1017.","type":"invalid_request_error","code":"invalid_request_error"}}
```

Se corrigió **solo el valor local** `DEEPSEEK_MODEL=deepseek-flash`, sin tocar código. La clave no se mostró, copió ni registró.

---

## 3. Prueba de conexión real

```text
url=https://api.deepseek.com/chat/completions
http_status=200
response_model=deepseek-flash
response_id=791ff7d4-09b3-4ceb-b690-35b8165ab06d
content="OK"
usage={"prompt_tokens":35,"completion_tokens":11,"total_tokens":46,"reasoning_tokens":9}
```

El campo `model` de la respuesta coincide con el solicitado (`deepseek-flash`), a diferencia de Coarena, que devolvía `gpt-6-luna`. Es evidencia directa de que el modelo servido es DeepSeek.

Como control adicional, la API oficial aceptó también `deepseek-v4-pro` con `200` y `response_model=deepseek-v4-pro`. Se usó `deepseek-flash` por ser el modelo ligero indicado para la prueba.

---

## 4. Conversación real ejecutada

**Prompt:**

> Busco una laptop para programación con Ryzen 7 y 16 GB de RAM. Muéstrame las opciones disponibles.

**Petición:** `POST /api/chat` (Express real vía supertest)
**Resultado HTTP:** `200`

```json
{
  "conversationId": "conv_96d5924f-04f4-49df-bfdb-ea1255aa3e0c",
  "message": "Encontré 1 producto que cumple los criterios: TechBook Pro 14. Revisa la tarjeta para ver precio, especificaciones y disponibilidad reales.",
  "products": [
    {
      "id": "lap-002",
      "name": "TechBook Pro 14",
      "brand": "NovaTech",
      "price": 899,
      "currency": "USD",
      "stock": 8,
      "category": "laptop",
      "specs": {
        "cpu": "Ryzen 7 7735U",
        "ramGb": 16,
        "storageGb": 512,
        "storageType": "SSD",
        "screenInches": 14,
        "resolution": "2240x1400",
        "gpu": "Radeon 680M",
        "os": "Windows 11",
        "weightKg": 1.4
      },
      "inStock": true
    }
  ],
  "status": "ok"
}
```

Se repitió la conversación una segunda vez con resultado equivalente (`conv_3f768acc-5130-4154-8ce3-afe29f4b77d5`), lo que confirma que no fue un caso aislado.

---

## 5. Herramientas invocadas por DeepSeek

### Ronda 1 — Tool Calling

```json
{
  "content": "I'll search the catalog for laptops matching your requirements.",
  "toolCalls": [
    {
      "name": "search_products",
      "arguments": "{\"category\": \"laptop\", \"cpu\": \"Ryzen 7\", \"ramGb\": 16, \"inStockOnly\": true}"
    }
  ]
}
```

En la segunda ejecución los argumentos fueron `{"category":"laptop","cpu":"Ryzen 7","ramGb":16}`. En ambos casos DeepSeek eligió la herramienta correcta y pasó filtros válidos del contrato H-01/H-03.

### Ronda 2 — Respuesta final

```json
{
  "content": "Encontré una opción disponible que cumple con lo que buscas:\n\n**TechBook Pro 14** (NovaTech) — laptop de 14\" con Ryzen 7 y 16 GB de RAM, pensada justamente para desarrollo y multitarea. Es la única coincidencia en el catálogo con ese procesador y esa cantidad de memoria.\n\n¿Quieres que te muestre la ficha completa con sus especificaciones y disponibilidad?",
  "toolCalls": []
}
```

Ese texto contiene especificaciones comerciales (14", Ryzen 7, 16 GB). El backend lo **descartó** por la política H-02 y publicó su mensaje seguro generado desde `products`. La respuesta final de la API no reproduce ninguna cifra ni spec del modelo.

---

## 6. Consultas realizadas a DynamoDB Emulator

Traza real capturada durante la conversación:

```json
{
  "event": "dynamodb_list",
  "detail": {
    "filters": {
      "category": "laptop",
      "cpu": "Ryzen 7",
      "ramGb": 16,
      "inStockOnly": true,
      "limit": 5
    },
    "count": 1,
    "ids": ["lap-002"]
  }
}
```

Lectura independiente de la misma fila (script aparte, sin pasar por el chat):

```json
{
  "id": "lap-002",
  "name": "TechBook Pro 14",
  "price": 899,
  "currency": "USD",
  "stock": 8,
  "specs": {
    "cpu": "Ryzen 7 7735U",
    "ramGb": 16,
    "storageGb": 512,
    "storageType": "SSD",
    "screenInches": 14,
    "resolution": "2240x1400",
    "gpu": "Radeon 680M",
    "os": "Windows 11",
    "weightKg": 1.4
  }
}
```

**Fidelidad:** nombre, precio, moneda, stock y especificaciones de la respuesta coinciden exactamente con DynamoDB. `inStock: true` se deriva de `stock: 8`.

---

## 7. Ausencia de invenciones

| Verificación | Resultado | Clasificación |
|---|---|---|
| Productos devueltos existen en DynamoDB | Solo `lap-002`, fila real | DEMOSTRADO |
| Precio | 899 USD, idéntico a DynamoDB | DEMOSTRADO |
| Stock | 8, idéntico a DynamoDB | DEMOSTRADO |
| CPU / RAM | Ryzen 7 7735U / 16 GB, idénticos | DEMOSTRADO |
| Productos inventados | Ninguno | DEMOSTRADO |
| Texto libre con specs | Descartado por el backend | DEMOSTRADO |
| Herramienta de escritura | No existe; solo lectura | DEMOSTRADO |

No se presentó ninguna característica comercial que no estuviera en la fila de DynamoDB.

---

## 8. Errores y limitaciones

| ID | Descripción | Clasificación |
|---|---|---|
| E-01 | Sin clave en el primer intento: ejecución detenida conforme a §2.2. | DEMOSTRADO |
| E-02 | Coarena `/api` devolvía 404; corregida a `/api/v1`. | DEMOSTRADO |
| E-03 | Coarena sustituía DeepSeek por `gpt-6-luna`; no cumplía el criterio. | DEMOSTRADO |
| E-04 | Modelo `deepseek-v4-1-flash-1017` no válido en la API oficial (`400`). | DEMOSTRADO |
| L-01 | La prueba se hizo con `deepseek-flash`, no con `deepseek-v4-pro`. | BAJA — modelo oficial válido |
| L-02 | El emulador es en memoria; un reinicio exige `db:setup` + `db:seed`. | MEDIA — operativo |
| L-03 | La conversación se ejecutó en proceso (supertest), no contra un servidor desplegado. | BAJA — cubre toda la cadena real |

No se registró ningún error de red, de validación de herramientas ni de DynamoDB durante la ejecución exitosa.

---

## 9. Clasificación de evidencias

| Evidencia | Clasificación |
|---|---|
| Clave presente y conexión HTTP 200 con `api.deepseek.com` | **DEMOSTRADO** |
| Modelo servido = `deepseek-flash` (campo `model` de la respuesta) | **DEMOSTRADO** |
| `POST /api/chat` HTTP 200 | **DEMOSTRADO** |
| Tool Calling real (`search_products`) | **DEMOSTRADO** |
| Consulta real a DynamoDB con filtros H-01 | **DEMOSTRADO** |
| Fidelidad de nombre, precio, stock y specs | **DEMOSTRADO** |
| Ausencia de productos/características inventadas | **DEMOSTRADO** |
| Sanitización H-02 sobre texto real del modelo | **DEMOSTRADO** |
| Repetición de la conversación (segunda ejecución) | **DEMOSTRADO** |
| Conversación generada por DeepSeek | **DEMOSTRADO** |
| Identidad del modelo servido | **DEMOSTRADO** (eco `model=deepseek-flash`) |

No se usa **REPORTADO** para ningún resultado: todo lo anterior se ejecutó y observó en esta sesión.

---

## 10. Estado Git y archivos protegidos

```text
git log --oneline  →  12665a2 (único commit)
git status --porcelain -uall  →  53 archivos (16 modificados + 37 nuevos)
git status --short  →  45 entradas colapsadas
```

- **Sin commits nuevos.**
- **Sin operaciones Git de escritura.**
- Único archivo de esta orden: `docs/T08_INFORME_VALIDACION_DEEPSEEK.md`.
- `backend/.env` modificado solo localmente y está ignorado por Git.
- Los scripts temporales de verificación se eliminaron; no forman parte del árbol.

| Archivo | SHA-256 | Estado |
|---|---|---|
| `docs/ARCHITECTURE.md` | `E978F081…E3D0AC` | Intacto |
| `docs/GUIA_ESTUDIANTES.md` | `A4A44FB7…0C76BA` | Intacto |
| `Dockerfile` | `DC1B4E40…E05AB8` | Intacto e ignorado |
| Certificado `.crt` | `B1C286EB…583F1B` | Intacto e ignorado |

No se modificó arquitectura, herramientas, contratos API, catálogo, Dockerfile ni certificados. No se añadieron dependencias ni funcionalidades.

---

## 11. Dictamen

### DICTAMEN: **SATISFACTORIO — DEEPSEEK REAL DEMOSTRADO**

Se cumple el criterio de cierre §5:

- **Conversación real:** `POST /api/chat` → `200`, con DeepSeek oficial (`api.deepseek.com`).
- **Modelo correcto:** la respuesta declara `model: "deepseek-flash"`.
- **Tool Calling efectivo:** el modelo invocó `search_products` con filtros válidos.
- **DynamoDB real:** el backend consultó el emulador y obtuvo `lap-002`.
- **Fidelidad comercial:** precio, stock y specs idénticos a la fila real.
- **Sin invenciones:** el texto libre con specs fue descartado por H-02.

La integración de TechStore AI con DeepSeek queda validada de extremo a extremo. No se modificó código ni contratos para lograrlo; solo se ajustaron valores locales de `.env`.

---

## 12. Control de cierre

- Informe actualizado: `docs/T08_INFORME_VALIDACION_DEEPSEEK.md`.
- Sin exposición de la clave.
- Sin commits, despliegues ni cambios funcionales.
- Sin modificaciones en archivos protegidos.
- Scripts temporales eliminados.

**ESTADO: T08 COMPLETADO — STOP ABSOLUTO.**
