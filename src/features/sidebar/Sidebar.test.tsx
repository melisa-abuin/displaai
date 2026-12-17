import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  Connection,
  ConnectionsState,
  SidebarAlbum,
} from '../../interfaces'
import { ConnectionsContext } from '../../source/connectionsContext'
import { Sidebar } from './Sidebar'

vi.mock('../../drive/hooks', () => ({
  useLibraryStatus: () => ({ isLoading: false, error: null }),
}))

const folder = (id: string, name: string, photoCount = 3) => ({
  id,
  name,
  path: name,
  ownedByMe: true,
  photoCount,
  totalCount: photoCount,
})

const ALBUMS: SidebarAlbum[] = [
  { folder: folder('trips', 'Trips'), depth: 0 },
  { folder: folder('italy', 'Italy'), depth: 1 },
  { folder: folder('pets', 'Pets'), depth: 0 },
]

const connection = (overrides: Partial<Connection>): Connection => ({
  kind: 'drive',
  name: 'Google Drive',
  connected: false,
  folders: [],
  needsAccess: false,
  supported: true,
  canPickFolder: true,
  canAddPhotos: true,
  ...overrides,
})

function renderSidebar(
  props: Partial<Parameters<typeof Sidebar>[0]> = {},
  connections: Connection[] = [
    connection({ connected: true }),
    connection({ kind: 'local', name: 'This device' }),
  ],
) {
  const handlers = {
    onSelect: vi.fn(),
    onSelectView: vi.fn(),
    onModeChange: vi.fn(),
    onOpenSettings: vi.fn(),
  }
  const actions = {
    connectDrive: vi.fn(async () => {}),
    addFolder: vi.fn(async () => {}),
    addPhotos: vi.fn(async () => {}),
    reconnectFolder: vi.fn(async () => {}),
  }
  const state = {
    connections,
    source: null,
    loading: false,
    error: null,
    ...actions,
  } as unknown as ConnectionsState
  const element = (extra: Partial<Parameters<typeof Sidebar>[0]> = {}) => (
    <ConnectionsContext.Provider value={state}>
      <Sidebar
        albums={ALBUMS}
        allPhotosCount={9}
        tags={[
          { name: 'cat', count: 2 },
          { name: 'dog', count: 1 },
        ]}
        views={[{ id: 'v1', name: 'Favourites', count: 4 }]}
        isBrowseActive
        isSettingsOpen={false}
        selectedId={null}
        selectedViewId={null}
        mode="photos"
        {...handlers}
        {...props}
        {...extra}
      />
    </ConnectionsContext.Provider>
  )
  const { rerender } = render(element())
  return {
    ...handlers,
    ...actions,
    rerenderWith: (extra: Partial<Parameters<typeof Sidebar>[0]>) =>
      rerender(element(extra)),
  }
}

const openDriveSection = () =>
  userEvent.click(screen.getByRole('button', { name: 'Google Drive' }))
const openTags = () =>
  userEvent.click(screen.getByRole('button', { name: 'Tags' }))

