import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Books, ChartBar, House, ShieldCheck, Sparkle, SquaresFour, User } from '@phosphor-icons/react'
import { AuthProvider } from './auth/AuthProvider'
import { PublicOnly, RequireRole, Splash } from './auth/guards'
import { supabaseConfigured } from './lib/supabase'
import { StaffShell, StudentShell, type NavItem } from './components/Shells'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Blocked from './pages/Blocked'
import SetupNeeded from './pages/SetupNeeded'
const Users = lazy(() => import('./pages/admin/Users'))
import JoinClass from './pages/student/JoinClass'
import PickBuddy from './pages/student/PickBuddy'
import Today from './pages/student/Today'
import Lessons from './pages/student/Lessons'
import Profile from './pages/student/Profile'
const LessonPlayer = lazy(() => import('./pages/student/player/LessonPlayer'))
const Dashboard = lazy(() => import('./pages/teacher/Dashboard'))
const ClassDetail = lazy(() => import('./pages/teacher/ClassDetail'))
const Library = lazy(() => import('./pages/teacher/Library'))
const LessonEditor = lazy(() => import('./pages/teacher/LessonEditor'))
const ImportAI = lazy(() => import('./pages/teacher/ImportAI'))
const Progress = lazy(() => import('./pages/teacher/Progress'))

const STUDENT_NAV: NavItem[] = [
  { to: '/today', label: 'Home', icon: House },
  { to: '/lessons', label: 'Lessons', icon: Books },
  { to: '/profile', label: 'Profile', icon: User },
]

const TEACHER_NAV: NavItem[] = [
  { to: '/teacher', label: 'Classes', icon: SquaresFour, end: true },
  { to: '/teacher/lessons', label: 'Lessons', icon: Books },
  { to: '/teacher/import', label: 'Import from AI', icon: Sparkle },
  { to: '/teacher/progress', label: 'Progress', icon: ChartBar },
]

const ADMIN_NAV: NavItem[] = [{ to: '/admin', label: 'Users', icon: ShieldCheck, end: true }]

export default function App() {
  if (!supabaseConfigured) return <SetupNeeded />
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<Splash />}>
        <Routes>
          <Route element={<PublicOnly />}>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
          </Route>
          <Route path="/blocked" element={<Blocked />} />

          <Route element={<RequireRole roles={['student']} />}>
            <Route path="/join" element={<JoinClass />} />
            <Route path="/buddy" element={<PickBuddy />} />
            <Route path="/lesson/:id" element={<LessonPlayer />} />
            <Route path="/review" element={<LessonPlayer review />} />
            <Route element={<StudentShell nav={STUDENT_NAV} />}>
              <Route path="/today" element={<Today />} />
              <Route path="/lessons" element={<Lessons />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
          </Route>

          <Route element={<RequireRole roles={['teacher']} />}>
            <Route element={<StaffShell role="Teacher" nav={TEACHER_NAV} />}>
              <Route path="/teacher" element={<Dashboard />} />
              <Route path="/teacher/class/:id" element={<ClassDetail />} />
              <Route path="/teacher/lessons" element={<Library />} />
              <Route path="/teacher/lessons/:id" element={<LessonEditor />} />
              <Route path="/teacher/import" element={<ImportAI />} />
              <Route path="/teacher/progress" element={<Progress />} />
            </Route>
          </Route>

          <Route element={<RequireRole roles={['admin']} />}>
            <Route element={<StaffShell role="Admin" nav={ADMIN_NAV} />}>
              <Route path="/admin" element={<Users />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  )
}
