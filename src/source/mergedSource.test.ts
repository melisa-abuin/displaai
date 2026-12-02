import { describe, expect, it, vi } from 'vitest'
import type { MediaSource, SourceKind } from '../interfaces'
import { createMergedSource } from './mergedSource'

const LOCAL_ROOT = '11111111-1111-4111-8111-111111111111'

function fakeSource(kind: SourceKind, overrides: Partial<MediaSource> = {}) {
  const source: MediaSource = {
    kind,
    getCursor: vi.fn(async () => `${kind}-cursor`),
    listAll: vi.fn(async () => ({ photos: [], folders: [] })),
    listChanges: vi.fn(async () => ({
      photos: [],
      folders: [],
      removedIds: [],
      cursor: `${kind}-next`,
    })),
    isCursorInvalid: () => false,
    fetchBlob: vi.fn(async () => new Blob([kind])),
    fetchHeicTransform: vi.fn(async () => null),
    updateTags: vi.fn(async () => ({})),
    renamePhoto: vi.fn(async (_id, name) => name),
    trashPhoto: vi.fn(async () => undefined),
    uploadImage: vi.fn(async () => kind),
    getAccountLabel: vi.fn(async () => kind),
    ...overrides,
  }
  return source
}

describe('createMergedSource', () => {
  it('keeps one cursor per connection', async () => {
    const merged = createMergedSource([
      fakeSource('drive'),
      fakeSource('local'),
    ])
    expect(JSON.parse(await merged.getCursor())).toEqual({
      drive: 'drive-cursor',
      local: 'local-cursor',
    })
  })

  it('syncs Drive incrementally and lists the local folders again', async () => {
    const drive = fakeSource('drive')
    const local = fakeSource('local', {
      listChanges: vi.fn(() => Promise.reject(new Error('rescan'))),
      isCursorInvalid: () => true,
    })
    const merged = createMergedSource([drive, local])
    const changes = await merged.listChanges(
      JSON.stringify({ drive: 'd1', local: 'l1' }),
    )
    expect(drive.listChanges).toHaveBeenCalledWith('d1')
    expect(drive.listAll).not.toHaveBeenCalled()
    expect(local.listAll).toHaveBeenCalledOnce()
    expect(JSON.parse(changes.cursor)).toEqual({
      drive: 'drive-next',
      local: 'local-cursor',
    })
    expect(changes.replaced?.(`${LOCAL_ROOT}/a.jpg`)).toBe(true)
    expect(changes.replaced?.('1AbCdEf')).toBe(false)
  })

  it('drops what a connection that is gone left behind', async () => {
    const merged = createMergedSource([fakeSource('local')])
    const changes = await merged.listChanges(
      JSON.stringify({ drive: 'd1', local: 'l1' }),
    )
    expect(changes.replaced?.('1AbCdEf')).toBe(true)
    expect(JSON.parse(changes.cursor)).not.toHaveProperty('drive')
  })

  it('treats a cursor of a single source as invalid', () => {
    const merged = createMergedSource([fakeSource('drive')])
    return merged.listChanges('plain-drive-token').then(
      () => expect.unreachable(),
      (error: unknown) => expect(merged.isCursorInvalid(error)).toBe(true),
    )
  })

  it('sends each photo to the connection it lives in', async () => {
    const drive = fakeSource('drive')
    const local = fakeSource('local')
    const merged = createMergedSource([drive, local])
    await merged.trashPhoto('1AbCdEf')
    await merged.trashPhoto(`${LOCAL_ROOT}/a.jpg`)
    expect(drive.trashPhoto).toHaveBeenCalledWith('1AbCdEf')
    expect(local.trashPhoto).toHaveBeenCalledWith(`${LOCAL_ROOT}/a.jpg`)
    await expect(
      merged.uploadImage({ name: 'x.jpg', blob: new Blob() }),
    ).resolves.toBe('drive')
    await expect(
      merged.uploadImage({
        name: 'x.jpg',
        blob: new Blob(),
        parentId: LOCAL_ROOT,
      }),
    ).resolves.toBe('local')
  })

  it('joins the labels of the connections', async () => {
    const merged = createMergedSource([
      fakeSource('drive'),
      fakeSource('local'),
    ])
    await expect(merged.getAccountLabel()).resolves.toBe('drive · local')
  })
})
