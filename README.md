# TechStore AI

Asistente vendedor de tecnología con recomendaciones fundamentadas en un catálogo real de productos.

> **Estado:** esqueleto técnico (T05-A). No hay chatbot, catálogo, tabla DynamoDB ni integración con DeepSeek implementados todavía. La documentación de referencia es `docs/ARCHITECTURE.md` v1.2.

## Estructura

```text
techstore-ai/
├── docs/          # Arquitectura y guía de estudiantes (aprobadas)
├── frontend/      # Angular 20 standalone + Tailwind CSS 4
├── backend/       # Node.js 24 + Express + TypeScript estricto + Zod
└── infra/         # Configuración local prevista (AWS Emulator)
```

## Requisitos

- Node.js 24.21.0 o compatible con `>=24`
- npm 11+
- Docker Desktop con AWS Emulator en `https://127.0.0.1:9297` (para etapas posteriores)

## Backend

```bash
cd backend
cp .env.example .env   # ajustar rutas y credenciales locales
npm install
npm run dev            # http://localhost:3000/api/health
```

Scripts: `dev`, `build`, `start`, `typecheck`.

## Frontend

```bash
cd frontend
npm install
npm start              # http://localhost:4200
```

## Alcance de compatibilidad

La única evidencia disponible sobre AWS Emulator es `ListTablesCommand` con HTTP 200 y cero tablas (Node.js 24.21.0 + AWS SDK v3). **No** se asume compatibilidad completa con AWS ni con todas las operaciones de DynamoDB. Ver `docs/ARCHITECTURE.md` §3.11.

## Pendientes

- PD-01: claves e índices de DynamoDB.
- PD-02: formato de los campos `specs`.
- PD-04: licencia, soporte, coste y arranque de AWS Emulator.
- PD-05: operaciones DynamoDB requeridas por el MVP.
