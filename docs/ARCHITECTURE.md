# TechStore AI — Arquitectura del Sistema

> **Estado del documento:** Arquitectura propuesta (diseño). No describe una implementación terminada.
> **Versión:** 1.2 — Documento de referencia para el MVP (regularización T04-B: AWS Emulator).
> **Fecha límite del MVP:** martes 8 de diciembre de 2026.
> **Ámbito:** Documentación. No implica código, infraestructura desplegada ni dependencias instaladas.

### Registro de cambios

| Versión | Cambio | Origen |
|---|---|---|
| 1.0 | Documento inicial de arquitectura. | T01 |
| 1.1 | Garantía de integridad comercial; estrategia de búsqueda MVP; contrato de respuesta estructurada; resolución de AD-06, AD-07 y AD-08; consistencia de diagramas y flujo. | T01-R1 |
| 1.2 | AWS Emulator adoptado en sustitución de LocalStack; evidencia T02 incorporada con alcance limitado; referencias de nube y costes corregidas. | T04-B |

---

## 1. Descripción del proyecto

**TechStore AI** es una tienda tecnológica educativa cuyo componente principal es un **asistente vendedor basado en inteligencia artificial**.

El usuario puede explicar sus necesidades en **lenguaje natural**. El asistente interpreta sus requisitos, consulta el **catálogo real** de la tienda y recomienda **productos existentes**, justificando cada recomendación con datos verificables (características, precio y disponibilidad).

El proyecto tiene dos propósitos simultáneos:

1. **Propósito de producto:** demostrar cómo integrar un modelo de lenguaje en un flujo comercial real sin permitir que el modelo invente datos.
2. **Propósito educativo:** servir como proyecto guía para los estudiantes de **Code Craft Zone**, recorriendo frontend, backend, base de datos NoSQL, infraestructura local y orquestación de herramientas de IA.

---

## 2. Objetivo funcional

### 2.1 Ejemplo de referencia

Un cliente escribe:

> «Necesito una laptop para programación, con Ryzen 7, 16 GB de RAM y un presupuesto máximo de 700 dólares».

### 2.2 Comportamiento esperado del asistente

El chatbot debe:

1. **Interpretar** la solicitud en lenguaje natural.
2. **Identificar** el presupuesto (700 USD) y las características técnicas (Ryzen 7, 16 GB de RAM, uso: programación) y traducirlas a argumentos de herramienta.
3. **Solicitar** al backend las consultas necesarias mediante herramientas controladas.
4. **Obtener** productos reales desde DynamoDB.
5. **Evaluar** cuáles cumplen los criterios (presupuesto, CPU, memoria, disponibilidad) **en el backend**, no en el modelo.
6. **Construir** en el backend las tarjetas de producto y los datos comerciales finales a partir de los registros reales.
7. **Presentar** recomendaciones justificadas, explicando *por qué* cada producto encaja, con datos comerciales que **provienen de DynamoDB** y no del texto del modelo.

### 2.3 Regla de honestidad comercial

Si **no existen productos adecuados**, el asistente debe **comunicarlo con claridad** y, si aporta valor, proponer **alternativas reales del catálogo** (por ejemplo, un producto algo más caro o con una característica distinta que **sí exista** en DynamoDB). **Nunca debe inventar productos, precios ni existencias.**

La garantía no depende de que el modelo "se porte bien": depende de que **el backend construye la respuesta comercial a partir de DynamoDB** y de que los campos comerciales del resultado **no se toman del texto generado** (ver §6.5 y §7.2).

### 2.4 Casos funcionales del MVP

| Caso | Descripción | Resultado esperado |
|---|---|---|
| Búsqueda por características | «laptop Ryzen 7, 16 GB, máx. 700 USD» | Lista de productos que cumplen, con justificación |
| Consulta de detalle | «¿qué puertos tiene ese modelo?» | Ficha del producto real |
| Verificación de stock | «¿está disponible?» | Estado de disponibilidad real |
| Comparación | «compara las dos primeras» | Tabla comparativa con datos reales |
| Sin coincidencias | «laptop de 300 USD con RTX 4090» | `products: []` + explicación de ausencia de resultados (sin inventar) |

---

## 3. Arquitectura tecnológica

> **Nota:** todas las tecnologías de esta sección son **previstas**. Al momento de redactar este documento no existe implementación en el repositorio.

### 3.1 Frontend — Angular 20 (standalone)

- **Función:** construir la interfaz de conversación, la entrada de mensajes, la presentación de recomendaciones y la visualización del catálogo.
- **Por qué:** Angular 20 con componentes **standalone** simplifica la organización del proyecto (sin `NgModule` obligatorios), mejora la carga diferida y es el estándar actual del framework. Es un stack ampliamente usado en el ecosistema hispanohablante y adecuado para fines didácticos.

