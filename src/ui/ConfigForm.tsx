import type { ChangeEvent } from 'react';
import { SHEET_HEIGHT_MM, SHEET_WIDTH_MM } from '../core/layout.ts';
import { DUPLEX_FLIP } from '../pdf/impose.ts';

/** Above this many sheets *in a single signature*, it's hard to fold physically (decision #7). */
const SIGNATURE_WARNING_THRESHOLD = 8;

interface ConfigFormProps {
  sourcePageCount: number | null;
  sheetCount: number;
  sheetsPerSignature: number | 'all';
  onSheetsPerSignatureChange: (value: number | 'all') => void;
}

/**
 * Multi-signature config (slice 5) + read-only derived summary (decision
 * #11). Offers a "single signature" option (the v1 default, `'all'`) and a
 * numeric "sheets per signature" input for splitting a long booklet into
 * multiple smaller, easier-to-fold signatures.
 */
export function ConfigForm({
  sourcePageCount,
  sheetCount,
  sheetsPerSignature,
  onSheetsPerSignatureChange,
}: ConfigFormProps) {
  const isSingleSignature = sheetsPerSignature === 'all';
  const numericInputValue = isSingleSignature ? '' : String(sheetsPerSignature);

  const handleSingleSignatureSelected = () => {
    onSheetsPerSignatureChange('all');
  };

  const handleMultiSignatureSelected = () => {
    if (isSingleSignature) onSheetsPerSignatureChange(1);
  };

  const handleSheetsPerSignatureInput = (event: ChangeEvent<HTMLInputElement>) => {
    const parsed = Number(event.target.value);
    if (Number.isInteger(parsed) && parsed > 0) {
      onSheetsPerSignatureChange(parsed);
    }
  };

  // Decision #7 (refined): warn on the largest single signature this
  // configuration produces, not the grand total — that's what determines
  // how hard any one fold is to make by hand.
  const largestSignatureSheets = isSingleSignature
    ? sheetCount
    : Math.min(sheetsPerSignature, sheetCount);

  return (
    <div className="config-form">
      <h2>Summary</h2>
      <dl>
        <dt>Source pages</dt>
        <dd>{sourcePageCount ?? '—'}</dd>
        <dt>Output sheets</dt>
        <dd>{sheetCount}</dd>
        <dt>Output page size</dt>
        <dd>
          A4 landscape, {SHEET_WIDTH_MM}×{SHEET_HEIGHT_MM}mm
        </dd>
        <dt>Duplex flip</dt>
        <dd>{DUPLEX_FLIP}</dd>
      </dl>

      <fieldset className="signature-config">
        <legend>Signatures</legend>
        <label>
          <input
            type="radio"
            name="signature-mode"
            checked={isSingleSignature}
            onChange={handleSingleSignatureSelected}
          />
          Single signature (nest all sheets together)
        </label>
        <label>
          <input
            type="radio"
            name="signature-mode"
            checked={!isSingleSignature}
            onChange={handleMultiSignatureSelected}
          />
          Split into signatures of{' '}
          <input
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            disabled={isSingleSignature}
            value={numericInputValue}
            onChange={handleSheetsPerSignatureInput}
            aria-label="Sheets per signature"
          />{' '}
          sheet(s) each
        </label>
      </fieldset>

      {largestSignatureSheets > SIGNATURE_WARNING_THRESHOLD &&
        (isSingleSignature ? (
          <p className="warning" role="alert">
            This is a {largestSignatureSheets}-sheet single signature — hard to fold physically.
            Try splitting it into multiple signatures.
          </p>
        ) : (
          <p className="warning" role="alert">
            Each signature is up to {largestSignatureSheets} sheets — still hard to fold
            physically. Try a smaller &quot;sheets per signature&quot; value.
          </p>
        ))}

      <p className="print-note">
        <strong>How to print this:</strong> Print double-sided (duplex), flip on{' '}
        <strong>{DUPLEX_FLIP}</strong>, and disable &quot;Fit to page&quot; / &quot;Auto-rotate
        &amp; scale&quot; in the print dialog.
      </p>
    </div>
  );
}
