import { expect, test } from 'bun:test'
import { CommandQueue } from './commands'

test('commands published by a listener run after the rest of the current batch', () => {
  const commands = new CommandQueue()
  const seen: string[] = []
  commands.submit(
    () => {
      seen.push('A')
      commands.submit(() => seen.push('C'))
    },
    () => seen.push('B')
  )
  expect(seen).toEqual(['A', 'B', 'C'])
})

test('a failed batch cannot replay leftover commands on the next input', () => {
  const commands = new CommandQueue()
  const seen: string[] = []
  expect(() =>
    commands.submit(
      () => {
        commands.submit(() => seen.push('late'))
        throw Error('failed')
      },
      () => seen.push('stale')
    )
  ).toThrow('failed')
  commands.submit(() => seen.push('fresh'))
  expect(seen).toEqual(['fresh'])
})
