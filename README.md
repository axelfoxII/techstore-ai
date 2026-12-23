# TechStore AI

Asistente vendedor de tecnología con recomendaciones fundamentadas en un catálogo real de productos.

> **Estado:** MVP implementado (T07). Catálogo de 24 productos en AWS Emulator, API REST, herramientas de DeepSeek y frontend Angular. La integración en vivo con DeepSeek requiere `DEEPSEEK_API_KEY` en el backend; sin ella, `/api/chat` devuelve un error controlado `AI_NOT_CONFIGURED`. La documentación de referencia es `docs/ARCHITECTURE.md` v1.2.

## Estructura

```text
techstore-ai/
├── docs/          # Arquitectura, guía de estudiantes e informes T06/T07
├── frontend/      # Angular 20 standalone + Tailwind CSS 4
├── backend/       # Node.js 24 + Express + TypeScript estricto + Zod
└── infra/         # Configuración local (AWS Emulator)
```

## Requisitos

- Node.js 24.21.0 o compatible con `>=24`
- npm 11+
- Docker Desktop con AWS Emulator en `https://127.0.0.1:9297`

## Puesta en marcha

### 1. AWS Emulator

Arranca el emulador local (ver `infra/aws-emulator/README.md`). El backend espera:

- Endpoint `https://127.0.0.1:9297`
- Certificado `%USERPROFILE%\.aws\emulator\9297\ca.pem`
- Credenciales de `%USERPROFILE%\.aws\emulator\9297\emulator_credentials`

### 2. Backend

```bash
cd backend
cp .env.example .env   # completar AWS_CA_PATH y credenciales del emulador
npm install
npm run db:setup       # crea TechStoreProducts (+GSI) y TechStoreCatalogCategories
npm run db:seed        # carga el catálogo de demostración (24 productos)
npm run db:seed-categories         # categorías comerciales + asociación inicial (dry-run)
npm run db:seed-categories -- --apply
npm run db:verify      # verifica operaciones reales contra el emulador
npm run db:verify-chat # comparación de extremo a extremo contra el emulador
npm run dev            # http://127.0.0.1:3000
```

Scripts disponibles: `dev`, `build`, `start`, `typecheck`, `test`, `test:watch`, `db:setup`, `db:seed`, `db:seed-categories`, `db:reconcile-categories`, `db:verify`, `db:verify-chat`.

`db:seed-categories` es idempotente: crea «Sin categoría» y las categorías iniciales por tipo técnico, y solo asocia productos que aún no tengan categoría comercial. Sin `--apply` no escribe nada. `db:reconcile-categories` recalcula contadores y elimina asociaciones huérfanas; también exige `--apply`.

Si existe `DEEPSEEK_API_KEY` en `.env`, `/api/chat` usa DeepSeek. Sin clave, los endpoints de catálogo y salud funcionan y el chat responde 503 controlado.

### 3. Frontend

```bash
cd frontend
npm install
npm start              # http://localhost:4200
```

El frontend consume `http://localhost:3000/api` y nunca accede a DynamoDB ni contiene claves.

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Liveness del servicio (no depende de DynamoDB). |
| GET | `/api/health/ready` | Readiness: comprueba la tabla DynamoDB. |
| GET | `/api/products` | Catálogo con filtros `category`, `cpu`, `ramGb`, `screenInches`, `minPrice`, `maxPrice`, `inStockOnly`, `q`, `limit`, `cursor`. |
| GET | `/api/products/:id` | Producto por ID (`lap-*`, `mon-*`, `per-*`, `com-*`). |
| POST | `/api/chat` | Conversación; devuelve `products` construidos solo desde DynamoDB. |

### Ciclo de vida administrativo

Todos los endpoints exigen sesión con rol `ADMIN`, conservan la concurrencia
optimista mediante `expectedVersion` y usan el prefijo `/api/admin/products`.

| Método | Ruta | Descripción |
|---|---|---|
| DELETE | `/api/admin/products/:id` | Baja lógica reversible (“desactivar”); conserva registro y galería. |
| POST | `/api/admin/products/:id/reactivate` | Reactiva un producto inactivo conservando ID, datos, stock e imágenes. |
| DELETE | `/api/admin/products/:id/permanent` | Eliminación definitiva solo de inactivos; exige `confirmation` igual al ID exacto. |

La galería de un producto inactivo sigue siendo editable. Solo se bloquea
mientras existe una purga en curso o fallida. La eliminación definitiva protege
los archivos referenciados por otros productos y deja la fila reintentable si el
borrado físico falla.

### Contrato de filtros

`GET /api/products` y la herramienta `search_products` comparten el mismo contrato:

| Filtro | Tipo | Comportamiento |
|---|---|---|
| `category` | `laptop` \| `monitor` \| `peripheral` \| `component` | Igualdad exacta. |
| `cpu` | texto (2–40) | Subcadena sin distinguir mayúsculas sobre `specs.cpu`. |
| `ramGb` | entero (4–128) | Igualdad exacta sobre `specs.ramGb`. |
| `screenInches` | número (8–60) | Igualdad exacta sobre `specs.screenInches`. |
| `minPrice` / `maxPrice` | número (0–100000) | Rango inclusivo sobre `price`; `minPrice` no puede superar `maxPrice`. |
| `inStockOnly` | `true` \| `false` | En la API, limita a productos con `stock > 0` cuando es `true`. Las búsquedas genéricas del chatbot no lo fuerzan: incluyen productos activos agotados y cada resultado informa `inStock`. |
| `q` | texto (1–80) | Subcadena sin distinguir mayúsculas sobre nombre, marca, categoría y palabras clave. La herramienta lo recibe como `query`. |
| `limit` | entero (1–50 API / 1–10 herramienta) | Máximo de resultados. |
| `cursor` | texto | Solo API: paginación opaca. |

Cualquier parámetro no admitido produce `400 VALIDATION_ERROR`; no se ignora en silencio.

## Herramientas del asistente

`search_products`, `get_product_details`, `check_product_stock`, `compare_products`. Todas son de solo lectura, validan argumentos con Zod y están limitadas en número de rondas. El inventario no se modifica.

## Pruebas

```bash
cd backend && npm test                                   # Vitest: 36 pruebas
cd frontend && npx ng test --watch=false --browsers=ChromeHeadless  # Karma: 5 pruebas
```

## Alcance de compatibilidad

Verificado contra AWS Emulator 1.0.1036: `ListTables`, `DescribeTable`, `GetItem`, `Query`, `Scan` y `BatchGetItem` sobre la tabla creada. No se asume paridad total con AWS real.

## Exclusiones del MVP

Sin RAG, embeddings, SQS, Lambda, microservicios, autenticación avanzada, pagos, carrito, pedidos, facturación, envíos, analítica ni persistencia de conversaciones en DynamoDB.
