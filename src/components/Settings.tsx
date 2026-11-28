import { useState } from 'react'
import { emptyProgress, saveProgress, type Progress, type Settings as S } from '../lib/storage.ts'
import { TopBar } from './ui.tsx'

const SPEED_LABEL = (w: number) => (w <= 125 ? 'Posé' : w <= 150 ? 'Naturel' : 'Dynamique')

export function Settings({ progress, onProgress, onBack }: { progress: Progress; onProgress: (p: Progress) => void; onBack: () => void }) {
  const [confirm, setConfirm] = useState(false)
  const s = progress.settings
  const set = (patch: Partial<S>) => onProgress({ ...progress, settings: { ...s, ...patch } })

  return (
    <div className="screen settings">
      <TopBar onBack={onBack} title="Réglages" />
      <div className="card form">
        <label className="field">
          <span>Prénom</span>
          <input value={progress.name} onChange={(e) => onProgress({ ...progress, name: e.target.value })} placeholder="Ton prénom" />
        </label>

        <label className="field">
          <span>
            Débit cible : <b>{s.targetWpm} mots/min</b> · {SPEED_LABEL(s.targetWpm)}
          </span>
          <input type="range" min={110} max={170} step={5} value={s.targetWpm} onChange={(e) => set({ targetWpm: Number(e.target.value) })} />
          <small>Un débit agréable à écouter tourne autour de 130 à 150 mots par minute en lecture à voix haute.</small>
        </label>

        <label className="toggle-row">
          <span>
            <b>Guide lumineux</b>
            <small>Les mots s’allument au rythme cible.</small>
          </span>
          <input type="checkbox" checked={s.showPacer} onChange={(e) => set({ showPacer: e.target.checked })} />
          <span className="toggle-ui" />
        </label>
        <label className="toggle-row">
          <span>
            <b>Analyse des pauses</b>
            <small>Mesure les silences avec le micro. Désactive-la si la dictée se coupe.</small>
          </span>
          <input type="checkbox" checked={s.audioAnalysis} onChange={(e) => set({ audioAnalysis: e.target.checked })} />
          <span className="toggle-ui" />
        </label>
        <label className="toggle-row">
          <span>
            <b>Réécoute</b>
            <small>Garde l’enregistrement le temps de l’écran de résultats, puis l’oublie.</small>
          </span>
          <input type="checkbox" checked={s.keepRecording} onChange={(e) => set({ keepRecording: e.target.checked })} />
          <span className="toggle-ui" />
        </label>
      </div>

      <div className="card prose">
        <h3>Confidentialité</h3>
        <p>
          Ta progression est enregistrée uniquement dans cet iPad. Les enregistrements audio ne sont jamais sauvegardés : ils disparaissent quand tu
          quittes l’écran de résultats.
        </p>
        <p>
          La transcription utilise la dictée intégrée à l’iPad (celle du clavier). Selon le modèle d’iPad, elle fonctionne directement sur
          l’appareil ou passe par les serveurs d’Apple, comme quand tu dictes un message.
        </p>
      </div>

      <div className="card">
        {confirm ? (
          <div className="danger-row">
            <span>Effacer toute ta progression ? C’est définitif.</span>
            <button className="btn btn-small btn-ghost" onClick={() => setConfirm(false)}>Annuler</button>
            <button
              className="btn btn-small btn-danger"
              onClick={() => {
                const fresh = { ...emptyProgress(), name: progress.name, onboarded: true }
                saveProgress(fresh)
                onProgress(fresh)
                setConfirm(false)
              }}
            >
              Tout effacer
            </button>
          </div>
        ) : (
          <button className="btn btn-small btn-ghost" onClick={() => setConfirm(true)}>Remettre la progression à zéro</button>
        )}
      </div>
    </div>
  )
}
