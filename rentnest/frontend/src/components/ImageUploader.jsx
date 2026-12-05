import { useRef, useState } from 'react';
import { uploadToImageKit, validateFile } from '../lib/upload.js';
import { useUI } from '../context/UIContext.jsx';
import Icon from './Icons.jsx';
import Spinner from './Spinner.jsx';

/**
 * Uploads images straight to ImageKit and reports [{ url, fileId }] through onChange.
 * Manual URLs are not accepted — images only come from a real ImageKit upload.
 */
export default function ImageUploader({ images, onChange, max = 8, label = 'Add photos' }) {
  const { toast } = useUI();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(0);
  const [drag, setDrag] = useState(false);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const room = max - images.length;
    if (room <= 0) return toast(`You can add at most ${max} photo${max > 1 ? 's' : ''}`, 'error');
    const accepted = files.slice(0, room);
    if (files.length > room) toast(`Only ${room} more photo${room > 1 ? 's' : ''} allowed`, 'error');

    const valid = accepted.filter((f) => {
      const problem = validateFile(f);
      if (problem) toast(problem, 'error');
      return !problem;
    });
    if (!valid.length) return;

    setBusy((b) => b + valid.length);
    const uploaded = [];
    await Promise.all(
      valid.map(async (file) => {
        try {
          uploaded.push(await uploadToImageKit(file));
        } catch (err) {
          toast(err.message, 'error');
        } finally {
          setBusy((b) => b - 1);
        }
      })
    );
    if (uploaded.length) onChange([...images, ...uploaded]);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div>
      <div
        className={`dropzone ${drag ? 'drag' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <Icon name="upload" size={26} />
        <strong>{label}</strong>
        <span className="small">Click or drag &amp; drop · JPG, PNG or WebP · max 3 MB each · up to {max}</span>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={max > 1}
          hidden
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {(images.length > 0 || busy > 0) && (
        <div className="thumb-grid">
          {images.map((img, i) => (
            <div className="thumb" key={img.fileId}>
              <img src={img.url} alt={`Upload ${i + 1}`} />
              {i === 0 && max > 1 && <span className="cover">Cover</span>}
              <button type="button" aria-label="Remove photo" onClick={() => onChange(images.filter((x) => x.fileId !== img.fileId))}>
                <Icon name="x" size={14} />
              </button>
            </div>
          ))}
          {Array.from({ length: busy }).map((_, i) => (
            <div className="thumb loading" key={`l${i}`}>
              <Spinner small />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
