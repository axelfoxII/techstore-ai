# TechStore AI — Guía para Estudiantes

> **Bienvenido a Code Craft Zone.**
> Esta guía acompaña la serie de tutoriales en la que construiremos **TechStore AI**, una tienda tecnológica con un asistente vendedor inteligente.
> **Importante:** este documento describe lo que **vamos a construir**. No es un proyecto terminado ni un manual de instalación verificado.

---

## 1. Bienvenida

### ¿Qué construiremos?

Vamos a crear una tienda tecnológica en línea llamada **TechStore AI**. Su característica principal no es vender productos, sino **conversar** con el cliente para ayudarle a encontrar lo que necesita.

Imagina que entras a una tienda y escribes:

> «Busco una laptop para programar, con Ryzen 7, 16 GB de RAM y hasta 700 dólares».

En lugar de mostrarte cientos de productos, un **asistente con inteligencia artificial** entiende tu necesidad, consulta el catálogo real de la tienda y te recomienda solo los equipos que cumplen tus requisitos, explicándote **por qué** cada uno es una buena opción.

### ¿Qué resultado obtendrás?

Al terminar la serie habrás construido, con tus propias manos:

- Una **interfaz web** en Angular donde conversar con el asistente.
- Un **backend** en Node.js que conecta la interfaz con la inteligencia artificial y la base de datos.
- Una **base de datos** con productos reales (DynamoDB, emulado localmente).
- Un **entorno de infraestructura local** con Docker Desktop y AWS Emulator.
- Un **asistente de IA** que consulta datos reales mediante herramientas controladas.

Más importante aún: entenderás **cómo funciona por dentro** una aplicación moderna con inteligencia artificial.

---

## 2. ¿Qué vamos a aprender?

| Área | Lo que aprenderás |
|---|---|
| **Angular** | Crear una interfaz moderna con componentes standalone y servicios. |
| **Node.js** | Construir un servidor que responde solicitudes y organiza la lógica. |
| **APIs REST** | Comunicar frontend y backend mediante HTTP y JSON. |
| **Bases de datos NoSQL** | Guardar y consultar información sin tablas relacionales tradicionales. |
| **AWS DynamoDB** | Modelar y consultar un catálogo de productos en una base NoSQL emulada localmente. |
| **Docker y AWS Emulator** | Ejecutar en tu computadora un emulador local del servicio DynamoDB. |
| **Modelos de lenguaje** | Entender qué puede y qué no puede hacer un LLM. |
| **DeepSeek Tool Calling** | Hacer que la IA use funciones reales de tu sistema. |
| **Arquitectura con IA** | Diseñar aplicaciones donde la IA ayuda sin inventar datos. |

No necesitas experiencia previa en AWS ni en inteligencia artificial. Iremos paso a paso.

> **Sobre el entorno local:** usaremos **AWS Emulator** sobre Docker Desktop. La compatibilidad verificada hasta ahora se limita a Node.js 24.21.0 + AWS SDK v3 contra `https://127.0.0.1:9297` con `ListTablesCommand` (HTTP 200, cero tablas). Eso **no** significa compatibilidad completa con AWS ni con todas las operaciones de DynamoDB.

---

## 3. ¿Cómo funciona TechStore AI?

### 3.1 La idea en una frase

> **La IA piensa y conversa; el backend controla los datos; la base de datos guarda la verdad.**

### 3.2 Diagrama del ciclo completo

El siguiente diagrama muestra el recorrido real de un mensaje, incluido el ciclo de **Tool Calling** (la IA pide ejecutar una herramienta, pero **no la ejecuta**):

```mermaid
flowchart TD
    U["👤 Usuario"] -->|"1. escribe su necesidad"| F["🖥️ Angular"]
    F -->|"2. POST /api/chat"| B["⚙️ Backend<br/>(Node.js + Express)"]
    B -->|"3. mensaje + herramientas disponibles"| IA["🧠 DeepSeek"]
    IA -->|"4. solicita ejecutar una herramienta<br/>(nombre + argumentos)"| B
    B -->|"5. valida argumentos con Zod"| V{"¿Argumentos<br/>válidos?"}
    V -->|"No"| ERR["↩️ Error controlado<br/>no se consulta la base"]
    V -->|"Sí"| T["🔧 Backend ejecuta<br/>la herramienta"]
    T -->|"6. consulta"| DB[("🗄️ DynamoDB<br/>(AWS Emulator local)")]
    DB -->|"7. registros reales"| T
    T -->|"8. resultados verificados"| B
    B -->|"9. resultados reales<br/>al modelo"| IA
    IA -->|"10. solo texto explicativo"| B
    B -->|"11. construye la respuesta estructurada<br/>(message + products verificados)"| F
    F -->|"12. muestra mensaje y tarjetas"| U
```