### 3.2 Estilos — Tailwind CSS 4

- **Función:** dar estilo a la interfaz mediante clases utilitarias.
- **Por qué:** permite construir una UI limpia y responsiva sin escribir grandes hojas de estilo propias, lo que reduce la curva de aprendizaje y mantiene el foco en la lógica de la aplicación.

### 3.3 Backend — Node.js 24 + Express

- **Función:** exponer la API REST, validar solicitudes, orquestar las conversaciones, ejecutar las herramientas de consulta, construir la respuesta comercial y proteger los secretos.
- **Por qué:** Node.js comparte lenguaje (TypeScript/JavaScript) con el frontend, lo que facilita el aprendizaje y la reutilización de tipos. Express es un framework HTTP minimalista, fácil de leer y muy documentado, ideal para un proyecto educativo.

### 3.4 Lenguaje — TypeScript estricto

- **Función:** tipar contratos de API, modelos de producto, argumentos de herramientas y respuestas del modelo.
- **Por qué:** el modo estricto detecta errores en tiempo de compilación, documenta la forma de los datos y es especialmente valioso cuando se integra un modelo de lenguaje, ya que obliga a validar explícitamente lo que llega desde fuera.

### 3.5 Base de datos — Amazon DynamoDB (emulado con AWS Emulator)

- **Función:** almacenar el catálogo de productos, sus características técnicas, precios, disponibilidad y stock.
- **Por qué:** DynamoDB es una base NoSQL orientada a consultas por clave y altamente escalable. Su modelo encaja con un catálogo de productos. En el MVP se usa contra una **instancia local emulada con AWS Emulator**, no contra la nube de AWS.
- **Rol en la integridad:** es la **fuente de verdad comercial**. Precios, características, identificadores y existencias solo se consideran válidos si existen en DynamoDB.

### 3.6 Infraestructura local — Docker Desktop + AWS Emulator

- **Función:** ejecutar en la máquina de desarrollo un emulador local del servicio DynamoDB.
- **Por qué:** permite desarrollar y demostrar el flujo del MVP contra un endpoint local (`https://127.0.0.1:9297`) en lugar de depender de la nube de AWS. Docker Desktop proporciona el runtime de contenedores; AWS Emulator expone el servicio emulado.
- **Alcance verificado:** la evidencia disponible se limita a `ListTablesCommand` sobre DynamoDB (ver §3.11). **No** se ha demostrado compatibilidad completa con AWS ni con todas las operaciones de DynamoDB.
- **Licencia y costes:** no se asumen ni se prometen. Deben verificarse en la documentación oficial del emulador antes de cualquier uso fuera del entorno de desarrollo.

### 3.7 Inteligencia artificial — DeepSeek API

- **Función:** comprender el lenguaje natural, extraer requisitos, decidir qué herramienta invocar y redactar la explicación final a partir de datos reales.
- **Por qué:** DeepSeek ofrece una API compatible con el patrón de *chat completions* y **Tool Calling**, con buena calidad en español. Las condiciones de uso, límites y coste deben verificarse en su documentación oficial. El backend es el único que habla con DeepSeek; el frontend nunca lo hace directamente.
- **Límite explícito:** el modelo **interpreta y redacta**, pero **no** es autoridad sobre datos comerciales. Sus salidas de texto no se usan para construir precios, características, identificadores ni existencias.

### 3.8 Acceso a AWS — AWS SDK para JavaScript (v3)

- **Función:** que el backend se comunique con DynamoDB usando la API oficial.
- **Por qué:** el SDK v3 es modular, tipado y permite apuntar a un **endpoint local** (AWS Emulator) mediante configuración, sin cambiar el código de negocio. Otros servicios (S3, SQS, Lambda) quedan fuera del MVP y no se asume su compatibilidad.

### 3.9 Validación de esquemas — Zod

- **Función:** validar los cuerpos de las solicitudes HTTP y los argumentos de las herramientas antes de ejecutar cualquier consulta.
- **Por qué:** Zod es una librería de validación declarativa para TypeScript, con inferencia de tipos, mensajes de error claros y rechazo de campos inesperados. Encaja con el modo estricto y permite centralizar los contratos (ver §6.3).
- **Estado:** decisión adoptada para el MVP (resuelve AD-08).

### 3.10 Resumen del stack

| Capa | Tecnología | Estado |
|---|---|---|
| Frontend | Angular 20 standalone | Prevista |
| Estilos | Tailwind CSS 4 | Prevista |
| Backend | Node.js 24 + Express | Prevista |
| Lenguaje | TypeScript estricto | Previsto |
| Validación | Zod | Prevista |
| Base de datos | DynamoDB (AWS Emulator) | Prevista |
| Contenedores | Docker Desktop | Prevista |
| Emulación AWS | AWS Emulator | Prevista |
| IA | DeepSeek API | Prevista |
| SDK AWS | AWS SDK for JavaScript v3 | Previsto |

