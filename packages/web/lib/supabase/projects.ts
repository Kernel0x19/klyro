'use server'
import { createServerSupabaseClient } from './server'
import { redirect } from 'next/navigation'
import { createProjectId } from '../projectState'

export async function openOrCreateProject(formData: FormData) {
  const requestedModule = formData.get('module')
  const moduleParam = requestedModule === 'k-map-visualiser' || requestedModule === 'fsm' ? requestedModule : 'board'
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    const tempId = createProjectId()
    redirect(`/editor/${tempId}?module=${moduleParam}`)
  }
  const { data: existing, error: lookupError } = await supabase
    .from('circuits')
    .select('project_id')
    .eq('user_id', user.id)
    .eq('name', 'Untitled Project')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (lookupError) throw new Error('Could not look up your projects.')
  if (existing?.project_id) {
    redirect(`/editor/${existing.project_id}?module=${moduleParam}`)
  }
  const projectId = createProjectId()
  const { error: createError } = await supabase.from('circuits').insert({
    user_id: user.id,
    name: 'Untitled Project',
    module: moduleParam,
    project_id: projectId,
    last_edited: new Date().toISOString(),
  })
  if (createError) throw new Error('Could not create your project.')
  redirect(`/editor/${projectId}?module=${moduleParam}`)
}
export async function deleteProject(projectId: string) {
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }
  const { error } = await supabase
    .from('circuits')
    .delete()
    .eq('project_id', projectId)
    .eq('user_id', user.id)
  if (error) return { error: error.message }
  return { success: true }
}
