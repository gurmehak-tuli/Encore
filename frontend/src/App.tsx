import { Navigate, Route, Routes } from "react-router"
import { AppLayout } from "@/layouts/AppLayout"
import { LandingPage } from "@/pages/landing/LandingPage"
import { SettingsPage } from "@/pages/SettingsPage"
import { TaskDetail } from "@/pages/TaskDetail"
import { TasksPage } from "@/pages/TasksPage"
import { TeammatesPage } from "@/pages/TeammatesPage"

export default function App() {
  return (
    <Routes>
      <Route index element={<LandingPage />} />
      <Route path="app" element={<AppLayout />}>
        <Route index element={<Navigate to="tasks" replace />} />
        <Route path="tasks" element={<TasksPage />}>
          <Route path=":taskId" element={<TaskDetail />} />
        </Route>
        <Route path="teammates" element={<TeammatesPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
