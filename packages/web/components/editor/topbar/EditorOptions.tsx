'use client'
import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Play,
  Pause,
  RotateCcw,
  FolderDown,
  Save,
  Settings,
  Sun,
  Moon,
  LogOut,
  User,
  Loader2,
  Check,
  Keyboard,
  X,
  Grid3X3,
} from 'lucide-react'
import { useTheme } from '@/components/hooks/useTheme'
import Link from 'next/link'
import Image from 'next/image'
import { signOut } from '@/lib/supabase/auth'
import { useBoardStore } from '@/stores/useBoardStore'
import { useProjectSave } from '@/components/editor/ProjectSync'
import { toPng } from 'html-to-image'
import { exportReactFlowToPng } from '@/lib/fsm/fsmExport'
import type { EditorModule } from '@/lib/editorModules'

interface EditorActionsProps {
  avatarUrl: string | null
  name: string
  projectId: string
  activeModule: EditorModule
}

const SHORTCUTS = [
  { key: 'V', desc: 'Select tool' },
  { key: 'W', desc: 'Wire tool' },
  { key: 'H', desc: 'Pan tool' },
  { key: 'D', desc: 'Delete tool' },
  { key: 'Ctrl + Z', desc: 'Undo (last wire)' },
  { key: 'Ctrl + Y', desc: 'Redo' },
  { key: 'Ctrl + Shift + Z', desc: 'Redo (alternative)' },
  { key: 'Del / Backspace', desc: 'Delete selected wire' },
  { key: 'Esc', desc: 'Deselect all' },
  { key: 'Space', desc: 'Toggle power' },
  { key: 'Scroll', desc: 'Zoom in/out' },
]

