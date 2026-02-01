
export type FruitType = 'Pera' | 'Manzana Verde' | 'Manzana Roja';

export interface InventoryEntry {
  id: string;
  folio: string;
  calibre: string;
  categoria: string;
  cajas: number;
}

export interface SourcePalletRef {
  id: string;
  folio: string;
  cajasUtilizadas: number;
}

export interface RepalletLog {
  id: string;
  timestamp: string;
  fruitType: FruitType;
  sources: SourcePalletRef[];
  newFolio: string;
  totalCajas: number;
  resultingCalibre: string;
  resultingCategory: string;
}

export interface InventoryData {
  peras: InventoryEntry[];
  manzanasVerdes: InventoryEntry[];
  manzanasRojas: InventoryEntry[];
  repalletLogs: RepalletLog[];
}