describe('Sidebar', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'))
  afterEach(() => vi.unstubAllGlobals())

  it('starts with the folder and tag sections collapsed', () => {
    renderSidebar()
    expect(
      screen.getByRole('button', { name: 'Google Drive' }),
    ).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: 'Tags' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.queryByRole('button', { name: /Pets/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /cat/ })).toBeNull()
  })

  it('offers to open a folder in an empty This device section', async () => {
    const actions = renderSidebar()
    await userEvent.click(screen.getByRole('button', { name: 'This device' }))
    await userEvent.click(screen.getByRole('button', { name: 'Open a folder' }))
    expect(actions.addFolder).toHaveBeenCalled()
  })

  it('offers to sign in to an unconnected Google Drive section', async () => {
    const actions = renderSidebar({ albums: [] }, [
      connection({}),
      connection({ kind: 'local', name: 'This device' }),
    ])
    await userEvent.click(screen.getByRole('button', { name: 'Google Drive' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Sign in with Google' }),
    )
    expect(actions.connectDrive).toHaveBeenCalled()
  })

  it('keeps a section open after visiting the settings pages', async () => {
    const { rerenderWith } = renderSidebar()
    await openDriveSection()

    rerenderWith({ isSettingsOpen: true })
    expect(screen.queryByRole('button', { name: 'Google Drive' })).toBeNull()
    rerenderWith({ isSettingsOpen: false })

    expect(
      screen.getByRole('button', { name: 'Google Drive' }),
    ).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: /Pets/ })).toBeVisible()
  })

  it('hides the subfolders of a collapsed folder until it is expanded', async () => {
    renderSidebar()
    await openDriveSection()
    expect(screen.queryByRole('button', { name: /Italy/ })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Expand Trips' }))
    expect(screen.getByRole('button', { name: /Italy/ })).toBeVisible()

    await userEvent.click(
      screen.getByRole('button', { name: 'Collapse Trips' }),
    )
    expect(screen.queryByRole('button', { name: /Italy/ })).toBeNull()
  })

  it('opens the parents of the selected folder', async () => {
    renderSidebar({ selectedId: 'italy' })
    await openDriveSection()
    expect(screen.getByRole('button', { name: /Italy/ })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('selects folders and views', async () => {
    const handlers = renderSidebar()
    await openDriveSection()
    await userEvent.click(screen.getByRole('button', { name: /Pets/ }))
    await userEvent.click(screen.getByRole('button', { name: /All folders/ }))
    await userEvent.click(screen.getByRole('button', { name: /Favourites/ }))
    expect(handlers.onSelect).toHaveBeenNthCalledWith(1, 'pets')
    expect(handlers.onSelect).toHaveBeenNthCalledWith(2, null)
    expect(handlers.onSelectView).toHaveBeenCalledWith('v1')
  })

  it('goes to all folders when the app name is clicked', async () => {
    const handlers = renderSidebar()
    await userEvent.click(screen.getByRole('button', { name: 'Displaai' }))
    expect(handlers.onSelect).toHaveBeenCalledWith(null)
  })

  it('keeps the tag filter in the URL', async () => {
    renderSidebar()
    await openTags()
    await userEvent.click(screen.getByRole('button', { name: /cat/ }))
    expect(window.location.search).toBe('?tag=cat')

    await userEvent.click(screen.getByRole('button', { name: /dog/ }))
    expect(screen.getByRole('group', { name: 'Match' })).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(window.location.search).toBe('')
  })

  it('shows only the configuration and gallery entries on the settings pages', async () => {
    const handlers = renderSidebar({ isSettingsOpen: true })
    expect(
      screen.queryByRole('region', { name: 'Filter by tag' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Google Drive' })).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Configuration' }),
    ).toHaveAttribute('aria-current', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Gallery' }))
    expect(handlers.onSelect).toHaveBeenCalledWith(null)
  })

  describe('on a narrow screen', () => {
    beforeEach(() =>
      vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    )

    it('opens the folders in a drawer that closes after picking one', async () => {
      const handlers = renderSidebar()
      expect(screen.queryByRole('dialog')).toBeNull()

      await userEvent.click(screen.getByRole('button', { name: 'Folders' }))
      const drawer = screen.getByRole('dialog', { name: 'Folders' })
      await userEvent.click(
        within(drawer).getByRole('button', { name: 'Google Drive' }),
      )
      await userEvent.click(
        within(drawer).getByRole('button', { name: /Pets/ }),
      )

      expect(handlers.onSelect).toHaveBeenCalledWith('pets')
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('shows gallery and settings tabs on the settings pages', async () => {
      const handlers = renderSidebar({ isSettingsOpen: true })
      expect(screen.queryByRole('button', { name: 'Folders' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute(
        'aria-current',
        'page',
      )

      await userEvent.click(screen.getByRole('button', { name: 'Gallery' }))
      expect(handlers.onSelect).toHaveBeenCalledWith(null)
    })

    it('closes the drawer with Escape', async () => {
      renderSidebar()
      await userEvent.click(screen.getByRole('button', { name: 'Folders' }))
      await userEvent.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })
})
