// The band row leaves room for the reply-links submit button only where that
// mod sits in a folder beside this one: on the operator's Mac, not in the
// shared copy. The fs.exists hook of ./world answers for the folder.
import { expect, test } from 'claude-code/testing'

import { start, world } from './world'

const BAND = {
  plugin: 'roleplay-bookends',
  surface: 'terminal',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 60,
    scroll: { offset: 0, bodyRows: 10 }, view: {},
  },
} as const

// Random mode: `🎭 [ random ]` (13) then `a new character each prompt` (27):
// 41 cells, inside the 60 of the band.
const SHOWN = 'a new character each prompt'

test('without reply-links beside it, the row takes the whole band', async ($, on) => {
  const w = world($, on, { hasSubmitMod: false })
  await start($, w)
  const band = await $.ui.mount(BAND)
  const texts = (await band.findAll({ type: 'Text' })).map(t => t.text)
  expect(texts).toEqual(['🎭', SHOWN])
  // On one line, not wrapped under the button.
  expect(JSON.stringify(await band.drawn())).not.toContain('"paddingLeft":3')
  await band.unmount()
})