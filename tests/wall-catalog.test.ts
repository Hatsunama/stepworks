import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catalog, createGame } from '../src/games/registry.ts'

for (const [id, sport] of [['ridge-run', 'mountain biking'], ['powder-line', 'snowboarding']]) {
  test(sport + ' opens from the wall catalog with a fresh ride on each visit', () => {
    const entries = catalog.filter(game => game.id === id)
    assert.equal(entries.length, 1, 'Missing playable ' + sport + ' entry')
    assert.equal(entries[0].surface, 'wall')
    assert.equal(entries[0].group, 'sports')
    const game = createGame(id)
    assert.ok(game)
    assert.deepEqual(game.meta, entries[0])
    assert.notEqual(game, createGame(id))
    assert.ok(!catalog.some(row => row.surface === 'floor' && row.group === 'sports'))
  })
}
