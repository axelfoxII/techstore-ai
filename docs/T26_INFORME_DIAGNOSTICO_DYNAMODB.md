# T26 — Diagnóstico del error DynamoDB `KeyConditionExpressions must only contain one condition per key`

**Fecha:** 2026-12-05  
**Tipo:** diagnóstico técnico READ-ONLY  
**Ruta:** `G:\misproyectos\techstore-ai`  
**Estado:** causa raíz demostrada. No se aplicó ninguna corrección.

---

## 1. Resumen ejecutivo

El error:

```text
KeyConditionExpressions must only contain one condition per key
```

lo produce la consulta al GSI `category-price-index` cuando se combinan:

- `category`
- `minPrice`
- `maxPrice`

`DynamoProductRepository.queryPage()` construye esta expresión:

```text
#category = :category AND #price >= :minPrice AND #price <= :maxPrice
```

La clave de partición del GSI es `category` y la clave de ordenación es `price`. DynamoDB permite **una sola condición por clave** dentro de `KeyConditionExpression`. Las dos condiciones `#price >= :minPrice` y `#price <= :maxPrice` afectan a la misma clave de ordenación (`price`), por lo que DynamoDB rechaza la consulta con `ValidationException`.

El fallo es reproducible por HTTP:

```text
GET /api/products?category=laptop&minPrice=500&maxPrice=1000&inStockOnly=true
→ HTTP 500 INTERNAL_ERROR
```

Y también por el chat, cuando el modelo envía `search_products` con `category`, `minPrice` y `maxPrice`. El repositorio lanza la excepción y `ChatService` no la captura.

La consulta correcta utiliza una sola condición sobre `price`:

```text
#category = :category AND #price BETWEEN :minPrice AND :maxPrice
```

Esta variante se ejecutó en modo lectura y devolvió los 5 laptops esperados.

**Clasificación de la causa raíz: DEMOSTRADA.**

---

## 2. Reproducción del error

Todas las comprobaciones fueron de solo lectura. No se escribió ningún producto, tabla, índice ni volumen.

### 2.1 Casos HTTP

| Consulta | HTTP | Resultado |
|---|---:|---|
| `category=laptop&minPrice=500&maxPrice=1000&inStockOnly=true` | **500** | `INTERNAL_ERROR` |
| `category=laptop&minPrice=500&inStockOnly=true` | 200 | 7 laptops |
| `category=laptop&maxPrice=1000&inStockOnly=true` | 200 | 5 laptops |
| `minPrice=500&maxPrice=1000&inStockOnly=true` (sin categoría) | 200 | 5 laptops |
| `category=laptop&minPrice=500&maxPrice=1000&q=tech&inStockOnly=true` | **500** | `INTERNAL_ERROR` |

Respuesta del caso fallido:

```json
{"status":"error","code":"INTERNAL_ERROR","message":"Error interno del servidor."}
```

La API oculta el mensaje original de DynamoDB, pero el stack trace demuestra la causa.

### 2.2 Reproducción directa del repositorio

Llamada de solo lectura:

```ts
await repo.list({
  category: 'laptop',
  minPrice: 500,
  maxPrice: 1000,
  inStockOnly: true,
  limit: 5
});
```

Resultado:

```text
ValidationException: KeyConditionExpressions must only contain one condition per key
```

Stack trace relevante:

```text
at async DynamoProductRepository.queryPage
  (G:\misproyectos\techstore-ai\backend\src\repositories\product.repository.ts:302:20)
```

La línea 302 es exactamente:

```ts
const result = await this.doc.send(new QueryCommand(input));
```

### 2.3 Reproducción del camino del chat

Con un LLM guionizado que emite:

```json
{
  "name": "search_products",
  "arguments": {
    "category": "laptop",
    "minPrice": 500,
    "maxPrice": 1000,
    "inStockOnly": true,
    "limit": 5
  }
}
```

`ChatService.chat()` lanza la misma excepción:

