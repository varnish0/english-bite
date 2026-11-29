import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ArrowsClockwise, Check, Copy, PlugsConnected, Warning } from '@phosphor-icons/react'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/ui'
import { Modal } from './Dashboard'

type Status = { exists: boolean; created_at?: string; last_used_at?: string | null }

const when = (d?: string | null) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never')

/** "Connect to Claude (MCP)": personal connector URL with a secret token. */
export default function McpCard() {
  const [status, setStatus] = useState<Status | null>(null)
  const [url, setUrl] = useState<string | null>(null) // only right after generating
  const [copied, setCopied] = useState(false)
  const [confirm, setConfirm] = useState<null | 'regen' | 'revoke'>(null)
  const [busy, setBusy] = useState(false)

  const load = () => supabase.rpc('mcp_token_status').then(({ data }) => setStatus(data as Status))
  useEffect(() => {
    load()
  }, [])

  async function generate() {
    setBusy(true)
    const { data, error } = await supabase.rpc('regenerate_mcp_token')
    setBusy(false)
    setConfirm(null)
    if (error) return
    setUrl(`${window.location.origin}/mcp/${data}`)
    load()
  }

  async function revoke() {
    setBusy(true)
    await supabase.rpc('revoke_mcp_token')
    setBusy(false)
    setConfirm(null)
    setUrl(null)
    load()
  }

  async function copy() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* the URL is selectable */
    }
  }

  return (
    <section className="p-5 rounded-[22px] border-2 border-dashed border-indigo bg-indigo-soft flex flex-col gap-3 text-indigo-ink">
      <div className="flex items-center gap-2.5">
        <PlugsConnected weight="fill" size={24} />
        <h2 className="m-0 font-head font-black text-lg">Connect to Claude (MCP)</h2>
      </div>
      <p className="m-0 text-sm">
        Let Claude create draft lessons in your library, assign homework and read your classes' progress — no copy and paste. The link is personal:
        anyone who has it can edit your lessons, so don't share it.
      </p>

      {url ? (
        <>
          <div className="flex items-center gap-2 p-2 pl-3 rounded-xl bg-surface border-2 border-indigo">
            <code className="flex-1 min-w-0 truncate text-[13px] text-ink select-all">{url}</code>
            <button onClick={copy} className="min-h-9 px-3 rounded-lg bg-indigo text-white font-head font-black text-sm flex gap-1.5 items-center cursor-pointer shrink-0">
              {copied ? <Check weight="bold" /> : <Copy weight="bold" />} {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <div className="flex gap-2 items-start text-[13px] font-semibold text-warn-ink">
            <Warning weight="fill" className="shrink-0 mt-0.5" /> Copy it now — for security we only show it once. If you lose it, make a new one.
          </div>
        </>
      ) : status?.exists ? (
        <div className="text-sm">
          Your connector is active · created {when(status.created_at)} · last used by Claude {when(status.last_used_at)}
        </div>
      ) : null}

      <ol className="m-0 pl-5 text-sm flex flex-col gap-1">
        <li>In Claude, open <b>Settings → Connectors → Add custom connector</b>.</li>
        <li>Name it <b>English Bite</b> and paste your connector URL. Leave the OAuth fields empty.</li>
        <li>In a chat, enable it and try: <i>“Create a B1 lesson about used to with 8 pills.”</i></li>
      </ol>

      <div className="flex gap-2 flex-wrap">
        {status?.exists ? (
          <>
            <Button variant="secondary" className="!min-h-11 !text-sm !px-3.5 !normal-case !tracking-normal flex items-center gap-1.5" onClick={() => setConfirm('regen')}>
              <ArrowsClockwise weight="bold" /> New link
            </Button>
            <Button variant="ghost" className="!text-err-ink" onClick={() => setConfirm('revoke')}>Disconnect</Button>
          </>
        ) : (
          <Button className="!min-h-11 !text-sm !px-4" loading={busy} onClick={generate} disabled={!status}>
            Get my connector link
          </Button>
        )}
      </div>

      <AnimatePresence>
        {confirm === 'regen' && (
          <Modal title="Make a new link?" onClose={() => setConfirm(null)}>
            <p className="m-0 text-muted">The old link stops working. You'll need to paste the new one in Claude's connector settings.</p>
            <div className="flex gap-2.5 justify-end">
              <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
              <Button className="!min-h-12 !text-[15px]" loading={busy} onClick={generate}>New link</Button>
            </div>
          </Modal>
        )}
        {confirm === 'revoke' && (
          <Modal title="Disconnect Claude?" onClose={() => setConfirm(null)}>
            <p className="m-0 text-muted">Claude won't be able to reach your lessons until you make a new link.</p>
            <div className="flex gap-2.5 justify-end">
              <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
              <Button variant="danger" className="!min-h-12 !text-[15px]" loading={busy} onClick={revoke}>Disconnect</Button>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </section>
  )
}
