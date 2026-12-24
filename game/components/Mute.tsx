import type { Campaign } from '../campaign'
import { useView } from './useView'

export function Mute({ client }: { client: Campaign }) {
  const { sound } = useView(client.shell).settings
  const wave = sound ? 'M15 8Q19 12 15 16M18 5Q25 12 18 19' : 'M16 9l6 6M16 15l6-6'
  return (
    <button
      className="icon mute"
      title="소리 전환 (M)"
      aria-label={sound ? '소리 끄기' : '소리 켜기'}
      onClick={() => client.configure('sound', !sound)}
    >
      <svg viewBox="0 0 24 24">
        <path d={'M3 9H7L12 5V19L7 15H3Z' + wave} />
      </svg>
    </button>
  )
}
