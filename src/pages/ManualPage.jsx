import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Pagina } from '../components/ui/Pagina'
import Manual from '../manual/Manual'

/* El manual como página pública (/manual y /manual/:tema): sin sesión se ve
   entero; con sesión de jugador, la portada no muestra los temas del DM. */
export default function ManualPage() {
  const { tema = null } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const rol = user?.role === 'master' ? 'dm' : user ? 'trainer' : null
  return (
    <Pagina>
      <div className="w-full max-w-3xl mx-auto">
        <Manual temaId={tema} rol={rol} onIr={(id) => navigate(id ? `/manual/${id}` : '/manual')} />
      </div>
    </Pagina>
  )
}
