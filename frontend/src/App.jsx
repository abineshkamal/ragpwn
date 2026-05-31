import { Routes, Route } from 'react-router-dom'
import Dashboard from './components/Dashboard'
import LabView from './components/LabView'
import Navbar from './components/Navbar'

export default function App() {
  return (
    <div className="min-h-screen bg-terminal-bg text-terminal-text">
      <Navbar />
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/lab/:labId" element={<LabView />} />
      </Routes>
    </div>
  )
}