### 3.11 Evidencia de compatibilidad T02 (alcance limitado)

La prueba aislada T02 verificó **únicamente** lo siguiente:

| Elemento | Valor demostrado |
|---|---|
| Entorno de ejecución | Node.js **24.21.0** |
| SDK | AWS SDK for JavaScript **v3** (`@aws-sdk/client-dynamodb` 3.1184.0) |
| Endpoint | **`https://127.0.0.1:9297`** |
| TLS | Conexión HTTPS válida usando el certificado local del emulador |
| Operación ejecutada | **`ListTablesCommand`** |
| Resultado | **HTTP 200**, sin errores TLS |
| Tablas existentes | **0** |

**Lo que esta evidencia NO demuestra:**

- Compatibilidad completa con AWS.
- Compatibilidad con todas las operaciones de DynamoDB (`PutItem`, `GetItem`, `Query`, `Scan`, `UpdateItem`, `DeleteItem`, índices, transacciones, etc.).
- Compatibilidad con S3, SQS o Lambda.
- Que el emulador sea equivalente funcional a DynamoDB en la nube.
- Condiciones de licencia, soporte o coste del emulador.

> **Regla de redacción:** cualquier afirmación sobre compatibilidad debe limitarse a lo efectivamente probado y registrado.

---

## 4. Diagrama de arquitectura

```mermaid
flowchart LR
    subgraph Cliente["Cliente (navegador)"]
        U["Usuario"]
        A["Angular 20<br/>Standalone + Tailwind 4"]
    end

    subgraph Servidor["Backend (Node.js 24 + Express)"]
        API["API REST<br/>/api/chat, /api/products"]
        ORQ["Orquestador de conversación<br/>(servicio de IA)"]
        VAL["Validación de esquemas (Zod)<br/>solicitudes y argumentos"]
        TOOLS["Herramientas controladas<br/>search_products · get_product_details<br/>check_product_stock · compare_products"]
        CONS["Constructor de respuesta<br/>productos verificados + message"]
    end

    subgraph IA["Capa de IA"]
        DS["DeepSeek API<br/>(LLM + Tool Calling)"]
    end

    subgraph Datos["Datos"]
        DDB[("DynamoDB<br/>AWS Emulator local<br/>fuente de verdad comercial")]
    end

    U -->|"lenguaje natural"| A
    A -->|"HTTPS / JSON"| API
    API --> VAL
    VAL --> ORQ
    ORQ -->|"1. prompt + definición de herramientas"| DS
    DS -->|"2. tool_call (nombre + argumentos)"| ORQ
    ORQ -->|"3. argumentos a validar"| VAL
    VAL -->|"4. argumentos válidos"| TOOLS
    TOOLS -->|"5. consulta SDK AWS v3"| DDB
    DDB -->|"6. registros reales"| TOOLS
    TOOLS -->|"7. registros reales"| CONS
    CONS -->|"8. productos verificados (datos comerciales)"| ORQ
    ORQ -->|"9. resultados reales al modelo"| DS
    DS -->|"10. solo texto explicativo"| ORQ
    ORQ -->|"11. texto + productos verificados"| CONS
    CONS -->|"12. respuesta estructurada"| API
    API -->|"JSON estructurado"| A
    A -->|"recomendaciones justificadas"| U
```

### 4.1 Lectura del diagrama

- **Línea de IA (pasos 1, 2, 9, 10):** el backend envía el mensaje del usuario y la **definición de herramientas** a DeepSeek. DeepSeek **no consulta datos**: decide *qué herramienta llamar* y con *qué argumentos*, y luego redacta un **texto explicativo** usando los resultados que el backend le devuelve.
- **Línea de datos (pasos 5, 6):** **solo el backend** habla con DynamoDB, mediante el AWS SDK apuntando al endpoint local de AWS Emulator. La IA nunca abre una conexión a la base de datos.
- **Puntos de control (pasos 3, 4, 7, 8, 11, 12):** el backend valida los argumentos con Zod, ejecuta la herramienta con permisos limitados, recibe los registros reales y **construye él mismo** los datos comerciales de la respuesta. El texto del modelo se incorpora solo como `message`; **nunca** como fuente de precios, especificaciones, identificadores ni existencias.
- **Consumo en Angular:** Angular recibe **datos estructurados ya verificados** por Node.js (`products` + `message`) y **no** interpreta ni extrae información comercial del texto generado por el modelo.

---

## 5. Responsabilidades de los componentes

### 5.1 Angular

- Interfaz de conversación (historial de mensajes, indicador de escritura).
- Entrada de mensajes del usuario.
- Visualización de recomendaciones (tarjetas de producto con justificación).
- Presentación del catálogo y de las fichas de producto.
- Comparación visual de productos.
- **Consume datos estructurados verificados** por Node.js (`products`); no extrae información comercial del texto del modelo.
- **No** contiene claves API ni lógica de negocio sensible.

