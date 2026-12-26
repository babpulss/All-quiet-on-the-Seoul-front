import { fieldLines, type FieldCue } from './field-lines';

declare const FIELD_RADIO_BANK: string;

// The game's existing master gain and AudioContext also control speech.
export class FieldVoices {
  private readonly bank: Promise<AudioBuffer | null>;
  private source?: AudioBufferSourceNode;
  private shout?: AudioBufferSourceNode;
  private current?: FieldCue;
  private turn = 0;

  constructor(private readonly ctx: AudioContext, private readonly output: GainNode) {
    const data = Uint8Array.from(atob(FIELD_RADIO_BANK), ch => ch.charCodeAt(0));
    this.bank = ctx.decodeAudioData(data.buffer).catch(() => null);
  }

  stop() {
    this.turn++;
    this.source?.stop();
    this.shout?.stop();
    this.source = this.shout = this.current = undefined;
  }

  async play(cue: FieldCue) {
    // A short collective grunt can sit under an order. Never queue an old
    // warning behind a more recent rescue or a restart while audio decodes.
    const grunt = cue === 'brace';
    if (grunt && this.shout) return;
    if (!grunt) {
      if (this.current === cue && cue !== 'depart') return;
      if ((cue === 'join' || cue === 'gate') && this.current && this.current !== 'join') return;
      this.source?.stop();
      this.current = cue;
      this.turn++;
    }
    const turn = this.turn;
    const bank = await this.bank;
    if (!bank || turn !== this.turn) return;
    const src = this.ctx.createBufferSource();
    src.buffer = bank;
    src.connect(this.output);
    if (grunt) this.shout = src;
    else this.source = src;
    src.onended = () => {
      src.disconnect();
      if (src === this.shout) this.shout = undefined;
      if (src === this.source) {
        this.source = undefined;
        this.current = undefined;
      }
    };
    const [, start, length] = fieldLines[cue];
    src.start(0, start / 1000, length / 1000);
  }
}