**Lo más importante del diagrama:**

- 🧠 **DeepSeek no accede a DynamoDB.** Solo recibe el mensaje y la lista de herramientas disponibles.
- 🧠 **DeepSeek no ejecuta herramientas por su cuenta.** Únicamente *solicita* que se ejecute una, indicando nombre y argumentos.
- ⚙️ **El backend es quien valida** (con Zod), **ejecuta** la herramienta y **consulta** la base de datos.
- 🗄️ **DynamoDB es la fuente de verdad** de los datos comerciales.
- 🧱 **El backend construye** la respuesta final con los productos verificados; la IA solo aporta el texto explicativo.

### 3.3 Los cinco conceptos clave

#### 🧠 Modelo de inteligencia artificial (LLM)

Es un programa entrenado con enormes cantidades de texto que puede **entender y generar lenguaje**. Piensa en él como un asistente muy leído… pero que **no conoce tu tienda**.

- ✅ Sabe interpretar «quiero una laptop para programar».
- ✅ Sabe redactar una explicación clara.
- ❌ **No sabe** qué productos tienes, cuánto cuestan ni cuántos hay en stock.

Por eso necesita ayuda del backend.

#### ⚙️ Backend

Es el **cerebro administrativo** de la aplicación. Recibe las peticiones del frontend, decide qué hacer, consulta la base de datos, habla con la IA y devuelve la respuesta.

- Guarda los secretos (como la clave de la IA).
- Valida que todo esté bien formado.
- Es el único que puede tocar la base de datos.

#### 🔧 Herramienta (o función)

Es una **acción concreta** que el backend sabe ejecutar, por ejemplo: «buscar productos». La IA **no ejecuta** la herramienta: solo **pide** que se ejecute, indicando qué parámetros usar. El backend decide si la ejecución es válida.

Piensa en la IA como un cliente en un restaurante: no entra a la cocina, pero pide un plato del menú. La cocina (backend) decide si puede prepararlo.

#### 🗄️ Base de datos

Es donde vive la **verdad** de la tienda: productos, precios, características y stock. Si un dato no está aquí, **no existe**.

#### 🔌 API REST

Es el **idioma** con el que el frontend y el backend se comunican. Usa HTTP (como las páginas web) e intercambia datos en formato **JSON** (texto estructurado).

Ejemplo de petición:

```json
POST /api/chat
{
  "message": "Busco una laptop Ryzen 7 con 16 GB de RAM"
}
```

Ejemplo de respuesta (contrato propuesto):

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

> Estos ejemplos son **ilustrativos** del contrato previsto; no son datos reales del catálogo ni representan una implementación terminada.

#### 🧩 ¿Quién construye las tarjetas de producto?

Cuando el asistente recomienda algo, la respuesta combina **dos cosas distintas**:

1. **El mensaje explicativo (`message`)** → lo redacta la IA.
2. **Los datos de los productos (`products`)** → los construye el **backend** a partir de resultados verificados de DynamoDB.

Esto significa que:

- ⚙️ El backend arma los objetos estructurados de productos usando **resultados reales de DynamoDB**.
- 🧠 La IA redacta el texto que explica la recomendación.
- 🚫 DeepSeek **no establece** precios, stock, identificadores ni características comerciales.
- 🖥️ Angular recibe los datos ya estructurados y muestra las tarjetas **sin extraer información comercial del texto generado por la IA**.

En palabras simples: **la IA escribe la explicación; el backend arma la ficha del producto; la base de datos confirma los datos.**

---

## 4. ¿Por qué no dejamos que la IA consulte directamente la base de datos?

Esta es una de las ideas más importantes de todo el proyecto.

### 4.1 El problema de darle "las llaves" a la IA

Si la IA pudiera conectarse directamente a la base de datos, ocurrirían varios riesgos:

1. **Podría inventar datos.** Los modelos de lenguaje tienden a "rellenar" información que no tienen. Un precio inventado puede costarte un cliente.
2. **Podría ejecutar operaciones peligrosas.** Sin control, una instrucción maliciosa podría intentar borrar o modificar datos.
3. **Expondríamos credenciales.** La IA vive fuera de tu servidor; darle acceso significa enviar secretos a un tercero.
4. **Perderíamos trazabilidad.** No sabríamos qué consultó, cuándo ni por qué.

### 4.2 La solución: separación de responsabilidades

| Responsable | Qué hace | Qué NO hace |
|---|---|---|
| **IA** | Entiende, decide qué herramienta usar y redacta. | No accede a datos ni ejecuta consultas. |
| **Backend** | Valida, ejecuta herramientas y controla el acceso. | No "inventa" la conversación. |
| **Base de datos** | Guarda y entrega datos reales. | No interpreta lenguaje natural. |