### 5.2 Node.js y Express

- Exponer la **API REST** consumida por Angular.
- **Validar** las solicitudes entrantes y los argumentos de herramientas con **Zod** (forma, tipos, límites, campos inesperados).
- **Gestionar** el estado de la conversación (en memoria para el MVP, ver §6.7).
- **Orquestar** el ciclo de Tool Calling con DeepSeek.
- **Ejecutar** las herramientas de consulta de productos.
- **Construir** las tarjetas y los datos comerciales finales a partir de los registros reales de DynamoDB.
- **Verificar** que todo dato comercial devuelto al cliente exista en la base de datos.
- **Manejar errores** y timeouts de forma controlada.
- Custodiar la **API Key de DeepSeek**.

### 5.3 DeepSeek API

- **Comprender** el lenguaje natural del usuario.
- **Extraer** requisitos (presupuesto, características, uso).
- **Seleccionar** la herramienta adecuada y construir sus argumentos.
- **Redactar** un mensaje explicativo a partir de los resultados reales que el backend le entrega.
- **No** tiene acceso directo a la base de datos ni a secretos de infraestructura.
- **No** es autoridad sobre datos comerciales: no puede fijar precios, características, identificadores ni existencias.

### 5.4 DynamoDB

- Almacenar el **catálogo de productos**.
- Guardar **características técnicas**, **precios**, **disponibilidad** y **stock**.
- Servir como **única fuente de verdad** para las recomendaciones.
- Ser la autoridad final: un dato comercial que no exista aquí **no se muestra**.

### 5.5 AWS Emulator

- Proporcionar un **entorno local** que emula el servicio DynamoDB en el endpoint `https://127.0.0.1:9297`.
- Permitir el desarrollo del MVP sin depender de la nube de AWS.
- Alojar (en el MVP) la tabla de DynamoDB utilizada por el backend.
- **No** se asume compatibilidad completa con AWS ni con todos los servicios u operaciones; el alcance verificado está en §3.11.

---

## 6. Arquitectura del chatbot

### 6.1 ¿Qué es Tool Calling?

**Tool Calling** (o *function calling*) es un mecanismo por el cual el modelo de lenguaje **no responde directamente** con datos, sino que indica al backend:

> «Para responder, necesito ejecutar la función `search_products` con estos argumentos: `{ "category": "laptop", "cpu": "Ryzen 7", "ramGb": 16, "maxPrice": 700 }`».

El backend **valida** esos argumentos, **ejecuta** la función contra DynamoDB y devuelve el resultado al modelo. El modelo, entonces, redacta un **texto explicativo**.

**Importante:** Tool Calling **no garantiza por sí solo** que un LLM no alucine. Es un mecanismo de *orquestación*, no una garantía de veracidad. La garantía de integridad comercial se consigue porque **Node.js construye la respuesta comercial a partir de DynamoDB** y porque los campos comerciales nunca se aceptan desde el texto generado por el modelo (ver §6.5 y §7.2).

### 6.2 Herramientas previstas

#### `search_products`

| Campo | Detalle |
|---|---|
| **Responsabilidad** | Buscar productos que cumplan criterios de categoría, características y presupuesto. |
| **Entrada** | `category` (string, opcional), `cpu` (string, opcional), `ramGb` (number, opcional), `maxPrice` (number, opcional), `minPrice` (number, opcional), `limit` (number, opcional, por defecto 5). |
| **Resultado** | Lista de productos que cumplen los criterios, con `id`, `name`, `price`, `currency`, `specs` y `inStock`. |
| **Regla** | Si no hay coincidencias, devuelve lista vacía (nunca productos inventados). |

#### `get_product_details`

| Campo | Detalle |
|---|---|
| **Responsabilidad** | Obtener la ficha completa de un producto concreto. |
| **Entrada** | `productId` (string, obligatorio). |
| **Resultado** | Objeto producto con especificaciones completas, precio, stock y descripción. |
| **Regla** | Si el `productId` no existe, devuelve un error controlado (`NOT_FOUND`). |

#### `check_product_stock`

| Campo | Detalle |
|---|---|
| **Responsabilidad** | Verificar la disponibilidad actual de un producto. |
| **Entrada** | `productId` (string, obligatorio), `quantity` (number, opcional, por defecto 1). |
| **Resultado** | `{ productId, available: boolean, stock: number, requested: number }`. |
| **Regla** | La disponibilidad refleja el stock real; no se estima ni se promete. |

#### `compare_products`

