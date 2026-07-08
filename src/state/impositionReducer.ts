import type { ImpositionConfig, Sheet } from '../core/types.ts';

export interface ImpositionState {
  config: ImpositionConfig;
  fileName: string | null;
  status: 'idle' | 'loading' | 'success' | 'error';
  sourcePageCount: number | null;
  sheets: Sheet[] | null;
  outputBytes: Uint8Array | null;
  error: string | null;
}

export const initialImpositionConfig: ImpositionConfig = {
  sheetSize: 'A4',
  sheetsPerSignature: 'all',
};

export const initialImpositionState: ImpositionState = {
  config: initialImpositionConfig,
  fileName: null,
  status: 'idle',
  sourcePageCount: null,
  sheets: null,
  outputBytes: null,
  error: null,
};

export type ImpositionAction =
  | { type: 'FILE_SELECTED'; fileName: string }
  | {
      type: 'IMPOSE_SUCCEEDED';
      fileName: string;
      sheets: Sheet[];
      outputBytes: Uint8Array;
      sourcePageCount: number;
    }
  | { type: 'IMPOSE_FAILED'; fileName: string; error: string }
  | { type: 'SET_SHEETS_PER_SIGNATURE'; sheetsPerSignature: number | 'all' }
  | { type: 'RESET' };

export function impositionReducer(
  state: ImpositionState,
  action: ImpositionAction,
): ImpositionState {
  switch (action.type) {
    case 'FILE_SELECTED':
      return {
        ...initialImpositionState,
        config: state.config,
        fileName: action.fileName,
        status: 'loading',
      };
    case 'SET_SHEETS_PER_SIGNATURE':
      return {
        ...state,
        config: { ...state.config, sheetsPerSignature: action.sheetsPerSignature },
      };
    case 'IMPOSE_SUCCEEDED':
      return {
        ...state,
        fileName: action.fileName,
        status: 'success',
        sheets: action.sheets,
        outputBytes: action.outputBytes,
        sourcePageCount: action.sourcePageCount,
        error: null,
      };
    case 'IMPOSE_FAILED':
      return {
        ...state,
        fileName: action.fileName,
        status: 'error',
        sheets: null,
        outputBytes: null,
        sourcePageCount: null,
        error: action.error,
      };
    case 'RESET':
      return initialImpositionState;
    default:
      return state;
  }
}
