import { useState } from 'react'
import { Segmented } from '../components/Controls'
import { WeightSection, WeightSheet } from './WeightScreen'
import { MeasureSection, MeasureSheet } from './MeasureSection'

/** Вкладка «Тело»: вес и обхваты в одном месте. */
export function BodyScreen() {
  const [mode, setMode] = useState<'weight' | 'measures'>('weight')
  const [addWeight, setAddWeight] = useState(false)
  const [addMeasure, setAddMeasure] = useState(false)

  return (
    <div className="screen">
      <header className="screen-head screen-head--title">
        <h1 className="screen-title">Тело</h1>
        <button
          type="button"
          className="link-btn link-btn--strong"
          onClick={() => (mode === 'weight' ? setAddWeight(true) : setAddMeasure(true))}
        >
          Добавить
        </button>
      </header>

      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { id: 'weight', label: 'Вес' },
          { id: 'measures', label: 'Обхваты' },
        ]}
        ariaLabel="Раздел тела"
      />

      {mode === 'weight' ? <WeightSection /> : <MeasureSection />}

      {addWeight ? <WeightSheet onClose={() => setAddWeight(false)} /> : null}
      {addMeasure ? <MeasureSheet entry={null} onClose={() => setAddMeasure(false)} /> : null}
    </div>
  )
}