| Campo | Detalle |
|---|---|
| **Responsabilidad** | Comparar dos o más productos en las mismas dimensiones. |
| **Entrada** | `productIds` (array de string, mínimo 2, máximo 4). |
| **Resultado** | Tabla comparativa con especificaciones, precio y disponibilidad de cada producto. |
| **Regla** | Solo compara productos existentes; si falta alguno, lo indica explícitamente. |

### 6.3 Validación de argumentos

- Todos los argumentos se validan en el backend mediante **esquemas Zod** **antes** de tocar la base de datos.
- Se rechazan tipos incorrectos, valores fuera de rango, campos desconocidos y listas demasiado grandes.
- El modelo **no puede** construir consultas libres: solo puede invocar herramientas con contratos cerrados.
- Una validación fallida **no ejecuta** la herramienta; se devuelve un error controlado al orquestador.

### 6.4 Prohibición de acceso directo

> **La IA no puede acceder directamente a la base de datos.**

No recibe credenciales, no ejecuta consultas, no conoce la estructura interna de las tablas. Solo recibe los resultados que el backend decide entregarle.

### 6.5 Garantía de integridad comercial

Reglas obligatorias del MVP:

1. **DeepSeek interpreta** solicitudes y **redacta explicaciones**. Nada más.
2. **Node.js valida** los argumentos y **ejecuta** las herramientas.
3. **DynamoDB es la fuente de verdad comercial.**
4. **El backend construye** las tarjetas y los datos comerciales finales a partir de los registros reales.
5. **No se aceptan** precios, características, identificadores ni existencias provenientes de texto generado por DeepSeek.
6. **Si no hay resultados**, la herramienta devuelve una **lista vacía** y el backend informa al usuario; no se completa con datos inventados ni "aproximados" por el modelo.

> En términos prácticos: el texto del modelo es **copy**; los datos de `products` son **registros verificados**.

### 6.6 Estrategia de búsqueda inicial (catálogo MVP de 15–30 productos)

Para el tamaño de catálogo previsto en el MVP se adopta una estrategia **simple y controlada**:

1. **Consultar un conjunto acotado** de productos de DynamoDB (con un límite máximo explícito).
2. **Aplicar filtros y comparaciones en el backend**: presupuesto (`maxPrice`/`minPrice`), categoría y características técnicas.
3. **Validar** que los criterios recibidos sean coherentes (rangos válidos, tipos correctos).
4. **Limitar los resultados** devueltos (por defecto 5, máximo configurable y acotado).
5. **No usar `Scan` indiscriminadamente** como estrategia para catálogos grandes: es aceptable en el MVP por volumen reducido, pero no escala.

**Ampliación futura (no implementada en el MVP):** si el catálogo crece, será necesario revisar los patrones de consulta y valorar **índices secundarios (GSI)** o un **motor de búsqueda especializado**.

> **Decisión pendiente:** las claves definitivas de la tabla y los índices secundarios **no se fijan en este documento**. Deben definirse tras analizar los patrones reales de consulta. No se inventan índices ni claves.

### 6.7 Historial temporal de conversaciones

Resolución de AD-06 para el MVP:

- Las conversaciones se mantienen **temporalmente en memoria del backend**.
- Cada conversación se identifica mediante un **`conversationId`** generado por el backend.
- El contexto se conserva **durante la sesión de ejecución** del servidor.
- El historial tiene un **límite de tamaño** (número de mensajes y longitud) para acotar memoria y coste de tokens.
- Los datos **se pierden al reiniciar el backend**.
- **No** se implementa persistencia en DynamoDB en esta fase.

> **Evolución futura:** la persistencia durable del historial queda fuera del MVP; si se aborda, requerirá una decisión independiente sobre su modelo de datos.

---

## 7. Seguridad y confiabilidad

| Control | Implementación prevista |
|---|---|
| **API Key de DeepSeek** | Permanece **exclusivamente en el backend**, cargada desde variables de entorno. Nunca se envía al navegador. |
| **Secretos en Angular** | Angular **nunca** recibe claves, tokens ni credenciales. Solo consume la API propia. |
| **Validación de entradas** | Todo mensaje del usuario y todo argumento de herramienta se valida antes de procesarse. |
| **Permisos limitados** | Las herramientas solo permiten operaciones de **lectura** del catálogo en el MVP. |
| **Control de consultas** | Límites de resultados, longitud de mensaje, número de iteraciones de herramientas y timeouts. |
| **Fundamento en datos** | Toda recomendación cita productos que existen en DynamoDB. |
| **Integridad comercial** | Los campos comerciales de la respuesta (`products`) se construyen desde registros reales; el texto del modelo no puede modificarlos. |
| **Anti-alucinación** | Tool Calling no basta por sí solo. La protección real es estructural: datos comerciales solo desde DynamoDB y, si no hay resultados, lista vacía. |
| **Manejo de errores** | Respuestas claras para: sin coincidencias, producto inexistente, fallo de la IA, timeout o error de base de datos. |
| **Registro** | Trazas de las herramientas invocadas (sin exponer secretos) para diagnóstico. |

