import { calculate, type Request } from './fields'

// Effect Worker protocol. The acknowledgement hands buffer ownership back to the caller.
globalThis.onmessage = ({ data }: MessageEvent<[0, Request]>) => {
  const request = data[1]
  const field = calculate(request)
  if (request.out) globalThis.postMessage([1, null])
  else globalThis.postMessage([1, field], { transfer: [field.buffer] })
}
globalThis.postMessage([0])