```text
ValidationException: KeyConditionExpressions must only contain one condition per key
at async DynamoProductRepository.queryPage (...product.repository.ts:302:20)
```

No se realizó ninguna llamada real al modelo para esta prueba.

---

## 3. Causa raíz

### 3.1 Código implicado

**Archivo:** `backend/src/repositories/product.repository.ts`  
**Función:** `DynamoProductRepository.queryPage()`  
**Líneas:** 258-310

Construcción de la clave:

```ts
const keyParts = ['#category = :category'];
const names: Record<string, string> = { '#category': 'category' };
const values: Record<string, unknown> = {
  ':category': filters.category
};

if (filters.minPrice !== undefined) {
  keyParts.push('#price >= :minPrice');
  names['#price'] = 'price';
  values[':minPrice'] = filters.minPrice;
}

if (filters.maxPrice !== undefined) {
  keyParts.push('#price <= :maxPrice');
  names['#price'] = 'price';
  values[':maxPrice'] = filters.maxPrice;
}

const input: QueryCommandInput = {
  TableName: this.table,
  IndexName: CATEGORY_INDEX,
  KeyConditionExpression: keyParts.join(' AND '),
  // ...
};
```

Si ambos límites están presentes, `keyParts` contiene tres condiciones:

```text
#category = :category
#price >= :minPrice
#price <= :maxPrice
```

Unidas:

```text
#category = :category AND #price >= :minPrice AND #price <= :maxPrice
```

### 3.2 Expresión exacta capturada

Se interceptó el `QueryCommandInput` real enviado al cliente de DynamoDB:

```text
KCE=#category = :category AND #price >= :minPrice AND #price <= :maxPrice
EAN={"#category":"category","#price":"price","#stock":"stock"}
EAV={":category":"laptop",":minPrice":500,":maxPrice":1000,":zero":0}
```

La expresión tiene **dos condiciones sobre `#price`**.

### 3.3 Esquema del GSI

**Definición en código:** `backend/src/scripts/setup-table.ts:42-50`

```ts
GlobalSecondaryIndexes: [
  {
    IndexName: 'category-price-index',
    KeySchema: [
      { AttributeName: 'category', KeyType: 'HASH' },
      { AttributeName: 'price', KeyType: 'RANGE' }
    ],
    Projection: { ProjectionType: 'ALL' }
  }
]
```

**Estado real en DynamoDB Local:**

```text
table=TechStoreProducts status=ACTIVE
tableKeys=[{"AttributeName":"id","KeyType":"HASH"}]
gsi=category-price-index status=ACTIVE
keys=[{"AttributeName":"category","KeyType":"HASH"},{"AttributeName":"price","KeyType":"RANGE"}]
projection=ALL
```

Por tanto:

