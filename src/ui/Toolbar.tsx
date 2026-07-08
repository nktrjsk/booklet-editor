import type { ChangeEvent } from 'react';

interface ToolbarProps {
  onFileSelected: (file: File) => void;
  onExport: () => void;
  onPrint: () => void;
  exportEnabled: boolean;
  isProcessing: boolean;
}

export function Toolbar({ onFileSelected, onExport, onPrint, exportEnabled, isProcessing }: ToolbarProps) {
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
        Print
      </button>
      {isProcessing && <span className="status">Imposing…</span>}
    </div>
  );
}
