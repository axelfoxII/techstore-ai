import type { Category, SpecValue } from './product.model';

/**
 * Definición declarativa de los campos de especificaciones por categoría.
 *
 * La lista replica los esquemas Zod del backend (`backend/src/schemas/product.ts`)
 * para que el formulario administrativo no obligue a escribir JSON manualmente y
 * valide cada campo en el cliente con los mismos límites.
 */
export type SpecFieldType =
  | 'text'
  | 'number'
  | 'integer'
  | 'select'
  | 'multiselect'
  | 'boolean';

export type SpecControlValue = string | number | boolean | string[] | null;

export interface SpecField {
  key: string;
  label: string;
  type: SpecFieldType;
  required: boolean;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  patternMessage?: string;
  options?: readonly string[];
  step?: number;
  placeholder?: string;
  hint?: string;
  defaultValue?: string | number | boolean | string[];
}

/** Valores admitidos por el enum `os` del backend. */
export const LAPTOP_OS_OPTIONS = [
  'Windows 11',
  'Windows 11 Home',
  'Windows 10',
  'macOS',
  'Linux',
  'Sin sistema'
] as const;

const LAPTOP_FIELDS: readonly SpecField[] = [
  {
    key: 'cpu',
    label: 'Procesador (CPU)',
    type: 'text',
    required: true,
    minLength: 3,
    maxLength: 40,
    placeholder: 'Ryzen 5 7530U'
  },
  {
    key: 'ramGb',
    label: 'Memoria RAM (GB)',
    type: 'integer',
    required: true,
    min: 1,
    defaultValue: 8
  },
  {
    key: 'storageGb',
    label: 'Almacenamiento (GB)',
    type: 'integer',
    required: true,
    min: 1,
    defaultValue: 256
  },
  {
    key: 'storageType',
    label: 'Tipo de almacenamiento',
    type: 'select',
    required: true,
    options: ['SSD', 'HDD', 'eMMC']
  },
  {
    key: 'screenInches',
    label: 'Pantalla (pulgadas)',
    type: 'number',
    required: true,
    min: 11,
    max: 18,
    step: 0.1,
    defaultValue: 14
  },
  {
    key: 'resolution',
    label: 'Resolución',
    type: 'text',
    required: true,
    pattern: /^\d+x\d+$/,
    patternMessage: 'Formato ANCHOxALTO, por ejemplo 1920x1080.',
    placeholder: '1920x1080'
  },
  {
    key: 'gpu',
    label: 'Gráfica (GPU)',
    type: 'text',
    required: true,
    minLength: 3,
    maxLength: 40,
    placeholder: 'Radeon Graphics'
  },
  {
    key: 'os',
    label: 'Sistema operativo',
    type: 'select',
    required: true,
    options: LAPTOP_OS_OPTIONS
  },
  {
    key: 'weightKg',
    label: 'Peso (kg)',
    type: 'number',
    required: true,
    min: 0.5,
    max: 4,
    step: 0.01,
    defaultValue: 1.35
  }
];

const MONITOR_FIELDS: readonly SpecField[] = [
  {
    key: 'screenInches',
    label: 'Pantalla (pulgadas)',
    type: 'number',
    required: true,
    min: 19,
    max: 49,
    step: 0.1,
    defaultValue: 27
  },
  {
    key: 'resolution',
    label: 'Resolución',
    type: 'text',
    required: true,
    pattern: /^\d+x\d+$/,
    patternMessage: 'Formato ANCHOxALTO, por ejemplo 2560x1440.',
    placeholder: '2560x1440'
  },
  {
    key: 'panel',
    label: 'Panel',
    type: 'select',
    required: true,
    options: ['IPS', 'VA', 'OLED', 'TN']
  },
  {
    key: 'refreshHz',
    label: 'Frecuencia (Hz)',
    type: 'integer',
    required: true,
    min: 60,
    max: 360,
    defaultValue: 60
  },
  {
    key: 'responseMs',
    label: 'Respuesta (ms)',
    type: 'number',
    required: true,
    min: 0.5,
    max: 20,
    step: 0.1,
    defaultValue: 1
  },
  {
    key: 'aspectRatio',
    label: 'Relación de aspecto',
    type: 'select',
    required: true,
    options: ['16:9', '21:9', '16:10']
  },
  {
    key: 'ports',
    label: 'Puertos',
    type: 'multiselect',
    required: true,
    options: ['HDMI', 'DisplayPort', 'USB-C', 'USB-A', 'VGA'],
    hint: 'Mantén Ctrl/Cmd para seleccionar varios puertos.'
  },
  {
    key: 'curved',
    label: 'Pantalla curva',
    type: 'boolean',
    required: true
  },
  {
    key: 'speakers',
    label: 'Altavoces integrados',
    type: 'boolean',
    required: true
  }
];

