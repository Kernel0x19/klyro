import Sidebar from '@/components/editor/Sidebar'
import Topbar from '@/components/editor/Topbar'
import ProjectSync from '@/components/editor/ProjectSync'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import BoardLabs from '@/components/editor/BoardLabs'
import { resolveSequentialLab } from '@/lib/board/sequentialLabs'
import EditorCanvas from '@/components/editor/EditorCanvas'
import CanvasToast from '@/components/editor/canvas/CanvasToast'
import PropertiesPanel from '@/components/editor/PropertiesPanel'
import BottomPanel from '@/components/editor/BottomPanel'
import KMapModule from '@/components/kmap/KMapModule'
import PldModule from '@/components/pld/PldModule'
import FSMModule from '@/components/fsm/FSMModule'
import { resolveEditorModule } from '@/lib/editorModules'

interface Props {
  params: Promise<{ projectId: string }>
  searchParams: Promise<{ module?: string; lab?: string }>
}
export default async function EditorPage({ params, searchParams }: Props) {
  const { projectId } = await params
  const query = await searchParams
  const activeModule = resolveEditorModule(query.module)
  const isKMap = activeModule === 'k-map-visualiser'
  const isFSM = activeModule === 'fsm'

  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const avatarUrl = user?.user_metadata?.avatar_url ?? null
  const name = user?.user_metadata?.full_name ?? user?.email ?? 'U'
  let projectName = 'Untitled Project'
  if (user) {
    const { data: circuit } = await supabase
      .from('circuits')
      .select('name')
      .eq('project_id', projectId)
      .eq('user_id', user.id)
      .single()
    if (circuit) projectName = circuit.name
  }
  return (
    <ProjectSync key={`${user?.id ?? 'guest'}:${projectId}`} projectId={projectId} userId={user?.id}>
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-bg text-text-primary">
        <Topbar
          avatarUrl={avatarUrl}
          name={name}
          projectName={projectName}
          projectId={projectId}
          userId={user?.id}
          activeModule={activeModule}
        />
        {activeModule === 'pld' ? (
          <PldModule />
        ) : isKMap ? (
          <KMapModule projectId={projectId} {...(user?.id ? { userId: user.id } : {})} />
        ) : isFSM ? (
          <FSMModule projectId={projectId} {...(user?.id ? { userId: user.id } : {})} />
        ) : (
          <>
          <BoardLabs userId={user?.id} lab={resolveSequentialLab(query.lab)} />
          <div className="flex flex-1 overflow-hidden gap-1">
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden border-l-2 border-t-2 border-r-2 border-border-theme">
              <main className="flex-1 overflow-hidden">
                <EditorCanvas />
              </main>
              <BottomPanel />
            </div>
            <PropertiesPanel />
          </div>
          </>
        )}
        <CanvasToast />
      </div>
    </ProjectSync>
  )
}
