import { useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'

export default function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-app-bg text-center px-4">
      <p className="text-8xl font-bold text-primary/20">404</p>
      <h1 className="text-2xl font-bold text-gray-800 mt-4">Page not found</h1>
      <p className="text-gray-500 mt-2">The page you're looking for doesn't exist.</p>
      <Button className="mt-6" onClick={() => navigate('/')}>Go Home</Button>
    </div>
  )
}