- `category` es la clave de partición: admite una igualdad.
- `price` es la clave de ordenación: admite **una sola** condición (`=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `begins_with`).

Dos condiciones sobre `price` violan la restricción de DynamoDB.

### 3.4 Explicación técnica

DynamoDB exige que `KeyConditionExpression` contenga como máximo:

- Una condición sobre la clave de partición.
- Una condición sobre la clave de ordenación.

No se pueden encadenar `#price >= :minPrice AND #price <= :maxPrice` sobre la misma clave. Para expresar un rango inclusivo se debe usar una única condición:

```text
#price BETWEEN :minPrice AND :maxPrice
```

`BETWEEN` es inclusivo, por lo que es equivalente a `>= min AND <= max`.

### 3.5 Por qué el error llega como 500 genérico

`ProductService.list()` no captura la `ValidationException`; solo transforma `InvalidCursorError`. El middleware de errores devuelve:

```json
{"status":"error","code":"INTERNAL_ERROR","message":"Error interno del servidor."}
```

El mensaje original de DynamoDB no se expone al cliente. Esto es coherente con el hallazgo T23 F-11 (el backend oculta la causa real del error), pero no es la causa del fallo.

---

## 4. Endpoints y consultas afectadas

### 4.1 `GET /api/products`

Afectado cuando se envían simultáneamente:

```text
category + minPrice + maxPrice
```

Ejemplo mínimo:

```text
GET /api/products?category=laptop&minPrice=500&maxPrice=1000&inStockOnly=true
```

También falla si se añaden `q`, `cpu`, `ramGb`, etc., porque esas condiciones van a `FilterExpression`, no a `KeyConditionExpression`.

### 4.2 `POST /api/chat`

Afectado cuando el modelo ejecuta `search_products` con:

```json
{
  "category": "laptop",
  "minPrice": 500,
  "maxPrice": 1000
}
```

Camino:

```text
ChatService.chat()
→ ToolExecutor.execute('search_products')
→ DynamoProductRepository.list()
→ queryPage()
→ QueryCommand con dos condiciones sobre price
→ ValidationException
```

`ChatService.executeTool()` no captura excepciones del repositorio (`chat.service.ts:410-419`), por lo que el error se propaga y la API responde 500.

### 4.3 Consultas no afectadas

| Caso | Camino | Resultado |
|---|---|---|
| `category` + solo `minPrice` | GSI Query con una condición de precio | 200 |
| `category` + solo `maxPrice` | GSI Query con una condición de precio | 200 |
| `minPrice` + `maxPrice` sin categoría | Scan con `FilterExpression` | 200 |
| `get_product_details` | `GetCommand` por `id` | No usa KCE |
| `check_product_stock` | `GetCommand` por `id` | No usa KCE |
| `compare_products` | `BatchGetCommand` por IDs | No usa KCE |

### 4.4 Mensaje exacto del usuario

No hay logs persistentes que permitan identificar la frase exacta que envió el usuario. Lo que sí está demostrado es la clase de consulta que lo provoca: `category` + ambos límites de precio.

El frontend del catálogo no envía `minPrice` ni `maxPrice` (no se encontraron referencias en `frontend/src`). La vía más probable en la interfaz es el chat, cuando el modelo traduce una petición de rango de precio a `search_products` con ambos límites. La frase exacta queda **NO DETERMINABLE** sin logs de la petición.

---

## 5. `FilterExpression` y GSI

### 5.1 `buildFilter()`

**Archivo:** `backend/src/repositories/product.repository.ts:129-170`

`buildFilter()` genera condiciones para:

- `minPrice` / `maxPrice` si `includePrice` es `true`.
- `inStockOnly`.
- `q` (texto).

En `queryPage()` se llama con:

```ts
const filter = buildFilter(filters, { includePrice: false });
```

Por eso el precio **no** se duplica en `FilterExpression`; se coloca únicamente en `KeyConditionExpression`. El problema es que se coloca dos veces.

En `scanPage()` se llama con:

```ts
const filter = buildFilter(filters, { includePrice: true });
```

En el camino sin categoría, ambos límites de precio van a `FilterExpression`:

```text
#price >= :minPrice AND #price <= :maxPrice
```

`FilterExpression` sí admite múltiples condiciones sobre el mismo atributo. Por eso:

```text
GET /api/products?minPrice=500&maxPrice=1000&inStockOnly=true
```

responde 200.

### 5.2 GSI

El GSI `category-price-index` existe, está `ACTIVE` y proyecta todos los atributos. El problema no es el índice ni los datos: es la expresión construida por el backend.

### 5.3 Otros generadores de `KeyConditionExpression`

Se revisó todo el proyecto:

| Archivo | Expresión | ¿Riesgo? |
|---|---|---|
| `backend/src/repositories/product.repository.ts:289` | `#category = :category AND #price >= :minPrice AND #price <= :maxPrice` | **Sí, dos condiciones sobre `price`** |
| `backend/src/scripts/verify-emulator.ts:72` | `#category = :category AND #price <= :maxPrice` | No, una sola condición |
| `backend/scripts/backup/restore-logical.mjs:187` | `#category = :category` | No, una sola condición |

No hay otros generadores en el código de la aplicación.

---

## 6. Cobertura de pruebas

El fallo no fue detectado por la suite actual. Las pruebas existentes cubren límites aislados, pero no la combinación que rompe DynamoDB.

| Prueba / archivo | Cobertura | ¿Cubre category + min + max? |
|---|---|---|
| `backend/tests/api.test.ts:72-86` | `category` + `maxPrice` | No |
| `backend/tests/api.test.ts:88-111` | `category` + `cpu` + `ramGb` + `maxPrice` | No |
| `backend/tests/api.test.ts:113-125` | `minPrice` + `maxPrice` sin categoría (rango invertido → 400) | No |
| `backend/tests/commercial-validation.test.ts` | Múltiples búsquedas con `maxPrice`; una con `minPrice` aislado | No |
| `backend/src/scripts/verify-emulator.ts` | Query real con `maxPrice` únicamente | No |
| `backend/src/scripts/verify-commercial-integrity.ts` | `maxPrice` aislado y `minPrice` aislado | No |
| `backend/tests/helpers.ts` (`FakeRepository`) | Filtra en memoria | No reproduce la restricción de DynamoDB |

La `FakeRepository` no construye `KeyConditionExpression`, por lo que las pruebas unitarias no pueden detectar esta regla. Se necesita una prueba contra DynamoDB Local o una prueba que capture el `QueryCommandInput`.

**Conclusión:** la suite pasaba porque ninguna prueba ejecutaba `category` + `minPrice` + `maxPrice` contra el GSI real.

---

## 7. Corrección propuesta (no implementada)

### 7.1 Cambio en `queryPage()`

Sustituir las dos condiciones de precio por una sola:

```ts
if (filters.minPrice !== undefined && filters.maxPrice !== undefined) {
  keyParts.push('#price BETWEEN :minPrice AND :maxPrice');
  names['#price'] = 'price';
  values[':minPrice'] = filters.minPrice;
  values[':maxPrice'] = filters.maxPrice;
} else if (filters.minPrice !== undefined) {
  keyParts.push('#price >= :minPrice');
  names['#price'] = 'price';
  values[':minPrice'] = filters.minPrice;
} else if (filters.maxPrice !== undefined) {
  keyParts.push('#price <= :maxPrice');
  names['#price'] = 'price';
  values[':maxPrice'] = filters.maxPrice;
}
```

Resultado:

```text
#category = :category AND #price BETWEEN :minPrice AND :maxPrice
```

Una condición sobre `category` y una sobre `price`. Es la forma correcta para el GSI.

### 7.2 Alternativa

Colocar un límite en `KeyConditionExpression` y el otro en `FilterExpression`:

```text
KeyConditionExpression: #category = :category AND #price >= :minPrice
FilterExpression: #price <= :maxPrice
```

Funciona, pero es menos eficiente: DynamoDB leería todos los elementos desde `minPrice` y filtraría el máximo después. `BETWEEN` aprovecha mejor la clave de ordenación y es la opción recomendada.

### 7.3 Pruebas de regresión sugeridas

1. **API HTTP real o con DynamoDB Local:**
   ```text
   GET /api/products?category=laptop&minPrice=500&maxPrice=1000&inStockOnly=true
   ```
   Debe responder 200 y devolver los laptops dentro del rango.

2. **Repositorio con captura del `QueryCommandInput`:**
   Verificar que `KeyConditionExpression` contiene exactamente una condición sobre `#price`.

3. **Chat con LLM guionizado:**
   `search_products` con `category`, `minPrice` y `maxPrice` debe completar sin `ValidationException`.

4. **Caso límite:** `minPrice === maxPrice` debe funcionar con `BETWEEN`.

5. **Caso sin categoría:** confirmar que el camino `Scan` sigue funcionando con ambos límites en `FilterExpression`.

### 7.4 Consideración adicional

Conviene centralizar la construcción de `KeyConditionExpression` en una función pequeña y probarla de forma aislada. Así se evita que futuras combinaciones de filtros vuelvan a añadir dos condiciones sobre la misma clave.

---

## 8. Impacto

| Aspecto | Evaluación |
|---|---|
| Funcionalidad | **Alta**: un filtro válido de rango de precio con categoría devuelve 500 |
| Chat | **Alta**: una petición de rango de precio puede romper la conversación |
| Integridad de datos | **Ninguna**: la consulta falla antes de leer o escribir; no hay corrupción |
| Catálogo | Sin cambios; los datos y el GSI están correctos |
| Proveedor de IA | No relacionado; el fallo es determinista en el repositorio |
| Frecuencia | Depende de cuántas consultas usen categoría + rango de precio |

No es un problema de DynamoDB Local ni del índice: es una expresión inválida construida por el backend.

---

## 9. Integridad de recursos

### 9.1 Operaciones realizadas

- `GetItem`, `Query`, `Scan`, `BatchGet` y `DescribeTable` de solo lectura.
- Ninguna operación `PutItem`, `UpdateItem`, `DeleteItem`, `BatchWriteItem` ni migración.
- Ninguna escritura en tablas, índices o volúmenes.
- Ningún reinicio ni eliminación de contenedores.
- Ninguna modificación de `.env`, credenciales, catálogo, código, pruebas o documentos protegidos durante T26.
- Ningún commit, push ni deploy.

### 9.2 Estado de DynamoDB

| Comprobación | Resultado |
|---|---|
| Tabla `TechStoreProducts` | `ACTIVE` |
| Clave de tabla | `id` (HASH) |
| GSI `category-price-index` | `ACTIVE` |
| Claves del GSI | `category` (HASH), `price` (RANGE) |
| Proyección | `ALL` |
| Filas | 24 |
| IDs únicos | 24 |

### 9.3 Archivos

| Comprobación | Resultado |
|---|---|
| Código modificado | Ninguno |
| Pruebas modificadas | Ninguna |
| Configuración modificada | Ninguna durante T26 |
| Informe nuevo | `docs/T26_INFORME_DIAGNOSTICO_DYNAMODB.md` |
| Archivos fuente antes del informe | 123 |
| Archivos fuente después del informe | 124 |

---

## 10. Clasificación de afirmaciones

| Afirmación | Clasificación |
|---|---|
| El error es `ValidationException: KeyConditionExpressions must only contain one condition per key` | **DEMOSTRADO** |
| `queryPage()` genera dos condiciones sobre `price` | **DEMOSTRADO** (expresión capturada) |
| El GSI tiene `category` como HASH y `price` como RANGE | **DEMOSTRADO** (código y `DescribeTable`) |
| `GET /api/products` con categoría + ambos precios devuelve 500 | **DEMOSTRADO** |
| `GET /api/products` con una sola cota o sin categoría funciona | **DEMOSTRADO** |
| El chat propaga la misma excepción cuando la herramienta envía ambos precios | **DEMOSTRADO** con LLM guionizado |
| La suite actual no cubre esta combinación | **DEMOSTRADO** |
| La consulta con `BETWEEN` funciona y devuelve los productos esperados | **DEMOSTRADO** |
| La frase exacta del usuario que originó el error | **NO DETERMINABLE** (sin logs de la petición) |
| La corrección propuesta resuelve el fallo | **DEMOSTRADO** a nivel de consulta de solo lectura; no implementada |

---

## 11. Veredicto

**Causa raíz: DEMOSTRADA.**

El error se produce en `DynamoProductRepository.queryPage()` porque construye un `KeyConditionExpression` con dos condiciones sobre la clave de ordenación `price` del GSI `category-price-index`:

```text
#category = :category AND #price >= :minPrice AND #price <= :maxPrice
```

DynamoDB solo admite una condición por clave. La corrección es usar una única condición:

```text
#category = :category AND #price BETWEEN :minPrice AND :maxPrice
```

No se implementó ningún cambio. El diagnóstico termina aquí.

**STOP ABSOLUTO.**
