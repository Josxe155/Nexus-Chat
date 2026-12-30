import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { copyText } from './copyText';
export default function CopyIdentity({ label, value }: { label: string; value: string }) {
  const [result, setResult] = useState('');
  return (
    <button
      type="button"
      className="identity-copy"
      aria-live="polite"
      onClick={async () => {
        try {
          await copyText(value);
          setResult('Copiado');
        } catch {
          setResult('No se pudo copiar');
        }
      }}
    >
      {result === 'Copiado' ? <Check /> : <Copy />}
      {result || label}
    </button>
  );
}