### 7.1 Manejo de casos sin coincidencias

Si `search_products` devuelve una lista vacía:

1. El backend recibe una **lista vacía** y la conserva como tal.
2. El backend informa al modelo que **no hay resultados**.
3. El modelo **no debe** inventar productos.
4. El backend devuelve `products: []` y un `message` que explica la ausencia de coincidencias, pudiendo sugerir relajar criterios (presupuesto o característica).
5. Angular muestra la lista vacía y el mensaje; **no** reconstruye productos a partir del texto.

### 7.2 Integridad de los datos comerciales

- Los campos `id`, `name`, `price`, `currency`, `specs`, `inStock` y cualquier dato comercial de `products` se toman **exclusivamente** de DynamoDB.
- El backend **reconstruye/verifica** cada producto antes de enviarlo: si un identificador no existe, se descarta.
- El `message` redactado por el modelo **puede** mencionar productos, pero sus cifras y especificaciones **no se usan** para poblar `products`.
- Cualquier divergencia entre el texto del modelo y los registros reales se resuelve **a favor de DynamoDB**.
- Si el modelo afirma algo no respaldado por los datos, la interfaz sigue mostrando la información verificada.

### 7.3 Imágenes de producto

Resolución de AD-07 para el MVP:

- **S3 queda excluido** del MVP inicial.
- Se permiten **imágenes locales** (en `assets`) o **URLs de prueba** si son necesarias para la interfaz.
- La **falta de imagen no bloquea** el chatbot, la búsqueda ni las recomendaciones.
- El almacenamiento de imágenes en **S3** queda como **ampliación futura**.

---

## 8. Estructura prevista del proyecto

> **Nota:** esta estructura es **propuesta**. No se crean directorios de implementación en esta tarea.

```text
techstore-ai/
├── docs/
│   ├── ARCHITECTURE.md
│   └── GUIA_ESTUDIANTES.md
├── frontend/                 # Aplicación Angular 20 standalone
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/         # Servicios, modelos e interceptores
│   │   │   ├── features/
│   │   │   │   ├── chat/     # Interfaz del asistente
│   │   │   │   └── catalog/  # Catálogo y fichas de producto
│   │   │   └── shared/       # Componentes y utilidades reutilizables
│   │   ├── assets/           # Imágenes locales de producto (S3 fuera del MVP)
│   │   └── environments/     # Configuración pública del frontend (sin secretos)
│   └── ...
├── backend/                  # API REST Node.js + Express
│   ├── src/
│   │   ├── config/           # Carga y validación de variables de entorno
│   │   ├── routes/           # Definición de endpoints
│   │   ├── controllers/      # Adaptadores HTTP
│   │   ├── services/         # Lógica de negocio y orquestación
│   │   ├── ai/               # Cliente DeepSeek y definición de herramientas
│   │   ├── tools/            # Implementación de search_products, etc.
│   │   ├── repositories/     # Acceso a DynamoDB
│   │   ├── schemas/          # Esquemas Zod de solicitudes y argumentos
│   │   └── middleware/       # Errores, CORS, límites
│   └── ...
├── infra/                    # Infraestructura local (prevista)
│   ├── aws-emulator/         # Configuración/notas del emulador (a definir)
│   └── scripts/              # Semillas y utilidades de datos
└── README.md
```

> **Nota de alcance:** el historial de conversaciones no ocupa un directorio propio porque vive **en memoria del backend** durante el MVP (ver §6.7). Las imágenes de producto se resuelven con **archivos locales o URLs de prueba** (ver §7.3).

### 8.1 Descripción de directorios

| Directorio | Propósito |
|---|---|
| `docs/` | Documentación técnica y didáctica. |
| `frontend/` | Aplicación Angular: UI de chat y catálogo. |
| `frontend/src/app/core/` | Servicios HTTP, modelos e interceptores. |
| `frontend/src/app/features/chat/` | Componentes del asistente conversacional. |
| `frontend/src/app/features/catalog/` | Catálogo, búsqueda y fichas de producto. |
| `backend/src/config/` | Configuración centralizada y validación de entorno. |
| `backend/src/routes/` | Endpoints REST. |
| `backend/src/controllers/` | Traducción HTTP ↔ casos de uso. |
| `backend/src/services/` | Lógica de conversación y orquestación. |
| `backend/src/ai/` | Cliente DeepSeek y declaración de herramientas. |
| `backend/src/tools/` | Funciones invocables por el modelo. |
| `backend/src/repositories/` | Consultas a DynamoDB mediante el SDK. |
| `backend/src/schemas/` | Esquemas Zod de solicitudes y argumentos. |
| `infra/` | Configuración del entorno local AWS Emulator y utilidades de datos. La forma exacta de arranque se definirá en la fase de implementación. |

