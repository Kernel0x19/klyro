'use client'

import { useRef, useState, type KeyboardEvent } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useToastStore } from '@/stores/useToastStore'

interface Props {
  initialTitle?: string | undefined
  projectId?: string | undefined
  userId?: string | undefined
}

export default function ProjectTitle({ initialTitle = 'Untitled Project', projectId, userId }: Props) {
  const [title, setTitle] = useState(initialTitle)
  const [draft, setDraft] = useState(initialTitle)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const cancelled = useRef(false)

  async function stopEditing() {
    setEditing(false)
    const trimmed = draft.trim()
    if (cancelled.current || !trimmed || trimmed === title) return
    if (!projectId || !userId) {
      setTitle(trimmed)
      return
    }

    setSaving(true)
    try {
      const { data, error } = await createClient().from('circuits').update({ name: trimmed })
        .eq('project_id', projectId).eq('user_id', userId).select('project_id').maybeSingle()
      if (error || !data) throw new Error('Could not rename the project.')
      setTitle(trimmed)
    } catch {
      useToastStore.getState().showToast('Could not rename the project. Try again.')
    } finally {
      setSaving(false)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') cancelled.current = true
    if (event.key === 'Escape' || event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  return editing ? (
    <input autoFocus aria-label="Project name" value={draft} onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.target.value)} onBlur={() => void stopEditing()} onKeyDown={handleKeyDown}
      className="min-w-0 w-full max-w-72 border-b border-label bg-transparent font-bold text-text-primary outline-none xl:text-xl" />
  ) : (
    <h1 className="min-w-0 text-base font-bold xl:text-xl">
      <button type="button" title={title} aria-label={`Rename project ${title}`} disabled={saving}
        onClick={() => { cancelled.current = false; setDraft(title); setEditing(true) }}
        className="block max-w-full truncate text-left text-text-primary hover:text-label focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-label disabled:opacity-60">
        {title}
      </button>
    </h1>
  )
}
