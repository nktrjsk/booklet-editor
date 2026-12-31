import type { ChangeEvent } from 'react';

interface ToolbarProps {
  onFileSelected: (file: File) => void;
  onExport: () => void;
  onPrint: () => void;
  onLoadTest: () => void;
  printArmed: boolean;
  exportEnabled: boolean;
  isProcessing: boolean;
}

export function Toolbar({ onFileSelected, onExport, onPrint, onLoadTest, printArmed, exportEnabled, isProcessing }: ToolbarProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onFileSelected(file);
    event.target.value = ''; // allow re-selecting the same file
  };

  return (
    <div className="toolbar">
      <label className="open-button">
        Open PDF
        <input
          type="file"
          accept="application/pdf"
          onChange={handleChange}
          style={{ display: 'none' }}
        />
      </label>
      <button onClick={onExport} disabled={!exportEnabled}>
        Export
      </button>
      <button onClick={onPrint} disabled={!exportEnabled}>
        {printArmed ? 'Have you read the notice?' : 'Print'}
      </button>
      <button onClick={onLoadTest} title="Load the bundled 8-page test PDF for a test print">
        Load test PDF
      </button>
      {isProcessing && <span className="status">Imposing…</span>}
    </div>
  );
}