const PERIPHERAL_FIELDS: readonly SpecField[] = [
  {
    key: 'kind',
    label: 'Tipo de periférico',
    type: 'select',
    required: true,
    options: ['keyboard', 'mouse', 'headset']
  },
  {
    key: 'connectivity',
    label: 'Conectividad',
    type: 'select',
    required: true,
    options: ['USB', 'USB-C', 'Bluetooth', 'Wireless 2.4GHz', '3.5mm']
  },
  {
    key: 'rgb',
    label: 'Iluminación RGB',
    type: 'boolean',
    required: true
  },
  {
    key: 'batteryHours',
    label: 'Batería (horas)',
    type: 'integer',
    required: false,
    min: 1,
    max: 300
  },
  {
    key: 'layout',
    label: 'Distribución',
    type: 'select',
    required: false,
    options: ['60%', '75%', 'TKL', 'Full']
  },
  {
    key: 'dpi',
    label: 'DPI',
    type: 'integer',
    required: false,
    min: 800,
    max: 32000
  },
  {
    key: 'microphone',
    label: 'Micrófono integrado',
    type: 'boolean',
    required: false
  }
];

const COMPONENT_FIELDS: readonly SpecField[] = [
  {
    key: 'kind',
    label: 'Tipo de componente',
    type: 'select',
    required: true,
    options: ['ssd', 'ram']
  },
  {
    key: 'capacityGb',
    label: 'Capacidad (GB)',
    type: 'integer',
    required: true,
    min: 1,
    defaultValue: 512
  },
  {
    key: 'interface',
    label: 'Interfaz',
    type: 'select',
    required: true,
    options: ['NVMe PCIe 3.0', 'NVMe PCIe 4.0', 'SATA', 'DDR4', 'DDR5']
  },
  {
    key: 'formFactor',
    label: 'Formato',
    type: 'select',
    required: true,
    options: ['M.2 2280', '2.5"', 'DIMM', 'SO-DIMM']
  },
  {
    key: 'readMbps',
    label: 'Lectura (MB/s)',
    type: 'integer',
    required: false,
    min: 1
  },
  {
    key: 'writeMbps',
    label: 'Escritura (MB/s)',
    type: 'integer',
    required: false,
    min: 1
  },
  {
    key: 'speedMhz',
    label: 'Velocidad (MHz)',
    type: 'integer',
    required: false,
    min: 1
  }
];

export const PRODUCT_SPEC_FIELDS: Record<Category, readonly SpecField[]> = {
  laptop: LAPTOP_FIELDS,
  monitor: MONITOR_FIELDS,
  peripheral: PERIPHERAL_FIELDS,
  component: COMPONENT_FIELDS
};

export function specFieldsFor(category: Category): readonly SpecField[] {
  return PRODUCT_SPEC_FIELDS[category];
}

export function categoryLabel(category: Category): string {
  switch (category) {
    case 'laptop':
      return 'Laptop';
    case 'monitor':
      return 'Monitor';
    case 'peripheral':
      return 'Periférico';
    case 'component':
      return 'Componente';
    default:
      return category;
  }
}

export function defaultSpecValue(field: SpecField): SpecControlValue {
  if (field.defaultValue !== undefined) {
    return field.defaultValue;
  }

  switch (field.type) {
    case 'boolean':
      return false;
    case 'multiselect':
      return [];
    case 'number':
    case 'integer':
      return null;
    case 'select':
      return field.required ? (field.options?.[0] ?? '') : '';
    default:
      return '';
  }
}

/** Convierte un valor almacenado en el valor inicial de un control del formulario. */
export function specValueForControl(
  field: SpecField,
  value: unknown
): SpecControlValue {
  if (value === undefined || value === null) {
    return defaultSpecValue(field);
  }

  switch (field.type) {
    case 'boolean':
      return value === true;
    case 'multiselect':
      return Array.isArray(value)
        ? value.filter((item): item is string => typeof item === 'string')
        : [];
    case 'number':
    case 'integer': {
      if (typeof value === 'string' && value.trim() === '') {
        return null;
      }

      const numeric = typeof value === 'number' ? value : Number(value);
      return Number.isFinite(numeric) ? numeric : null;
    }
    default:
      return typeof value === 'string' ? value : String(value);
  }
}

/**
 * Construye el objeto `specs` que se envía al backend. Los campos opcionales
 * vacíos se omiten para no inventar valores; los booleanos se envían siempre.
 */
export function assembleSpecsFromForm(
  category: Category,
  raw: Record<string, unknown>
): Record<string, SpecValue> {
  const specs: Record<string, SpecValue> = {};

  for (const field of specFieldsFor(category)) {
    const value = raw[field.key];

    if (field.type === 'boolean') {
      specs[field.key] = value === true;
      continue;
    }

    if (field.type === 'multiselect') {
      const list = Array.isArray(value)
        ? value.filter(
            (item): item is string =>
              typeof item === 'string' && item.length > 0
          )
        : [];

      if (list.length > 0) {
        specs[field.key] = list;
      }

      continue;
    }

    if (field.type === 'number' || field.type === 'integer') {
      if (value === null || value === undefined || value === '') {
        continue;
      }

      const numeric = typeof value === 'number' ? value : Number(value);

      if (Number.isFinite(numeric)) {
        specs[field.key] = numeric;
      }

      continue;
    }

    if (typeof value === 'string') {
      const text = value.trim();

      if (text.length > 0) {
        specs[field.key] = text;
      }
    }
  }

  return specs;
}

/** Interpreta el JSON de un borrador antiguo sin romper el formulario. */
export function parseDraftSpecs(value: string): Record<string, SpecValue> {
  try {
    const parsed: unknown = JSON.parse(value);

    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, SpecValue>)
      : {};
  } catch {
    return {};
  }
}
