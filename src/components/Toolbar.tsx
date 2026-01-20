'use client';

interface ToolbarProps {
  color: string;
  lineWidth: number;
  onColorChange: (color: string) => void;
  onLineWidthChange: (width: number) => void;
  onExport: () => void;
  onClear: () => void;
  onUndo: () => void;
}

export default function Toolbar({
  color,
  lineWidth,
  onColorChange,
  onLineWidthChange,
  onExport,
  onClear,
  onUndo,
}: ToolbarProps) {
  const colors = [
    '#000000', '#FF0000', '#00FF00', '#0000FF', '#FFFF00',
    '#FF00FF', '#00FFFF', '#FFA500', '#800080', '#FFC0CB',
  ];

  return (
    <div className="flex items-center gap-4 p-4 bg-white border-b border-gray-200 shadow-sm">
      <div className="flex items-center gap-2">
        <label className="text-sm font-medium text-gray-700">Color:</label>
        <div className="flex gap-1">
          {colors.map((c) => (
            <button
              key={c}
              onClick={() => onColorChange(c)}
              className={`w-8 h-8 rounded border-2 transition-all ${
                color === c ? 'border-gray-800 scale-110' : 'border-gray-300'
              }`}
              style={{ backgroundColor: c }}
              title={c}
            />
          ))}
        </div>
        <input
          type="color"
          value={color}
          onChange={(e) => onColorChange(e.target.value)}
          className="w-10 h-8 rounded border border-gray-300 cursor-pointer"
        />
      </div>

      <div className="flex items-center gap-2">
        <label className="text-sm font-medium text-gray-700">Brush Size:</label>
        <input
          type="range"
          min="1"
          max="50"
          value={lineWidth}
          onChange={(e) => onLineWidthChange(Number(e.target.value))}
          className="w-32"
        />
        <span className="text-sm text-gray-600 w-8">{lineWidth}px</span>
      </div>

      <div className="ml-auto flex gap-2">
        <button
          onClick={onUndo}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
        >
          Undo
        </button>
        <button
          onClick={onClear}
          className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition-colors"
        >
          Clear
        </button>
        <button
          onClick={onExport}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 transition-colors"
        >
          Export PNG
        </button>
      </div>
    </div>
  );
}
