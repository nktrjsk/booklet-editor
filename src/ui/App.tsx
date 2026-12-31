import { useCallback, useEffect, useReducer, useState } from 'react';
import testPdfUrl from '../../examples/test-booklet.pdf?url';
import { DUPLEX_FLIP, imposeBooklet } from '../pdf/impose.ts';
import { renderPreview } from '../preview/renderPreview.ts';
import { impositionReducer, initialImpositionState } from '../state/impositionReducer.ts';
import { ConfigForm } from './ConfigForm.tsx';
import { Preview } from './Preview.tsx';
import { Toolbar } from './Toolbar.tsx';

export function App() {
  const [state, dispatch] = useReducer(impositionReducer, initialImpositionState);
  const [canvases, setCanvases] = useState<HTMLCanvasElement[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  // First click on Print only arms it (button asks "Have you read the notice?");
  // the second click actually opens the PDF.
  const [printArmed, setPrintArmed] = useState(false);
  // The raw source bytes are kept around (rather than only the imposed
  // output) so that changing config.sheetsPerSignature can re-run the
  // impose + preview pipeline without requiring the user to re-open the
  // file (slice 5: multi-signature config must be re-impose-able live).
  const [sourceBytes, setSourceBytes] = useState<ArrayBuffer | null>(null);

  const handleFileSelected = useCallback(async (file: File) => {
    const bytes = await file.arrayBuffer();
    dispatch({ type: 'FILE_SELECTED', fileName: file.name });
    setCanvases([]);
    setSourceBytes(bytes);
  }, []);

  // Load the bundled test PDF as if the user had picked it (for test prints).
  const handleLoadTest = useCallback(async () => {
    const response = await fetch(testPdfUrl);
    const blob = await response.blob();
    await handleFileSelected(new File([blob], 'test-booklet.pdf', { type: 'application/pdf' }));
  }, [handleFileSelected]);

  // Re-run the impose + preview pipeline whenever the loaded source bytes
  // or the signature-chunking config change.
  useEffect(() => {
    if (!sourceBytes || !state.fileName) return;

    let cancelled = false;
    setIsProcessing(true);

    (async () => {
      try {
        const result = await imposeBooklet(sourceBytes, state.config.sheetsPerSignature);
        const rendered = await renderPreview(result.bytes, result.sheets);
        if (cancelled) return;
        dispatch({
          type: 'IMPOSE_SUCCEEDED',
          fileName: state.fileName as string,
          sheets: result.sheets,
          outputBytes: result.bytes,
          sourcePageCount: result.sourcePageCount,
        });
        setCanvases(rendered);
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : String(err);
        dispatch({ type: 'IMPOSE_FAILED', fileName: state.fileName as string, error: message });
        setCanvases([]);
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceBytes, state.config.sheetsPerSignature, state.fileName]);

  const handleSheetsPerSignatureChange = useCallback((value: number | 'all') => {
    dispatch({ type: 'SET_SHEETS_PER_SIGNATURE', sheetsPerSignature: value });
  }, []);

  const handleExport = useCallback(() => {
    if (!state.outputBytes) return;
    const blob = new Blob([new Uint8Array(state.outputBytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'booklet-imposed.pdf';
    a.click();
    URL.revokeObjectURL(url);
  }, [state.outputBytes]);

  // Open the exported PDF (the real vector bytes, NOT the raster canvas
  // preview) in a new tab so the browser's built-in PDF viewer can print it
  // at full quality. The overlays are burned onto the preview canvases only,
  // so they never appear here. The print-dialog footguns still apply — the
  // user must set duplex / short-edge / 100% scale (see the "How to print
  // this" note); printing from the browser does not remove that requirement.
  const handlePrint = useCallback(() => {
    if (!state.outputBytes) return;
    if (!printArmed) {
      setPrintArmed(true);
      return;
    }
    setPrintArmed(false);
    const blob = new Blob([new Uint8Array(state.outputBytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    // Keep the URL alive long enough for the new tab to load the PDF, then
    // release it. Revoking synchronously would abort the load.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, [state.outputBytes, printArmed]);

  // A new or changed output starts unarmed again.
  useEffect(() => {
    setPrintArmed(false);
  }, [state.outputBytes]);

  return (
    <div className="app">
      <h1>Booklet Editor</h1>
      <Toolbar
        onFileSelected={handleFileSelected}
        onExport={handleExport}
        onPrint={handlePrint}
        onLoadTest={handleLoadTest}
        printArmed={printArmed}
        exportEnabled={state.status === 'success'}
        isProcessing={isProcessing}
      />
      <p className="print-note" role="note">
        <span className="print-note-icon" aria-hidden="true">!</span>
        <span>
          <strong>How to print this:</strong> Print double-sided (duplex), flip on{' '}
          <strong>{DUPLEX_FLIP}</strong>, and disable &quot;Fit to page&quot; / &quot;Auto-rotate
          &amp; scale&quot; in the print dialog.
        </span>
      </p>
      {state.status === 'error' && (
        <div className="error-banner" role="alert">
          {state.error}
        </div>
      )}
      {state.status === 'success' && (
        <ConfigForm
          sourcePageCount={state.sourcePageCount}
          sheetCount={state.sheets?.length ?? 0}
          sheetsPerSignature={state.config.sheetsPerSignature}
          onSheetsPerSignatureChange={handleSheetsPerSignatureChange}
        />
      )}
      {state.status === 'success' && <Preview canvases={canvases} />}
    </div>
  );
}
