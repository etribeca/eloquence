import { useCallback, useEffect, useState } from 'react'
import { loadProgress, saveProgress, type Progress } from './lib/storage.ts'
import { TEXTS } from './data/texts.ts'
import { Home, Library, type Screen } from './components/Home.tsx'
import { Onboarding } from './components/Onboarding.tsx'
import { Reading } from './components/Reading.tsx'
import { Twisters } from './components/Twisters.tsx'
import { Pitch } from './components/Pitch.tsx'
import { Vario } from './components/Vario.tsx'
import { Mirror } from './components/Mirror.tsx'
import { Dubbing } from './components/Dubbing.tsx'
import { Minute } from './components/Minute.tsx'
import { Taboo } from './components/Taboo.tsx'
import { Emotions } from './components/Emotions.tsx'
import { ProgressScreen } from './components/ProgressScreen.tsx'
import { Settings } from './components/Settings.tsx'

export function App() {
  const [progress, setProgress] = useState<Progress>(() => loadProgress())
  const [screen, setScreen] = useState<Screen>(() => (progress.onboarded ? { name: 'home' } : { name: 'onboarding' }))

  const update = useCallback((p: Progress) => {
    setProgress(p)
    saveProgress(p)
  }, [])

  const go = useCallback((s: Screen) => {
    setScreen(s)
    window.scrollTo({ top: 0 })
  }, [])
  const home = () => go({ name: 'home' })

  useEffect(() => {
    document.title = 'Eloquence'
  }, [])

  switch (screen.name) {
    case 'onboarding':
      return <Onboarding progress={progress} onDone={(p) => { update(p); home() }} />
    case 'library':
      return <Library progress={progress} go={go} />
    case 'reading': {
      const sorted = [...TEXTS].sort((a, b) => a.level - b.level)
      const idx = sorted.findIndex((t) => t.id === screen.id)
      const next = sorted[idx + 1]?.id ?? null
      return (
        <Reading
          key={screen.id}
          textId={screen.id}
          progress={progress}
          onProgress={update}
          onBack={() => go({ name: 'library' })}
          onNext={(id) => go({ name: 'reading', id })}
          nextId={next}
        />
      )
    }
    case 'twisters':
      return <Twisters progress={progress} onProgress={update} onBack={home} />
    case 'pitch':
      return <Pitch key="pitch" progress={progress} onProgress={update} onBack={home} />
    case 'trailer':
      return <Pitch key="trailer" variant="trailer" progress={progress} onProgress={update} onBack={home} />
    case 'vario':
      return <Vario progress={progress} onProgress={update} onBack={home} />
    case 'mirror':
      return <Mirror progress={progress} onProgress={update} onBack={home} />
    case 'dub':
      return <Dubbing progress={progress} onProgress={update} onBack={home} />
    case 'minute':
      return <Minute progress={progress} onProgress={update} onBack={home} />
    case 'taboo':
      return <Taboo progress={progress} onProgress={update} onBack={home} />
    case 'emotions':
      return <Emotions progress={progress} onProgress={update} onBack={home} />
    case 'progress':
      return <ProgressScreen progress={progress} onBack={home} />
    case 'settings':
      return <Settings progress={progress} onProgress={update} onBack={home} />
    default:
      return <Home progress={progress} go={go} />
  }
}
