import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useToast } from './Toast'

export function CopyField({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const toast = useToast()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast.success('Copied', 'Copied to your clipboard.')
      window.setTimeout(() => setCopied(false), 1_800)
    } catch {
      toast.error('Could not copy', 'Your browser blocked clipboard access.')
    }
  }

  return (
    <div className="copy-field">
      <span style={{ wordBreak: 'break-all' }}>{value}</span>
      <button type="button" onClick={copy} aria-label={label}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </div>
  )
}
