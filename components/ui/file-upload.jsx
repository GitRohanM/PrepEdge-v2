'use client';

import { useRef, useState } from 'react';
import { FileText, UploadCloud, X } from 'lucide-react';

export default function FileUpload({
  accept = '.pdf,.txt', multiple = false, onFileSelect, onFilesChange, maxFiles = 1,
  label = 'Choose a file', sublabel, disabled = false,
}) {
  const [files, setFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);

  function update(next) {
    if (disabled) return;
    setFiles(next);
    onFileSelect?.(next[0] ?? null);
    onFilesChange?.(next);
  }

  function choose(selected) {
    if (!selected?.length) return;
    update(multiple ? [...files, ...selected].slice(0, maxFiles) : [selected[0]]);
  }

  return (
    <div>
      <input type="file" hidden disabled={disabled} ref={input} accept={accept} multiple={multiple}
        onChange={event => { choose(event.target.files); event.target.value = ''; }} />
      <button className="upload-drop" data-dragging={dragging} type="button" disabled={disabled}
        onClick={() => input.current?.click()}
        onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files); }}>
        <span className="sticker"><UploadCloud size={27}/></span>
        <b>{label}</b>
        <span>{sublabel}</span>
      </button>
      <div aria-live="polite">
        {files.map((file, index) => (
          <div className="upload-item" key={file.name + index}>
            <FileText size={20} /><b className="truncate">{file.name}</b><span>{Math.ceil(file.size / 1024)} KB</span>
            <button type="button" disabled={disabled} className="icon-action" aria-label={'Remove ' + file.name}
              onClick={() => update(files.filter((_, i) => i !== index))}><X size={18} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
