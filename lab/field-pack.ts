import { join } from 'node:path';

// Embed the bank in each standalone HTML file, including file:// play.
export async function fieldVoiceDefines() {
  const data = await Bun.file(join(import.meta.dir, 'field-radio.mp3')).arrayBuffer();
  return { FIELD_RADIO_BANK: JSON.stringify(Buffer.from(data).toString('base64')) };
}
