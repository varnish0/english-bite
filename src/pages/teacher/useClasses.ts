import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export type TeacherClass = {
  id: string
  name: string
  invite_code: string
  created_at: string
  students: number
}

/** The teacher's classes, oldest first (so colours stay stable). */
export function useClasses() {
  const [classes, setClasses] = useState<TeacherClass[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    const { data, error } = await supabase
      .from('classes')
      .select('id, name, invite_code, created_at, class_members(count)')
      .order('created_at')
    if (error) return setError(error.message)
    setClasses(
      (data ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        invite_code: c.invite_code,
        created_at: c.created_at,
        students: (c.class_members as unknown as { count: number }[])[0]?.count ?? 0,
      })),
    )
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  return { classes, error, reload }
}
