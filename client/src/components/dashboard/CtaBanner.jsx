import { useNavigate } from 'react-router-dom'
import Button from '../ui/Button'

export default function CtaBanner() {
  const navigate = useNavigate()
  return (
    <div
      className="relative rounded-card overflow-hidden flex items-center justify-between px-8 py-7"
      style={{ background: 'linear-gradient(135deg, #0f1330 0%, #1a1f4e 100%)' }}
    >
      <div
        className="absolute inset-0 opacity-10 bg-cover bg-center"
        style={{ backgroundImage: "url('https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800')" }}
        aria-hidden="true"
      />
      <div className="relative z-10">
        <h2 className="text-xl font-bold text-white">From Ideas to Impact Together.</h2>
        <p className="mt-1 text-sm text-white/60">Find collaborators. Work on real projects. Build your portfolio.</p>
        <Button
          variant="ghost"
          className="mt-4 bg-white text-gray-800 hover:bg-gray-100 dark:bg-white dark:text-gray-800 dark:hover:bg-gray-100"
          onClick={() => navigate('/projects')}
        >
          Explore Projects →
        </Button>
      </div>
      <div className="relative z-10 hidden lg:block" aria-hidden="true">
        <p className="font-handwritten text-2xl text-white/50 rotate-[-3deg]">Good Content</p>
        <p className="font-handwritten text-2xl text-white/50 rotate-[-3deg]">Better People</p>
      </div>
    </div>
  )
}
