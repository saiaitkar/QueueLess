import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import Centers from './pages/Centers'
import CenterDetail from './pages/CenterDetail'
import MyTokens from './pages/MyTokens'
import StaffConsole from './pages/StaffConsole'
import AdminDashboard from './pages/admin/AdminDashboard'
import DisplayBoard from './pages/DisplayBoard'
import NotFound from './pages/NotFound'

function App() {
  return (
    <Routes>
      {/* Full-screen TV board, no navigation bar */}
      <Route path="/display/:centerId" element={<DisplayBoard />} />

      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="centers" element={<Centers />} />
        <Route path="centers/:centerId" element={<CenterDetail />} />

        <Route element={<ProtectedRoute roles={['customer']} />}>
          <Route path="my-tokens" element={<MyTokens />} />
        </Route>

        <Route element={<ProtectedRoute roles={['staff', 'admin']} />}>
          <Route path="staff" element={<StaffConsole />} />
        </Route>

        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="admin" element={<AdminDashboard />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default App
