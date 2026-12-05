import Image from 'next/image'
import ProjectTitle from './topbar/ProjectTitle'
import ModuleSelection from './topbar/ModuleSelection'
import EditorActions from './topbar/EditorOptions'
import Link from 'next/link'
import { Suspense } from 'react'
import { APP_VERSION } from '@/lib/version'
import type { EditorModule } from '@/lib/editorModules'
interface TopbarProps {
  avatarUrl: string | null
  name: string
  projectName?: string | undefined
  projectId?: string | undefined
  userId?: string | undefined
  activeModule: EditorModule
}
export default function Topbar({
  avatarUrl,
  name,
  projectName,
  projectId,
  userId,
  activeModule,
}: TopbarProps) {
  const title = projectName ?? 'Untitled Project'
  const pid = projectId ?? ''
  const uid = userId ?? ''
  return (
    <nav className="w-full min-h-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 shrink-0 bg-bg text-text-primary lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] xl:px-10">
      <div className="flex min-w-0 items-center gap-3 xl:gap-5">
        <Link
          href={'/'}
          className="flex shrink-0 items-center gap-2.5 cursor-pointer select-none"
        >
          <Image
            src="/favicon.svg"
            alt="Klyro-Logo"
            width={60}
            height={60}
            className="size-9 xl:size-12"
          />
          <div className="flex gap-1.5 items-baseline">
            <h1 className="text-2xl font-extrabold xl:text-4xl">Klyro</h1>
            <h1 className="hidden text-xs font-extrabold xl:block">{APP_VERSION}</h1>
          </div>
        </Link>
        <div className="w-0.5 h-full bg-neutral-600" />
        <ProjectTitle initialTitle={title} projectId={pid} userId={uid} />
      </div>
      <Suspense fallback={null}>
        <ModuleSelection initialModule={activeModule} />
      </Suspense>
      <EditorActions avatarUrl={avatarUrl} name={name} projectId={pid} activeModule={activeModule} />
    </nav>
  )
}
