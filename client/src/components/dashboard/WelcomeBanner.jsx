import { useNavigate } from 'react-router-dom'
import Button from '../ui/Button'

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good Morning'
  if (h < 17) return 'Good Afternoon'
  return 'Good Evening'
}

export default function WelcomeBanner({ name = 'Creator' }) {
  const navigate = useNavigate()
  return (
    <div
      className="relative rounded-card overflow-hidden min-h-[215px] flex items-center"
      style={{
        background: 'linear-gradient(135deg, #1a1f4e 0%, #2d2f7a 50%, #3a2060 100%)',
      }}
    >
      {/* Background image overlay */}
      <div
        className="absolute inset-0 opacity-20 bg-cover bg-center"
        style={{ backgroundImage: "url('https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200')" }}
        aria-hidden="true"
      />
      {/* Left gradient for text readability */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#1a1f4e]/90 via-[#1a1f4e]/60 to-transparent" aria-hidden="true" />

      {/* Content */}
      <div className="relative z-10 flex w-full items-center justify-between px-8 py-8">
        <div>
          <h1 className="text-3xl font-bold text-white">
            {getGreeting()}, {name} 👋
          </h1>
          <h2 className="mt-1 text-xl font-bold text-white/90">What are you building today?</h2>
          <p className="mt-2 text-sm italic text-white/70">"Great content is never a solo journey."</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button onClick={() => navigate('/projects/new')} className="shadow-lg">
              + Create Project
            </Button>
            <Button variant="outline" onClick={() => navigate('/discover')}
              className="border-white/40 text-white hover:bg-white/10">
              🔍 Find Collaborators
            </Button>
          </div>
        </div>

        {/* Handwritten decorative text */}
        <div className="hidden lg:flex flex-col items-end gap-1 pr-4" aria-hidden="true">
          <span className="font-handwritten text-2xl text-white/60 rotate-[-3deg]">Creators</span>
          <span className="font-handwritten text-2xl text-white/60 rotate-[-3deg]">Collaborate</span>
          <span className="font-handwritten text-2xl text-white/60 rotate-[-3deg]">Create</span>
          <span className="font-handwritten text-2xl text-white/60 rotate-[-3deg]">Grow</span>
          <div className="mt-3 text-right">
            <p className="text-[11px] text-white/50">Same Vision</p>
            <div className="mt-0.5 h-0.5 w-16 bg-primary ml-auto rounded" />
            <p className="text-[11px] text-white/50">Bigger Possibilities.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
