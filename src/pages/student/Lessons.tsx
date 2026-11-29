import { useAuth } from '../../auth/AuthProvider'
import { Buddy } from '../../components/Buddy'
import { Splash } from '../../auth/guards'
import { useStudentLessons } from './useLessons'
import { LessonCard } from './LessonCard'

export default function Lessons() {
  const { profile } = useAuth()
  const lessons = useStudentLessons()
  if (!lessons) return <Splash />
  return (
    <div className="px-4 sm:px-5 pt-8 sm:pt-11 max-w-[760px] mx-auto flex flex-col gap-4">
      <h1 className="m-0 font-head font-black text-[28px]">Lessons</h1>
      {lessons.length === 0 ? (
        <div className="p-8 rounded-[24px] border-2 border-dashed border-line text-center text-muted flex flex-col items-center gap-2">
          <Buddy kind={profile!.buddy} mood="sleepy" size={90} />
          Your teacher hasn't published any lessons yet.
        </div>
      ) : (
        lessons.map((l) => <LessonCard key={l.id} lesson={l} />)
      )}
    </div>
  )
}
