import { useState } from 'react'
import { useRecorder } from '../lib/useRecorder.ts'
import type { Progress } from '../lib/storage.ts'
import { Icon, RecordButton } from './ui.tsx'

export function Onboarding({ progress, onDone }: { progress: Progress; onDone: (p: Progress) => void }) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState(progress.name)
  const [heard, setHeard] = useState<string | null>(null)
  const rec = useRecorder({ audio: false, record: false, countdown: 0 })

  const finish = () => onDone({ ...progress, name: name.trim(), onboarded: true })

  return (
    <div className="screen onboarding">
      <div className="onb-dots">
        {[0, 1, 2].map((k) => (
          <i key={k} className={k === step ? 'on' : ''} />
        ))}
      </div>

      {step === 0 && (
        <section className="onb">
          <p className="eyebrow">Bienvenue dans</p>
          <h1 className="logo">Eloquence</h1>
          <p className="onb-lead">Ton dojo pour parler clairement, à ton rythme, et dire exactement ce que tu penses.</p>
          <label className="field">
            <span>Comment tu t’appelles ?</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ton prénom" autoComplete="given-name" />
          </label>
          <button className="btn btn-primary btn-big" onClick={() => setStep(1)}>
            C’est parti <Icon name="arrow" />
          </button>
        </section>
      )}

      {step === 1 && (
        <section className="onb">
          <h2>Comment ça marche</h2>
          <div className="onb-cards">
            <div className="onb-card">
              <Icon name="book" size={28} />
              <b>Lecture rythmée</b>
              <span>Des scènes façon manga et K-drama. Un guide lumineux te donne le bon tempo.</span>
            </div>
            <div className="onb-card">
              <Icon name="tongue" size={28} />
              <b>Virelangues</b>
              <span>Des phrases pièges pour muscler ton articulation.</span>
            </div>
            <div className="onb-card">
              <Icon name="bulb" size={28} />
              <b>Le Pitch</b>
              <span>Organise tes idées en une minute, puis exprime-les clairement.</span>
            </div>
          </div>
          <p className="onb-note">
            <Icon name="lock" size={18} /> Tes enregistrements restent dans cet iPad. Personne d’autre ne les entend.
          </p>
          <button className="btn btn-primary btn-big" onClick={() => setStep(2)}>
            Tester mon micro <Icon name="arrow" />
          </button>
        </section>
      )}

      {step === 2 && (
        <section className="onb">
          <h2>Test du micro</h2>
          {rec.recognition ? (
            <>
              <p className="onb-lead">
                Touche le bouton et dis : <b>« Bonjour, je suis prête à m’entraîner. »</b>
              </p>
              <RecordButton
                phase={rec.phase}
                count={rec.count}
                level={rec.level}
                onStart={() => {
                  setHeard(null)
                  rec.start()
                }}
                onStop={async () => {
                  const out = await rec.stop()
                  setHeard(out?.transcript ?? '')
                }}
              />
              <p className="onb-heard">{rec.phase === 'recording' ? rec.transcript || '…' : heard}</p>
              {heard !== null && heard.trim().length > 0 && <p className="ok-msg">Parfait, je t’entends bien !</p>}
              {heard !== null && !heard.trim() && <p className="warn">Je n’ai rien entendu. Vérifie que Safari peut utiliser le micro, puis réessaie.</p>}
              {rec.error && <p className="warn">{rec.error}</p>}
            </>
          ) : (
            <p className="warn">
              Ce navigateur ne propose pas la reconnaissance vocale. Sur iPad, ouvre l’app dans <b>Safari</b> et vérifie que la Dictée est activée
              (Réglages › Général › Clavier).
            </p>
          )}
          <button className="btn btn-primary btn-big" onClick={finish} disabled={rec.phase !== 'idle'}>
            {heard?.trim() ? 'Commencer' : 'Passer'} <Icon name="arrow" />
          </button>
        </section>
      )}
    </div>
  )
}