### 4.3 La regla de oro

> **La IA propone; el backend dispone; la base de datos confirma.**

Así establecemos una **garantía estructural**: los datos comerciales que presenta la aplicación proceden del **backend** y de **DynamoDB**, no de información inventada por el modelo. La explicación de la IA sigue necesitando **controles y validación**, porque ningún modelo de lenguaje es infalible.

Dicho de otra forma: podemos garantizar **de dónde salen los datos comerciales**; no prometemos que el texto del modelo sea perfecto.

---

## 5. Recorrido de aprendizaje

La serie está organizada en **10 episodios**. Cada uno construye sobre el anterior.

> **Nota sobre la fecha límite:** la planificación es didáctica. El objetivo prioritario es tener un **MVP funcional** para el **martes 8 de diciembre de 2026**. Si el tiempo aprieta, se prioriza el MVP y se posponen los episodios adicionales; nunca se retrasa la entrega por completar el recorrido completo.

| Episodio | Título | Resultado principal |
|---|---|---|
| **1** | Presentación del proyecto y arquitectura | Entender qué construimos y cómo encajan las piezas. |
| **2** | Preparación de Docker Desktop y AWS Emulator | Entorno local listo para emular DynamoDB. |
| **3** | Creación del catálogo en DynamoDB | Tabla de productos con datos de ejemplo. |
| **4** | Construcción del backend con Node.js y Express | API REST que devuelve productos. |
| **5** | Desarrollo de la interfaz con Angular 20 y Tailwind CSS 4 | Pantalla de catálogo y chat. |
| **6** | Conexión de Angular con el backend | El frontend consume datos reales. |
| **7** | Integración de DeepSeek API | El backend conversa con el modelo. |
| **8** | Desarrollo del chatbot vendedor mediante Tool Calling | El backend consulta el catálogo con herramientas y la IA explica los resultados. |
| **9** | Pruebas de conversaciones, recomendaciones y comparación | Validar los criterios de aceptación. |
| **10** | Demostración final del proyecto | Presentar el MVP funcionando. |

---

## 6. Metodología de cada episodio

Cada episodio sigue la misma estructura, para que siempre sepas dónde estás.

### 6.1 Plantilla de episodio

#### 🎯 Objetivo
Qué queremos lograr al final del episodio, en una frase.

#### 📚 Qué aprenderemos
Los conceptos y habilidades que se practican.

#### 🧠 Conceptos explicados
Las ideas teóricas necesarias, con ejemplos sencillos.

#### ✅ Requisitos previos
Qué debe estar funcionando antes de empezar (por ejemplo, "el backend responde en `/api/products`").

#### 🛠️ Actividades
Los pasos concretos que realizaremos juntos.

#### 🏁 Resultado esperado
Cómo debe verse o comportarse el sistema al terminar.

#### 🔍 Prueba de verificación
Una comprobación objetiva de que el episodio funcionó (una petición, una pantalla, un mensaje esperado).

#### ⚠️ Errores comunes y soluciones
Los tropiezos habituales y cómo resolverlos.

> **Aviso importante:** esta guía **no incluye comandos de instalación definitivos**. Los comandos concretos se publicarán y verificarán en cada episodio del tutorial, sobre el entorno real del proyecto. No copies instrucciones de fuentes no verificadas.

### 6.2 Ejemplo aplicado (Episodio 4 — Backend)

- **Objetivo:** exponer un endpoint que devuelva productos desde DynamoDB.
- **Qué aprenderemos:** estructura de un proyecto Express, rutas, controladores y variables de entorno.
- **Conceptos:** petición HTTP, JSON, separación de responsabilidades.
- **Requisitos previos:** AWS Emulator operativo y tabla de productos creada (Episodios 2 y 3).
- **Actividades:** definir la ruta, implementar el controlador, conectar el repositorio de DynamoDB.
- **Resultado esperado:** `GET /api/products` devuelve una lista JSON de productos.
- **Prueba de verificación:** la respuesta contiene al menos un producto con `id`, `name` y `price`.
- **Errores comunes:** endpoint que responde vacío (tabla sin datos), error de conexión (endpoint de AWS Emulator mal configurado), CORS bloqueado (falta configuración en el backend).

---

## 7. Proyecto final

Al terminar la serie, deberás ser capaz de demostrar la siguiente experiencia **de principio a fin**:

### 7.1 La demostración

1. Abres la aplicación en el navegador.
2. Escribes una solicitud como:
   > «Necesito una laptop para programación, con Ryzen 7, 16 GB de RAM y un presupuesto máximo de 700 dólares».
