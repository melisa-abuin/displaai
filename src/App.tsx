import { useEffect, useState } from 'react'
import { MediaSourceContext } from './source/context'
import { useConnections } from './source/connectionsContext'
import { SignIn } from './features/signin/SignIn'
import { Viewer } from './features/viewer/Viewer'
import { paths, useNavigate } from './lib/router'

function App() {
  const { source, loading } = useConnections()
  const navigate = useNavigate()
  const [sawSignIn, setSawSignIn] = useState(false)
  const isSignIn = !source && !loading
  if (isSignIn && !sawSignIn) setSawSignIn(true)

  // Signing in always lands on the gallery, whatever page was open when the session ended.
  useEffect(() => {
    if (!source || !sawSignIn) return
    setSawSignIn(false)
    navigate(paths.gallery, { replace: true })
  }, [source, sawSignIn, navigate])

  if (!source) return loading ? null : <SignIn />
  return (
    <MediaSourceContext.Provider value={source}>
      <Viewer />
    </MediaSourceContext.Provider>
  )
}

export default App