export default function EditorActions({
  avatarUrl,
  name,
  projectId,
  activeModule,
}: EditorActionsProps) {
  const [exportOpen, setExportOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const { theme, toggleTheme } = useTheme()
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settingsTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const profileTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { resetBoard, togglePower, showGrid, toggleShowGrid, isPowerOn } = useBoardStore()
  const { isDirty, status, save } = useProjectSave()
  const isBoard = activeModule === 'board'
  const handleSave = useCallback(() => save(), [save])

  // ── Ctrl+S shortcut ──────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportOpen(false)
        setSettingsOpen(false)
        setProfileOpen(false)
        setShortcutsOpen(false)
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        handleSave()
      }
      if (isBoard && e.key === ' ' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) {
        const target = e.target
        if (target instanceof HTMLElement && target.closest('input, textarea, select, button, a, [contenteditable], [role="button"]')) return
        e.preventDefault()
        togglePower()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleSave, isBoard, togglePower])

  // ── Export as PNG ───────────────────────────────────────────────────────
  async function handleExportPng() {
    setExportOpen(false)
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light'

    // K-map export
    const kmapArea = document.querySelector('#kmap-export-area') as HTMLElement | null
    if (kmapArea) {
      const bgColor = isDark ? '#000000' : '#ffffff'
      try {
        const dataUrl = await toPng(kmapArea, {
          backgroundColor: bgColor,
          pixelRatio: 2,
        })
        const a = document.createElement('a')
        a.href = dataUrl
        a.download = `klyro-kmap-${projectId || 'export'}.png`
        a.click()
      } catch (err) {
        console.error('KMap PNG export failed:', err)
      }
      return
    }

    // Circuit board export
    const boardContainer = (document.querySelector('.canvas-container') ||
      document.querySelector('.react-flow__renderer')) as HTMLElement | null
    if (boardContainer) {
      try {
        const boardNodes = [
          { position: { x: 50, y: 20 }, width: 1400, height: 110 },
          { position: { x: 50, y: 150 }, width: 1400, height: 420 },
          { position: { x: 50, y: 590 }, width: 1400, height: 110 },
        ]
        await exportReactFlowToPng(
          boardContainer,
          boardNodes,
          `klyro-circuit-${projectId || 'circuit'}.png`,
          isDark
        )
      } catch (err) {
        console.error('Board PNG export failed:', err)
      }
    }
  }

  // ── Dropdown helpers ────────────────────────────────────────────────────
  function openDropdown() { if (closeTimer.current) clearTimeout(closeTimer.current); setExportOpen(true) }
  function closeDropdown() { closeTimer.current = setTimeout(() => setExportOpen(false), 100) }
  function openSettings() { if (settingsTimer.current) clearTimeout(settingsTimer.current); setSettingsOpen(true) }
  function closeSettings() { settingsTimer.current = setTimeout(() => setSettingsOpen(false), 100) }
  function openProfile() { if (profileTimer.current) clearTimeout(profileTimer.current); setProfileOpen(true) }
  function closeProfile() { profileTimer.current = setTimeout(() => setProfileOpen(false), 100) }

  return (
    <div className="flex shrink-0 items-center justify-end gap-3 md:gap-4 xl:gap-6">
      {isBoard && (
        <button
          type="button"
          onClick={togglePower}
          title={isPowerOn ? 'Power Off (Space)' : 'Power On (Space)'}
          className="cursor-pointer hover:text-label transition-colors duration-200"
        >
          {isPowerOn
            ? <Pause size={20} className="text-green-400 hover:text-green-300" />
            : <Play size={20} className="text-neutral-400 hover:text-green-400" />
          }
        </button>
      )}

      {activeModule !== 'fsm' && (
        <div className="relative" onMouseEnter={openDropdown} onMouseLeave={closeDropdown} onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) closeDropdown()
        }}>
          <button type="button" aria-expanded={exportOpen} aria-label="Export options"
            className="block cursor-pointer hover:text-label" onClick={openDropdown}>
            <FolderDown size={20} />
          </button>
          {exportOpen && (
            <div className="absolute right-0 top-full z-50 pt-2">
              <button type="button" onClick={handleExportPng}
                className="w-36 rounded-lg border border-border-theme bg-surface px-4 py-2.5 text-left text-sm font-medium shadow-lg hover:text-label">
                Export as PNG
              </button>
            </div>
          )}
        </div>
      )}

      {/* Save with dirty indicator */}
      <div className="relative">
        <button
          type="button"
          onClick={handleSave}
          disabled={status.state === 'saving'}
          title="Save project (Ctrl+S)"
          className="flex items-center justify-center cursor-pointer disabled:opacity-50"
        >
          <Save
            size={20}
            className={`transition-colors duration-500 ${isDirty ? 'text-amber-400 hover:text-amber-300' : 'hover:text-label'}`}
          />
        </button>
        {isDirty && (
          <span className="absolute -top-1 -right-1 w-2 h-2 bg-amber-400 rounded-full pointer-events-none" />
        )}
      </div>

      {isBoard && (
        <button
          type="button"
          onClick={resetBoard}
          title="Reset Board — clears all ICs, wires, and inputs"
          className="cursor-pointer hover:text-red-400 text-neutral-400 dark:text-neutral-300 transition-colors duration-200 active:scale-90 flex items-center justify-center"
        >
          <RotateCcw size={20} />
        </button>
      )}

      <div className="h-8 w-px bg-border-theme" aria-hidden="true" />

      {/* Settings dropdown */}
      <div className="relative" onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) closeSettings()
      }}>
        <button type="button" aria-label="Editor settings" aria-expanded={settingsOpen}
          className="block cursor-pointer hover:text-label" onClick={openSettings}
          onMouseEnter={openSettings} onMouseLeave={closeSettings}>
          <Settings size={22} />
        </button>
        {settingsOpen && (
          <div
            className="absolute top-full right-0 pt-2 z-50"
            onMouseEnter={openSettings}
            onMouseLeave={closeSettings}
          >
            <div className="w-56 bg-white dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-700/60 rounded-lg overflow-hidden shadow-lg">
              {/* Theme */}
              <div className="px-4 py-2.5 flex items-center justify-between border-b border-neutral-200 dark:border-neutral-700/60">
                <span className="text-sm font-medium text-neutral-800 dark:text-white">Theme</span>
                <button
                  onClick={toggleTheme}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 border border-neutral-300 dark:border-neutral-700/60 rounded-md text-xs font-medium text-neutral-800 dark:text-white transition-colors duration-150 cursor-pointer"
                >
                  {theme === 'dark' ? <><Sun size={12} /> Light</> : <><Moon size={12} /> Dark</>}
                </button>
              </div>

              {isBoard && (
                <div className="px-4 py-2.5 flex items-center justify-between border-b border-neutral-200 dark:border-neutral-700/60">
                  <span className="flex items-center gap-2 text-sm font-medium text-neutral-800 dark:text-white">
                    <Grid3X3 size={13} />
                    Show Grid
                  </span>
                  <button
                    onClick={toggleShowGrid}
                    role="switch"
                    aria-label="Show board grid"
                    aria-checked={showGrid}
                    className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${showGrid ? 'bg-[#4F6EF7]' : 'bg-neutral-300 dark:bg-neutral-700'}`}
                  >
                    <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow ring-0 transition-transform duration-200 ${showGrid ? 'translate-x-4' : 'translate-x-0'}`} />
                  </button>
                </div>
              )}

              {/* Keyboard Shortcuts */}
              <button
                onClick={() => { setSettingsOpen(false); setShortcutsOpen(true) }}
                className="w-full px-4 py-2.5 flex items-center gap-2 text-left text-sm font-medium text-neutral-800 dark:text-white hover:bg-[#4F6EF7]/10 hover:text-[#4F6EF7] transition-colors duration-150 cursor-pointer"
              >
                <Keyboard size={13} />
                Keyboard Shortcuts
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Profile dropdown */}
      <div className="relative" onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) closeProfile()
      }}>
        <button type="button" aria-label="Profile options" aria-expanded={profileOpen} onClick={openProfile}
          onMouseEnter={openProfile} onMouseLeave={closeProfile} className="block cursor-pointer">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt="Profile"
              width={32}
              height={32}
              unoptimized
              className="rounded-full hover:ring-2 hover:ring-[#4F6EF7] transition-all duration-200 object-cover"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#262626] border border-neutral-700 flex items-center justify-center hover:ring-2 hover:ring-[#4F6EF7] transition-all duration-200">
              <span className="text-xs font-bold text-neutral-400">
                {name.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </button>
        {profileOpen && (
          <div className="absolute top-full right-0 pt-2 z-50" onMouseEnter={openProfile} onMouseLeave={closeProfile}>
            <div className="w-44 bg-white dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-700/60 rounded-lg overflow-hidden shadow-lg">
              <Link
                href="/account"
                className="w-full px-4 py-2.5 flex items-center gap-2.5 text-sm font-medium text-neutral-800 dark:text-white hover:bg-[#4F6EF7]/10 hover:text-[#4F6EF7] transition-colors duration-150"
              >
                <User size={14} />
                Account
              </Link>
              <button
                onClick={() => signOut()}
                className="w-full px-4 py-2.5 flex items-center gap-2.5 text-sm font-medium text-neutral-800 dark:text-white hover:bg-red-500/10 hover:text-red-400 transition-colors duration-150 cursor-pointer border-t border-neutral-200 dark:border-neutral-700/60"
              >
                <LogOut size={14} />
                Log out
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Save state toast */}
      {status.state !== 'idle' && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 bg-[#1a1a1a] border border-neutral-700/60 rounded-xl shadow-xl">
          {status.state === 'saving' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[#4F6EF7]" />
              <span className="text-sm font-medium text-neutral-300">Saving...</span>
            </>
          ) : status.state === 'error' ? (
            <div role="alert" className="max-w-sm text-sm text-red-300">
              <p>{status.message}</p>
              {status.conflict && (
                <button type="button" className="mt-2 underline" onClick={() => {
                  if (window.confirm('Replace the saved versions of the changed modules with your draft?')) save(true)
                }}>Save my draft over the conflicting changes</button>
              )}
            </div>
          ) : (
            <>
              <Check className="w-4 h-4 text-green-400" />
              <span className="text-sm font-medium text-neutral-300">{status.local ? 'Draft saved in this browser' : 'Saved'}</span>
            </>
          )}
        </div>
      )}

      {/* Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="relative w-full max-w-sm mx-4 bg-white dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-700/60 rounded-2xl shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <Keyboard size={16} className="text-[#4F6EF7]" />
                Keyboard Shortcuts
              </h2>
              <button
                onClick={() => setShortcutsOpen(false)}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
              >
                <X size={15} className="text-neutral-500" />
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              {(isBoard ? [{ key: 'Ctrl + S', desc: 'Save project' }, ...SHORTCUTS] : [{ key: 'Ctrl + S', desc: 'Save project' }]).map(({ key, desc }) => (
                <div
                  key={key}
                  className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
                >
                  <span className="text-sm text-neutral-600 dark:text-neutral-400">{desc}</span>
                  <kbd className="px-2 py-0.5 bg-neutral-100 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded text-xs font-mono text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
