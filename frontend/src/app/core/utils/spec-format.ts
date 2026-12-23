import type {
  ProductWarranty,
  SpecValue
} from '../models/product.model';

export const SPEC_LABELS: Record<string, string> = {
  cpu: 'CPU',
  ramGb: 'RAM',
  storageGb: 'Almacenamiento',
  storageType: 'Tipo de disco',
  screenInches: 'Pantalla',
  resolution: 'Resolución',
  gpu: 'Gráfica',
  os: 'Sistema',
  weightKg: 'Peso',
  panel: 'Panel',
  refreshHz: 'Refresco',
  responseMs: 'Respuesta',
  aspectRatio: 'Formato',
  ports: 'Puertos',
  curved: 'Curvo',
  speakers: 'Altavoces',
  kind: 'Tipo',
  connectivity: 'Conexión',
  rgb: 'RGB',
  batteryHours: 'Batería',
  layout: 'Distribución',
  dpi: 'Sensor',
  microphone: 'Micrófono',
  capacityGb: 'Capacidad',
  interface: 'Interfaz',
  formFactor: 'Formato',
  readMbps: 'Lectura',
  writeMbps: 'Escritura',
  speedMhz: 'Velocidad'
};

export const CATEGORY_LABELS: Record<string, string> = {
  laptop: 'Laptop',
  monitor: 'Monitor',
  peripheral: 'Periférico',
  component: 'Componente'
};

export interface SpecEntry {
  key: string;
  label: string;
  value: string;
}

export function formatSpecValue(key: string, value: SpecValue): string {
  if (Array.isArray(value)) {
    return value.join(', ');
  }

  if (typeof value === 'boolean') {
    return value ? 'Sí' : 'No';
  }

  if (typeof value === 'string') {
    return value;
  }

  switch (key) {
    case 'ramGb':
    case 'capacityGb':
      return `${value} GB`;
    case 'storageGb':
      return value >= 1000 ? `${value / 1000} TB` : `${value} GB`;
    case 'screenInches':
      return `${value}"`;
    case 'weightKg':
      return `${value} kg`;
    case 'refreshHz':
      return `${value} Hz`;
    case 'responseMs':
      return `${value} ms`;
    case 'batteryHours':
      return `${value} h`;
    case 'dpi':
      return `${value} dpi`;
    case 'readMbps':
    case 'writeMbps':
      return `${value} MB/s`;
    case 'speedMhz':
      return `${value} MHz`;
    default:
      return String(value);
  }
}

export function formatWarranty(warranty: ProductWarranty): string {
  const label =
    warranty.unit === 'years'
      ? warranty.duration === 1
        ? 'año'
        : 'años'
      : warranty.duration === 1
        ? 'mes'
        : 'meses';

  return `${warranty.duration} ${label}`;
}

export function specEntries(
  specs: Record<string, SpecValue>,
  limit?: number
): SpecEntry[] {
  const entries = Object.entries(specs)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => ({
      key,
      label: SPEC_LABELS[key] ?? key,
      value: formatSpecValue(key, value)
    }));

  return limit === undefined ? entries : entries.slice(0, limit);
}
