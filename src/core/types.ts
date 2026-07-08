/** 1-based page number, or null = blank page. */
export type PageRef = number | null;

/** Two pages on one side of a sheet, in reading orientation (left, right). */
export interface SheetSide {
  left: PageRef;
  right: PageRef;
}

/** One physical sheet of paper, printed duplex (front and back). */
export interface Sheet {
  front: SheetSide;
  back: SheetSide;
}

/** Imposition configuration for laying out a booklet. */
export interface ImpositionConfig {
  sheetSize: 'A4';
  sheetsPerSignature: number | 'all';
}
