import type { Product } from '../schemas/product.js';

/**
 * Catálogo de demostración de TechStore AI.
 * Precios ficticios en USD, solo para la demo del MVP.
 */
export const demoProducts: Product[] = [
  {
    id: 'lap-001',
    name: 'TechBook Air 14',
    brand: 'NovaTech',
    category: 'laptop',
    price: 649,
    currency: 'USD',
    stock: 12,
    description:
      'Portátil ligero de 14 pulgadas para estudio, oficina y programación básica.',
    keywords: ['laptop', 'portatil', 'estudio', 'oficina'],
    specs: {
      cpu: 'Ryzen 5 7530U',
      ramGb: 8,
      storageGb: 256,
      storageType: 'SSD',
      screenInches: 14,
      resolution: '1920x1200',
      gpu: 'Radeon Graphics',
      os: 'Windows 11',
      weightKg: 1.35
    }
  },
  {
    id: 'lap-002',
    name: 'TechBook Pro 14',
    brand: 'NovaTech',
    category: 'laptop',
    price: 899,
    currency: 'USD',
    stock: 8,
    description:
      'Portátil de 14 pulgadas con Ryzen 7 y 16 GB de RAM para desarrollo y multitarea.',
    keywords: ['laptop', 'programacion', 'ryzen', 'desarrollo'],
    specs: {
      cpu: 'Ryzen 7 7735U',
      ramGb: 16,
      storageGb: 512,
      storageType: 'SSD',
      screenInches: 14,
      resolution: '2240x1400',
      gpu: 'Radeon 680M',
      os: 'Windows 11',
      weightKg: 1.4
    }
  },
  {
    id: 'lap-003',
    name: 'TechBook Studio 16',
    brand: 'NovaTech',
    category: 'laptop',
    price: 1299,
    currency: 'USD',
    stock: 4,
    description:
      'Equipo de alto rendimiento para creación de contenido, edición y cargas exigentes.',
    keywords: ['laptop', 'creador', 'video', 'rtx', 'alto rendimiento'],
    specs: {
      cpu: 'Ryzen 9 7940HS',
      ramGb: 32,
      storageGb: 1024,
      storageType: 'SSD',
      screenInches: 16,
      resolution: '2560x1600',
      gpu: 'RTX 4060',
      os: 'Windows 11',
      weightKg: 2
    }
  },
  {
    id: 'lap-004',
    name: 'Vertex 14 Intel',
    brand: 'Lumina',
    category: 'laptop',
    price: 749,
    currency: 'USD',
    stock: 10,
    description:
      'Portátil equilibrado de 14 pulgadas para productividad y programación ligera.',
    keywords: ['laptop', 'intel', 'productividad', 'oficina'],
    specs: {
      cpu: 'Core i5-13420H',
      ramGb: 16,
      storageGb: 512,
      storageType: 'SSD',
      screenInches: 14,
      resolution: '1920x1080',
      gpu: 'Iris Xe',
      os: 'Windows 11',
      weightKg: 1.5
    }
  },
  {
    id: 'lap-005',
    name: 'Vertex 15 Pro',
    brand: 'Lumina',
    category: 'laptop',
    price: 999,
    currency: 'USD',
    stock: 6,
    description:
      'Portátil de 15 pulgadas con gráfica dedicada para diseño, datos y juegos moderados.',
    keywords: ['laptop', 'diseno', 'datos', 'rtx', '15 pulgadas'],
    specs: {
      cpu: 'Core i7-13620H',
      ramGb: 16,
      storageGb: 1024,
      storageType: 'SSD',
      screenInches: 15.6,
      resolution: '2560x1440',
      gpu: 'RTX 4050',
      os: 'Windows 11',
      weightKg: 1.8
    }
  },
  {
    id: 'lap-006',
    name: 'EcoBook 13',
    brand: 'GreenByte',
    category: 'laptop',
    price: 549,
    currency: 'USD',
    stock: 15,
    description:
      'Portátil compacto y eficiente de 13 pulgadas para tareas cotidianas y estudio.',
    keywords: ['laptop', 'economico', 'estudio', 'compacto'],
    specs: {
      cpu: 'Core i3-1215U',
      ramGb: 8,
      storageGb: 256,
      storageType: 'SSD',
      screenInches: 13.3,
      resolution: '1920x1080',
      gpu: 'UHD Graphics',
      os: 'Windows 11',
      weightKg: 1.2
    }
  },
  {
    id: 'lap-007',
    name: 'Creator 16 OLED',
    brand: 'Lumina',
    category: 'laptop',
    price: 1199,
    currency: 'USD',
    stock: 3,
    description:
      'Portátil de 16 pulgadas con pantalla OLED 4K y hardware para edición profesional.',
    keywords: ['laptop', 'oled', 'creador', '4k', 'edicion'],
    specs: {
      cpu: 'Core i7-13700H',
      ramGb: 32,
      storageGb: 1024,
      storageType: 'SSD',
      screenInches: 16,
      resolution: '3840x2400',
      gpu: 'RTX 4060',
      os: 'Windows 11',
      weightKg: 2.1
    }
  },
  {
    id: 'lap-008',
    name: 'TechBook Go 12',
    brand: 'NovaTech',
    category: 'laptop',
    price: 399,
    currency: 'USD',
    stock: 0,
    description:
      'Portátil ultracompacto de 12.5 pulgadas para navegación y documentos ligeros.',
    keywords: ['laptop', 'basico', 'compacto', 'economico'],
    specs: {
      cpu: 'Ryzen 3 7320U',
      ramGb: 8,
      storageGb: 128,
      storageType: 'SSD',
      screenInches: 12.5,
      resolution: '1920x1080',
      gpu: 'Radeon 610M',
      os: 'Windows 11',
      weightKg: 1.1
    }
  },
  {
    id: 'mon-001',
    name: 'VisionView 24 FHD',
    brand: 'Lumina',
    category: 'monitor',
    price: 129,
    currency: 'USD',
    stock: 20,
    description:
      'Monitor de 23.8 pulgadas Full HD con panel IPS para oficina y estudio.',
    keywords: ['monitor', '24 pulgadas', 'full hd', 'oficina'],
    specs: {
      screenInches: 23.8,
      resolution: '1920x1080',
      panel: 'IPS',
      refreshHz: 75,
      responseMs: 5,
      aspectRatio: '16:9',
      ports: ['HDMI', 'DisplayPort'],
      curved: false,
      speakers: false
    }
  },
  {
    id: 'mon-002',
    name: 'VisionView 27 QHD',
    brand: 'Lumina',
    category: 'monitor',
    price: 249,
    currency: 'USD',
    stock: 14,
    description:
      'Monitor de 27 pulgadas QHD con panel IPS y USB-C para productividad.',
    keywords: ['monitor', '27 pulgadas', 'qhd', 'usb-c'],
    specs: {
      screenInches: 27,
      resolution: '2560x1440',
      panel: 'IPS',
      refreshHz: 100,
      responseMs: 4,
      aspectRatio: '16:9',
      ports: ['HDMI', 'DisplayPort', 'USB-C'],
      curved: false,
      speakers: true
    }
  },
  {
    id: 'mon-003',
    name: 'VisionView 27 4K',
    brand: 'Lumina',
    category: 'monitor',
    price: 399,
    currency: 'USD',
    stock: 7,
    description:
      'Monitor de 27 pulgadas 4K con panel IPS para diseño y edición de detalle.',
    keywords: ['monitor', '27 pulgadas', '4k', 'diseno'],
    specs: {
      screenInches: 27,
      resolution: '3840x2160',
      panel: 'IPS',
      refreshHz: 60,
      responseMs: 4,
      aspectRatio: '16:9',
      ports: ['HDMI', 'DisplayPort', 'USB-C'],
      curved: false,
      speakers: true
    }
  },
  {
    id: 'mon-004',
    name: 'UltraWide 34',
    brand: 'NovaTech',
    category: 'monitor',
    price: 499,
    currency: 'USD',
    stock: 5,
    description:
      'Monitor curvo ultrapanorámico de 34 pulgadas para multitarea y edición.',
    keywords: ['monitor', 'ultrawide', '34 pulgadas', 'curvo'],
    specs: {
      screenInches: 34,
      resolution: '3440x1440',
      panel: 'VA',
      refreshHz: 144,
      responseMs: 1,
      aspectRatio: '21:9',
      ports: ['HDMI', 'DisplayPort', 'USB-C'],
      curved: true,
      speakers: true
    }
  },
  {
    id: 'mon-005',
    name: 'Gaming 27 165Hz',
    brand: 'AeroDrive',
    category: 'monitor',
    price: 299,
    currency: 'USD',
    stock: 11,
    description:
      'Monitor gamer de 27 pulgadas QHD con 165 Hz y 1 ms de respuesta.',
    keywords: ['monitor', 'gaming', '165hz', 'qhd'],
    specs: {
      screenInches: 27,
      resolution: '2560x1440',
      panel: 'VA',
      refreshHz: 165,
      responseMs: 1,
      aspectRatio: '16:9',
      ports: ['HDMI', 'DisplayPort'],
      curved: false,
      speakers: false
    }
  },
  {
    id: 'mon-006',
    name: 'Office 22',
    brand: 'GreenByte',
    category: 'monitor',
    price: 99,
    currency: 'USD',
    stock: 25,
    description:
      'Monitor económico de 21.5 pulgadas Full HD para tareas administrativas.',
    keywords: ['monitor', '22 pulgadas', 'economico', 'oficina'],
    specs: {
      screenInches: 21.5,
      resolution: '1920x1080',
      panel: 'VA',
      refreshHz: 75,
      responseMs: 5,
      aspectRatio: '16:9',
      ports: ['HDMI', 'VGA'],
      curved: false,
      speakers: false
    }
  },
  {
    id: 'per-001',
    name: 'KeyForge K87 Mechanical',
    brand: 'KeyForge',
    category: 'peripheral',
    price: 79,
    currency: 'USD',
    stock: 18,
    description:
      'Teclado mecánico TKL con cable USB-C y retroiluminación RGB.',
    keywords: ['teclado', 'mecanico', 'tkl', 'gaming'],
    specs: {
      kind: 'keyboard',
      connectivity: 'USB-C',
      rgb: true,
      layout: 'TKL'
    }
  },
  {
    id: 'per-002',
    name: 'KeyForge Slim K75',
    brand: 'KeyForge',
    category: 'peripheral',
    price: 49,
    currency: 'USD',
    stock: 22,
    description:
      'Teclado inalámbrico compacto de 75% con Bluetooth y 90 horas de batería.',
    keywords: ['teclado', 'inalambrico', 'bluetooth', 'compacto'],
    specs: {
      kind: 'keyboard',
      connectivity: 'Bluetooth',
      rgb: false,
      batteryHours: 90,
      layout: '75%'
    }
  },
  {
    id: 'per-003',
    name: 'AeroMouse M2',
    brand: 'AeroDrive',
    category: 'peripheral',
    price: 29,
    currency: 'USD',
    stock: 30,
    description:
      'Ratón USB con sensor de 6400 dpi y retroiluminación RGB.',
    keywords: ['raton', 'mouse', 'usb', 'gaming'],
    specs: {
      kind: 'mouse',
      connectivity: 'USB',
      rgb: true,
      dpi: 6400
    }
  },
  {
    id: 'per-004',
    name: 'AeroMouse Pro Wireless',
    brand: 'AeroDrive',
    category: 'peripheral',
    price: 59,
    currency: 'USD',
    stock: 16,
    description:
      'Ratón inalámbrico de 16000 dpi con batería de 70 horas y RGB.',
    keywords: ['raton', 'mouse', 'inalambrico', '16000 dpi'],
    specs: {
      kind: 'mouse',
      connectivity: 'Wireless 2.4GHz',
      rgb: true,
      batteryHours: 70,
      dpi: 16000
    }
  },
  {
    id: 'per-005',
    name: 'SoundMax H1',
    brand: 'Lumina',
    category: 'peripheral',
    price: 89,
    currency: 'USD',
    stock: 9,
    description:
      'Auriculares con micrófono y conexión USB o 3.5 mm para reuniones.',
    keywords: ['auriculares', 'headset', 'microfono', 'oficina'],
    specs: {
      kind: 'headset',
      connectivity: 'USB',
      rgb: false,
      microphone: true
    }
  },
  {
    id: 'per-006',
    name: 'SoundMax H7 Wireless',
    brand: 'Lumina',
    category: 'peripheral',
    price: 149,
    currency: 'USD',
    stock: 0,
    description:
      'Auriculares inalámbricos con sonido envolvente 7.1 y 40 horas de batería.',
    keywords: ['auriculares', 'inalambrico', '7.1', 'gaming'],
    specs: {
      kind: 'headset',
      connectivity: 'Bluetooth',
      rgb: true,
      batteryHours: 40,
      microphone: true
    }
  },
  {
    id: 'com-001',
    name: 'AeroDrive NVMe 1TB',
    brand: 'AeroDrive',
    category: 'component',
    price: 89,
    currency: 'USD',
    stock: 20,
    description:
      'Unidad SSD NVMe PCIe 4.0 de 1 TB con hasta 5000 MB/s de lectura.',
    keywords: ['ssd', 'nvme', '1tb', 'almacenamiento'],
    specs: {
      kind: 'ssd',
      capacityGb: 1000,
      interface: 'NVMe PCIe 4.0',
      formFactor: 'M.2 2280',
      readMbps: 5000,
      writeMbps: 4500
    }
  },
  {
    id: 'com-002',
    name: 'AeroDrive NVMe 2TB',
    brand: 'AeroDrive',
    category: 'component',
    price: 159,
    currency: 'USD',
    stock: 8,
    description:
      'Unidad SSD NVMe PCIe 4.0 de 2 TB con hasta 7000 MB/s de lectura.',
    keywords: ['ssd', 'nvme', '2tb', 'alto rendimiento'],
    specs: {
      kind: 'ssd',
      capacityGb: 2000,
      interface: 'NVMe PCIe 4.0',
      formFactor: 'M.2 2280',
      readMbps: 7000,
      writeMbps: 6500
    }
  },
  {
    id: 'com-003',
    name: 'NovaRAM 16GB DDR5',
    brand: 'NovaTech',
    category: 'component',
    price: 69,
    currency: 'USD',
    stock: 25,
    description:
      'Módulo de memoria RAM DDR5 de 16 GB a 5600 MHz para equipos compatibles.',
    keywords: ['ram', 'memoria', 'ddr5', '16gb'],
    specs: {
      kind: 'ram',
      capacityGb: 16,
      interface: 'DDR5',
      formFactor: 'DIMM',
      speedMhz: 5600
    }
  },
  {
    id: 'com-004',
    name: 'NovaRAM 32GB DDR4',
    brand: 'NovaTech',
    category: 'component',
    price: 79,
    currency: 'USD',
    stock: 13,
    description:
      'Módulo de memoria RAM DDR4 de 32 GB a 3200 MHz para actualizaciones.',
    keywords: ['ram', 'memoria', 'ddr4', '32gb'],
    specs: {
      kind: 'ram',
      capacityGb: 32,
      interface: 'DDR4',
      formFactor: 'DIMM',
      speedMhz: 3200
    }
  }
];