3. El asistente **comprende** la solicitud.
4. El backend **consulta DynamoDB** mediante herramientas controladas.
5. El asistente **recomienda productos existentes**, explicando por qué son adecuados.
6. Si no hay coincidencias, **lo dice con claridad** y no inventa resultados.
7. Puedes pedir **detalles** de un producto o **comparar** dos modelos.

### 7.2 Qué demuestra esto

- Que sabes conectar un frontend con un backend.
- Que sabes modelar y consultar una base de datos NoSQL.
- Que sabes integrar un modelo de lenguaje de forma **segura y controlada**.
- Que entiendes la diferencia entre **"la IA responde"** y **"la IA responde con datos reales"**.

---

## 8. Glosario

| Término | Definición sencilla |
|---|---|
| **LLM** | *Large Language Model* (modelo de lenguaje grande). Programa entrenado con mucho texto que entiende y genera lenguaje natural. Ejemplo: DeepSeek. |
| **Prompt** | El texto o instrucción que le damos al modelo para que responda. |
| **Tool Calling** | Mecanismo por el que el modelo **pide al backend** ejecutar una función; el backend la ejecuta y luego el modelo explica los resultados reales. |
| **API REST** | Forma estándar de comunicar aplicaciones mediante HTTP e intercambio de datos (normalmente JSON). |
| **Backend** | Parte del sistema que vive en el servidor: lógica, validación, acceso a datos y secretos. |
| **Frontend** | Parte visible en el navegador: pantallas, botones, formularios y conversación. |
| **DynamoDB** | Base de datos NoSQL de Amazon, rápida y escalable, organizada por claves. |
| **AWS Emulator** | Herramienta que emula localmente el servicio DynamoDB para desarrollo. Su alcance verificado es limitado (ver la nota de la sección 2). |
| **Docker** | Plataforma que empaqueta y ejecuta aplicaciones en contenedores aislados. |
| **JSON** | Formato de texto para representar datos estructurados, con llaves y valores. |
| **TypeScript** | Lenguaje que añade tipos a JavaScript y ayuda a detectar errores antes de ejecutar. |
| **NoSQL** | Familia de bases de datos que no usan tablas relacionales tradicionales; suelen ser flexibles y escalables. |

---

## 9. Recomendaciones para los estudiantes

1. **Avanza por etapas.** No saltes episodios: cada uno prepara el siguiente.
2. **Prueba cada componente antes de continuar.** Si el backend no responde, no tiene sentido construir el chat.
3. **Comprende la arquitectura antes de escribir código.** Saber *por qué* separamos frontend, backend, IA y base de datos te ahorrará horas de depuración.
4. **No copies secretos en el frontend.** Las claves API viven solo en el backend.
5. **Desconfía de los datos que no puedas verificar.** Si la IA recomienda un producto, debe existir en la base de datos.
6. **Documenta lo que haces.** Un buen proyecto se explica solo.
7. **Pregunta y experimenta.** Romper cosas en local es parte del aprendizaje.
8. **Respeta la fecha límite del MVP.** Es mejor una demo funcional y honesta que una promesa incompleta.

---

## 10. Preguntas frecuentes

**¿Necesito una cuenta de AWS?**
Para el MVP, la aplicación se conectará a **AWS Emulator**, un emulador local del servicio DynamoDB, sobre Docker Desktop. La compatibilidad verificada hasta ahora es limitada (Node.js 24 + AWS SDK v3 + `ListTablesCommand`); no se asume que cubra todas las operaciones de DynamoDB ni otros servicios de AWS.

Las condiciones de licencia, soporte y coste del emulador deben consultarse en su documentación oficial.

**¿Necesito pagar la API de DeepSeek?**
La API es un servicio externo. La clave y su uso se gestionan **exclusivamente en el backend**. Este documento no solicita ni contiene claves.

**¿La IA puede equivocarse?**
Sí. Los modelos de lenguaje pueden alucinar. Por eso el backend controla los datos y valida las herramientas. Si la IA no tiene datos, debe decirlo.

**¿Vamos a implementar carrito y pedidos?**
No en el MVP. El alcance inicial incluye catálogo, búsqueda, comparación y recomendaciones. Carrito, pedidos y pagos son evolución futura.

**¿Qué pasa si no termino todos los episodios?**
El objetivo prioritario es el MVP funcional para el 8 de diciembre de 2026. Los episodios son una guía; lo esencial es demostrar el flujo completo de recomendación con datos reales.

---

> **Recuerda:** este documento describe una arquitectura **prevista**. No representa una implementación terminada ni sustituye la verificación práctica de cada episodio.
