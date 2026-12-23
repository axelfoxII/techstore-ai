export type Category = 'laptop' | 'monitor' | 'peripheral' | 'component';

export type SpecValue = string | number | boolean | string[];

export type WarrantyUnit = 'months' | 'years';

export interface ProductWarranty {
  duration: number;
  unit: WarrantyUnit;
}

/** Proyección comercial de una imagen (sin metadatos internos). */
export interface ProductImageView {
  imageId: string;
  publicId: string;
  secureUrl?: string;
  format?: string;
  width?: number;
  height?: number;
  isPrimary: boolean;
  position: number;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: Category;
  price: number;
  currency: 'USD';
  stock: number;
  description?: string;
  keywords?: string[];
  specs: Record<string, SpecValue>;
  inStock: boolean;
  imageUrl?: string;
  images?: ProductImageView[];
  warranty?: ProductWarranty;
}

export type ChatStatus = 'ok' | 'no_results' | 'error';

export type ChatResultType =
  | 'match'
  | 'detail'
  | 'stock'
  | 'comparison'
  | 'conversational'
  | 'clarification'
  | 'alternative'
  | 'no_results';

export interface ChatResponse {
  conversationId: string;
  message: string;
  resultType: ChatResultType;
  products: Product[];
  alternatives: Product[];
  status: ChatStatus;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  resultType?: ChatResultType;
  products?: Product[];
  alternatives?: Product[];
}