---

## 9. Flujo completo de una consulta

```text
Usuario
  │
  │ 1. Escribe: «Necesito una laptop Ryzen 7, 16 GB RAM, máx. 700 USD»
  ▼
Angular
  │ 2. POST /api/chat  { conversationId?, message }
  ▼
Express (API REST)
  │ 3. Valida message/conversationId con Zod
  ▼
Servicio de conversación
  │ 4. Obtiene o crea conversationId
  │ 5. Recupera el historial en memoria (con límite de tamaño)
  │ 6. Envía mensaje + definición de herramientas a DeepSeek
  ▼
DeepSeek API
  │ 7. Devuelve tool_call: search_products({ cpu:"Ryzen 7", ramGb:16, maxPrice:700 })
  ▼
Backend (validación Zod)
  │ 8. Valida los argumentos; si son inválidos, no ejecuta la herramienta
  ▼
Herramienta search_products
  │ 9. Consulta DynamoDB (AWS Emulator) mediante AWS SDK v3
  │    · conjunto acotado + filtros en backend + límite de resultados
  ▼
DynamoDB
  │ 10. Devuelve registros reales
  ▼
Backend (integridad)
  │ 11. Verifica los registros y construye `products` SOLO con datos de DynamoDB
  │     (si no hay coincidencias → products: [])
  ▼
DeepSeek API
  │ 12. Redacta el `message` explicativo usando los datos reales recibidos
  ▼
Backend (respuesta estructurada)
  │ 13. Ensambla { conversationId, message, products, status }
  │     · products NO se toman del texto del modelo
  ▼
Angular
  │ 14. Renderiza message y tarjetas desde `products` (datos verificados)
  ▼
Usuario recibe recomendaciones justificadas con datos reales
```

### 9.1 Puntos clave del flujo

- **Paso 7:** el modelo **elige** la herramienta; no consulta datos.
- **Paso 8:** la validación con Zod ocurre **antes** de cualquier consulta.
- **Paso 9:** el backend es el único que accede a la base de datos.
- **Paso 11:** el backend **construye** `products` desde registros reales; el modelo no interviene.
- **Paso 12:** el modelo **redacta** `message`; no fija datos comerciales.
- **Paso 13:** la respuesta es **estructurada**; Angular no interpreta el texto para obtener productos.
- **Sin coincidencias:** `products: []` y `status` lo refleja; nunca se rellena con datos inventados.

### 9.2 Contrato de respuesta del chatbot

El backend devuelve una respuesta estructurada con cuatro campos:

```json
{
  "conversationId": "conv_8f3a2c",
  "message": "Encontré 2 laptops que cumplen tus requisitos...",
  "products": [
    {
      "id": "lap-001",
      "name": "TechBook Pro 14",
      "price": 689,
      "currency": "USD",
      "specs": { "cpu": "Ryzen 7", "ramGb": 16, "storageGb": 512 },
      "inStock": true
    }
  ],
  "status": "ok"
}
```

| Campo | Origen | Regla |
|---|---|---|
| `conversationId` | Backend | Identifica la sesión en memoria. |
| `message` | Redactado por DeepSeek, ensamblado por Node.js | Texto explicativo; puede mencionar productos, pero **no** define datos comerciales. |
| `products` | **Exclusivamente DynamoDB**, verificado por Node.js | Lista vacía si no hay coincidencias. |
| `status` | Backend | Valores previstos: `ok`, `no_results`, `invalid_request`, `ai_error`, `db_error`. |

> **Aviso:** este JSON es un **contrato propuesto** para el MVP, no una implementación existente. Los identificadores y valores son ilustrativos.

**Reglas del contrato:**

1. `products` **nunca** se construye a partir de `message`.
2. DeepSeek **puede redactar** `message`, pero **no puede modificar** los datos comerciales de `products`.
3. Si `products` está vacío, `status` debe reflejar `no_results` (o el error correspondiente).
4. Angular consume `products` como fuente de datos y `message` solo como texto.

---

## 10. Alcance y exclusiones

### 10.1 Alcance del MVP

- Asistente conversacional con DeepSeek.
- Catálogo de productos en DynamoDB (AWS Emulator).
- Búsqueda por características y presupuesto.
- Consulta de detalles y disponibilidad.
- Comparación de productos.
- Recomendaciones justificadas y verificables.

### 10.2 Fuera de alcance del MVP

- Pagos.
- Pasarelas bancarias.
- Carrito de compras.
- Generación de pedidos.
- Autenticación avanzada.
- Procesamiento asíncrono con SQS.
- Funciones Lambda.
- Microservicios.
- **Almacenamiento de imágenes en S3** (las imágenes locales o URLs de prueba no bloquean el MVP).
- **Persistencia durable del historial de conversaciones** (en el MVP vive en memoria).

> **Decisión pendiente:** el proyecto global contempla carrito y pedidos como evolución futura; el MVP documentado aquí **no** los incluye para proteger la fecha límite.

---

## 11. Criterios de aceptación

El chatbot se considera aceptable cuando demuestra, en una sesión reproducible:

| # | Criterio | Cómo se verifica |
|---|---|---|
| 1 | **Comprende** la necesidad | Ante una solicitud en lenguaje natural, extrae correctamente categoría, características y presupuesto. |
| 2 | **Consulta el catálogo real** | Las recomendaciones corresponden a productos existentes en DynamoDB (IDs verificables). |
| 3 | **Respeta el presupuesto** | Ningún producto recomendado supera el máximo indicado (salvo que el usuario lo autorice explícitamente como alternativa). |
| 4 | **Identifica características** | Filtra por CPU, RAM, almacenamiento u otras según lo pedido. |
| 5 | **Compara productos** | Presenta una comparación con datos reales de al menos dos productos. |
| 6 | **Reconoce ausencia de coincidencias** | Ante criterios imposibles, informa que no hay resultados y no inventa productos. |
| 7 | **No inventa información comercial** | Precios, stock y especificaciones coinciden con la base de datos. |
| 8 | **Maneja errores** | Si DeepSeek o DynamoDB fallan, devuelve un mensaje comprensible sin exponer detalles internos. |
| 9 | **Protege secretos** | La API Key no aparece en el navegador ni en respuestas de la API. |
| 10 | **Datos comerciales verificados** | Todos los campos de `products` coinciden con DynamoDB; ninguno proviene del texto del modelo. |

### 11.1 Definición de "terminado" para el MVP

El MVP se considera terminado cuando los diez criterios anteriores son demostrables en una ejecución local documentada, con Docker Desktop y AWS Emulator operativos y el catálogo cargado.

---

## Anexo A — Decisiones arquitectónicas registradas

| ID | Decisión | Estado |
|---|---|---|
| AD-01 | El backend es el único componente que accede a DynamoDB. | Confirmada para el MVP |
| AD-02 | El backend es el único que conoce la API Key de DeepSeek. | Confirmada para el MVP |
| AD-03 | El modelo solo actúa mediante herramientas con contratos cerrados. | Confirmada para el MVP |
| AD-04 | DynamoDB se emula con **AWS Emulator** en desarrollo (sustituye a LocalStack por decisión T04-B). | Confirmada para el MVP |
| AD-05 | Carrito, pedidos, pagos, SQS y Lambda quedan fuera del MVP. | Confirmada para el MVP |
| AD-06 | Historial de conversaciones **en memoria del backend**, identificado por `conversationId`, con límite de tamaño y pérdida al reiniciar. | **Resuelta en 1.1** |
| AD-07 | Imágenes **locales o URLs de prueba**; **S3 excluido** del MVP y considerado ampliación futura. | **Resuelta en 1.1** |
| AD-08 | **Zod** como librería de validación de solicitudes y argumentos. | **Resuelta en 1.1** |
| AD-09 | Respuesta del chatbot estructurada: `conversationId`, `message`, `products`, `status`; `products` solo desde DynamoDB. | Confirmada para el MVP |
| AD-10 | Búsqueda MVP sobre conjunto acotado + filtros en backend; revisar índices/GSI o motor especializado si el catálogo crece. | Confirmada para el MVP |
| AD-11 | La integridad comercial se garantiza en el backend, no por Tool Calling. | Confirmada para el MVP |
| AD-12 | Compatibilidad T02 verificada **solo** para Node.js 24.21.0 + AWS SDK v3 + HTTPS `127.0.0.1:9297` + `ListTablesCommand` (HTTP 200, 0 tablas). No implica compatibilidad completa con AWS ni con todas las operaciones de DynamoDB ni con S3/SQS/Lambda. | Demostrada con alcance limitado |

## Anexo B — Decisiones pendientes

| ID | Tema | Estado |
|---|---|---|
| PD-01 | Claves definitivas de la tabla DynamoDB y necesidad de índices secundarios (depende de los patrones de consulta). | **Pendiente del Director** |
| PD-02 | Formato definitivo de `specs` por categoría de producto. | **Pendiente del Director** |
| PD-03 | Persistencia durable del historial más allá del MVP. | Fuera de alcance; decisión futura |
| PD-04 | Condiciones de licencia, soporte y coste de AWS Emulator, así como la forma oficial de arranque del emulador. | **Pendiente del Director** |
| PD-05 | Verificación de las operaciones de DynamoDB que el MVP realmente necesite (más allá de `ListTablesCommand`). | **Pendiente del Director** |

## Anexo C — Glosario técnico abreviado

Consulte el glosario didáctico en `docs/GUIA_ESTUDIANTES.md` §8.
