import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { DEFAULT_FACTOR_TEMPLATE } from '@/components/regionen/pageRegionSlug/modes/spaceFinder/factors/spaceFinderDefaults'
import db from '@/server/db.server'
import { buildMcpServer } from '@/server/mcp/buildMcpServer'
import { isIntegrationDbAvailable } from '../../../test/integrationDb'

const integrationDb = await isIntegrationDbAvailable()

const ADMIN_USER_ID = 'vitest-mcp-admin'
const CATEGORY_GROUP = 'vitest-mcp-group'
const CONTRACT_SLUG = 'vitest-mcp-contract'
const PRIVATE_BACKGROUND_SLUG = 'vitest-mcp-private-background'
const REGION_SLUG = 'vitest-mcp-region'
const SECOND_REGION_SLUG = 'vitest-mcp-region-2'
const OTHER_USER_ID = 'vitest-mcp-other'
const UPLOAD_SLUG = 'vitest-mcp-upload'
const QA_MAP_TABLE = 'public.vitest_mcp_qa'
const QA_AREA_TABLE = 'data.vitest_mcp_qa_cells'
const SECOND_UPLOAD_SLUG = 'vitest-mcp-upload-2'

async function connectClient() {
  const server = buildMcpServer({
    auth: { tokenId: 'vitest-mcp-token', createdById: ADMIN_USER_ID, changeSource: 'API' },
    request: new Request('http://localhost/mcp', { method: 'POST' }),
  })
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await server.connect(serverTransport)
  const client = new Client({ name: 'vitest', version: '1.0.0' })
  await client.connect(clientTransport)
  return client
}

async function callTool(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args })
  const [content] = result.content as { type: 'text'; text: string }[]
  const text = content?.text ?? ''
  return {
    isError: result.isError === true,
    text,
    json: () => JSON.parse(text) as Record<string, unknown>,
  }
}

async function cleanup() {
  const inRegion = { regions: { some: { slug: REGION_SLUG } } }
  await db.note.deleteMany({ where: { folder: inRegion } })
  await db.noteFolder.deleteMany({ where: inRegion })
  await db.reviewList.deleteMany({ where: inRegion })
  await db.spaceFinderArea.deleteMany({ where: { region: { slug: REGION_SLUG } } })
  const inQaRegion = { region: { slug: REGION_SLUG } }
  await db.qaEvaluation.deleteMany({ where: { config: inQaRegion } })
  await db.qaConfig.deleteMany({ where: inQaRegion })
  for (const table of [QA_AREA_TABLE, `${QA_MAP_TABLE}_indicators`, QA_MAP_TABLE]) {
    await db.$executeRawUnsafe(`DROP TABLE IF EXISTS ${table}`)
  }
  await db.mapDatasetUpload.deleteMany({
    where: { slug: { in: [UPLOAD_SLUG, SECOND_UPLOAD_SLUG] } },
  })
  await db.mapDatasetCategory.deleteMany({ where: { groupKey: CATEGORY_GROUP } })
  await db.region.deleteMany({ where: { slug: { in: [REGION_SLUG, SECOND_REGION_SLUG] } } })
  await db.regionContract.deleteMany({ where: { slug: CONTRACT_SLUG } })
  await db.privateBackgroundSource.deleteMany({ where: { slug: PRIVATE_BACKGROUND_SLUG } })
  await db.user.deleteMany({ where: { id: { in: [ADMIN_USER_ID, OTHER_USER_ID] } } })
}

describe.skipIf(!integrationDb)('admin MCP tools (integration)', () => {
  let client: Client

  beforeAll(async () => {
    await cleanup()
    await db.user.create({
      data: {
        id: ADMIN_USER_ID,
        email: 'vitest-mcp-admin@users.openstreetmap.invalid',
        osmId: 1_900_000_010,
        osmName: 'vitest-mcp-admin',
        role: 'ADMIN',
      },
    })
    await db.user.create({
      data: {
        id: OTHER_USER_ID,
        email: 'vitest-mcp-other@users.openstreetmap.invalid',
        osmId: 1_900_000_011,
        osmName: 'vitest-mcp-other',
        role: 'USER',
      },
    })
    for (const slug of [REGION_SLUG, SECOND_REGION_SLUG]) {
      await db.region.create({
        data: {
          slug,
          name: slug,
          fullName: slug,
          categoryAssignments: { create: { categoryId: 'poi', sortOrder: 0 } },
        },
      })
    }
    client = await connectClient()
  })

  afterAll(async () => {
    await client?.close()
    await cleanup()
  })

  test('map_dataset_categories_* round-trip', async () => {
    const created = await callTool(client, 'map_dataset_categories_create', {
      groupKey: CATEGORY_GROUP,
      categoryKey: 'first',
      sortOrder: 1,
      title: 'First',
    })
    expect(created.isError).toBe(false)
    expect(created.json()).toMatchObject({ key: `${CATEGORY_GROUP}/first`, subtitle: null })

    const invalid = await callTool(client, 'map_dataset_categories_create', {
      groupKey: CATEGORY_GROUP,
      categoryKey: 'a/b',
      sortOrder: 1,
      title: 'Invalid',
    })
    expect(invalid.isError).toBe(true)

    const list = await callTool(client, 'map_dataset_categories_list')
    expect(list.text).toContain(`${CATEGORY_GROUP}/first`)

    const updated = await callTool(client, 'map_dataset_categories_update', {
      key: `${CATEGORY_GROUP}/first`,
      groupKey: CATEGORY_GROUP,
      categoryKey: 'renamed',
      sortOrder: 2,
      title: 'Renamed',
      subtitle: 'Sub',
    })
    expect(updated.json()).toMatchObject({ key: `${CATEGORY_GROUP}/renamed`, subtitle: 'Sub' })

    const got = await callTool(client, 'map_dataset_categories_get', {
      key: `${CATEGORY_GROUP}/renamed`,
    })
    expect(got.json()).toMatchObject({ title: 'Renamed', sortOrder: 2 })

    const deleted = await callTool(client, 'map_dataset_categories_delete', {
      key: `${CATEGORY_GROUP}/renamed`,
    })
    expect(deleted.isError).toBe(false)

    const missing = await callTool(client, 'map_dataset_categories_get', {
      key: `${CATEGORY_GROUP}/renamed`,
    })
    expect(missing.isError).toBe(true)

    const audit = await db.auditLog.findFirst({
      where: { model: 'MapDatasetCategory', userId: ADMIN_USER_ID },
      orderBy: { createdAt: 'desc' },
    })
    expect(audit).not.toBeNull()
  })

  test('map_dataset_uploads_* list, get, remove region, delete', async () => {
    const categoryKey = `${CATEGORY_GROUP}/uploads`
    const config = {
      pretitle: 'Vitest',
      title: 'view',
      subtitle: 'MCP',
      categoryKey,
      layers: [{ id: 'vitest-layer', type: 'line' }],
      inspector: { enabled: false },
    }
    const uploadData = {
      configs: [config],
      mapRenderFormat: 'geojson' as const,
      mapRenderUrl: 'https://example.com/vitest.geojson',
      githubUrl: 'https://example.com/vitest',
      dataUpdatedNote: '2026-01-01',
    }
    await db.mapDatasetUpload.create({
      data: {
        ...uploadData,
        slug: UPLOAD_SLUG,
        regions: { connect: [{ slug: REGION_SLUG }, { slug: SECOND_REGION_SLUG }] },
        layerConfigs: { create: [config] },
      },
    })
    await db.mapDatasetUpload.create({
      data: {
        ...uploadData,
        slug: SECOND_UPLOAD_SLUG,
        configs: [{ ...config, categoryKey: null }],
        regions: { connect: [{ slug: SECOND_REGION_SLUG }] },
        layerConfigs: { create: [{ ...config, categoryKey: null }] },
      },
    })

    const slugsOf = (result: Awaited<ReturnType<typeof callTool>>) =>
      (JSON.parse(result.text) as { slug: string }[]).map((upload) => upload.slug)

    const list = await callTool(client, 'map_dataset_uploads_list')
    expect(slugsOf(list)).toEqual(expect.arrayContaining([UPLOAD_SLUG, SECOND_UPLOAD_SLUG]))
    expect(JSON.parse(list.text)).toContainEqual({
      slug: UPLOAD_SLUG,
      public: false,
      createdBy: 'SCRIPT',
      updatedAt: expect.any(String),
      dataUpdatedNote: '2026-01-01',
      regionSlugs: [REGION_SLUG, SECOND_REGION_SLUG],
      configs: [
        {
          pretitle: 'Vitest',
          title: 'view',
          subtitle: 'MCP',
          fullName: 'Vitest – view (MCP)',
          categoryKey,
        },
      ],
    })

    const byRegion = await callTool(client, 'map_dataset_uploads_list', {
      regionSlug: REGION_SLUG,
    })
    expect(slugsOf(byRegion)).toEqual([UPLOAD_SLUG])
    const byCategory = await callTool(client, 'map_dataset_uploads_list', { categoryKey })
    expect(slugsOf(byCategory)).toEqual([UPLOAD_SLUG])

    const got = await callTool(client, 'map_dataset_uploads_get', { slug: UPLOAD_SLUG })
    expect(got.json()).toMatchObject({
      slug: UPLOAD_SLUG,
      configs: [config],
      regionSlugs: [REGION_SLUG, SECOND_REGION_SLUG],
    })
    const missing = await callTool(client, 'map_dataset_uploads_get', { slug: 'vitest-mcp-nope' })
    expect(missing.text).toBe('Error: Map dataset upload not found: vitest-mcp-nope')

    const unlinked = await callTool(client, 'map_dataset_uploads_remove_region', {
      uploadSlug: UPLOAD_SLUG,
      regionSlug: REGION_SLUG,
    })
    expect(unlinked.json()).toEqual({ slug: UPLOAD_SLUG, regionSlugs: [SECOND_REGION_SLUG] })
    const unlinkedAudit = await db.auditLog.findFirst({
      where: { model: 'MapDatasetUpload', userId: ADMIN_USER_ID },
      orderBy: { createdAt: 'desc' },
    })
    expect(unlinkedAudit).toMatchObject({
      action: 'UPDATE',
      recordId: String(got.json().id),
      oldData: { regionSlugs: [REGION_SLUG, SECOND_REGION_SLUG] },
      newData: { regionSlugs: [SECOND_REGION_SLUG] },
      metadata: { changeSource: 'API' },
    })

    const unlinkedAgain = await callTool(client, 'map_dataset_uploads_remove_region', {
      uploadSlug: UPLOAD_SLUG,
      regionSlug: REGION_SLUG,
    })
    expect(unlinkedAgain.isError).toBe(true)
    expect(unlinkedAgain.text).toContain('is not linked to region')
    const unlinkUnknown = await callTool(client, 'map_dataset_uploads_remove_region', {
      uploadSlug: 'vitest-mcp-nope',
      regionSlug: REGION_SLUG,
    })
    expect(unlinkUnknown.text).toBe('Error: Map dataset upload not found: vitest-mcp-nope')

    const deleted = await callTool(client, 'map_dataset_uploads_delete', { slug: UPLOAD_SLUG })
    expect(deleted.isError).toBe(false)
    expect(deleted.json()).toMatchObject({
      slug: UPLOAD_SLUG,
      configs: [config],
      regionSlugs: [SECOND_REGION_SLUG],
    })
    expect(await db.mapDatasetUpload.findUnique({ where: { slug: UPLOAD_SLUG } })).toBeNull()
    expect(await db.mapDatasetUpload.count({ where: { slug: SECOND_UPLOAD_SLUG } })).toBe(1)
    expect(await db.region.count({ where: { slug: SECOND_REGION_SLUG } })).toBe(1)
    const deletedAudit = await db.auditLog.findMany({
      where: { model: 'MapDatasetUpload', recordId: String(got.json().id), userId: ADMIN_USER_ID },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 2,
    })
    // The DELETE row has columns only, so the dropped region links get their own row.
    expect(deletedAudit).toMatchObject([
      {
        action: 'UPDATE',
        oldData: { regionSlugs: [SECOND_REGION_SLUG] },
        newData: { regionSlugs: [] },
        metadata: { changeSource: 'API' },
      },
      { action: 'DELETE', metadata: { changeSource: 'API' } },
    ])

    const deletedAgain = await callTool(client, 'map_dataset_uploads_delete', {
      slug: UPLOAD_SLUG,
    })
    expect(deletedAgain.isError).toBe(true)
    expect(deletedAgain.text).toBe(`Error: Map dataset upload not found: ${UPLOAD_SLUG}`)
  })

  test('region_contracts_* round-trip', async () => {
    const created = await callTool(client, 'region_contracts_create', {
      slug: CONTRACT_SLUG,
      name: 'Vitest MCP contract',
      status: 'ACTIVE',
      regionSlugs: [REGION_SLUG],
    })
    expect(created.isError).toBe(false)
    expect(created.json()).toMatchObject({ slug: CONTRACT_SLUG, regionSlugs: [REGION_SLUG] })

    const list = await callTool(client, 'region_contracts_list')
    expect(list.text).toContain(CONTRACT_SLUG)

    const blockedDelete = await callTool(client, 'region_contracts_delete', {
      slug: CONTRACT_SLUG,
    })
    expect(blockedDelete.isError).toBe(true)

    const updated = await callTool(client, 'region_contracts_update', {
      slug: CONTRACT_SLUG,
      name: 'Vitest MCP contract renamed',
      status: 'ACTIVE',
      regionSlugs: [],
    })
    expect(updated.json()).toMatchObject({ name: 'Vitest MCP contract renamed', regionSlugs: [] })

    const got = await callTool(client, 'region_contracts_get', { slug: CONTRACT_SLUG })
    expect(got.json()).toMatchObject({ regionCount: 0 })

    const deleted = await callTool(client, 'region_contracts_delete', { slug: CONTRACT_SLUG })
    expect(deleted.isError).toBe(false)
  })

  test('private_backgrounds_* round-trip never returns or audits the tile URL', async () => {
    const tilesUrl = 'https://tiles.example.com/{z}/{x}/{y}.jpg?token=VITEST_SECRET'
    const created = await callTool(client, 'private_backgrounds_create', {
      slug: PRIVATE_BACKGROUND_SLUG,
      name: 'Vitest MCP background',
      tilesUrl,
      regionSlugs: [REGION_SLUG],
    })
    expect(created.isError).toBe(false)
    expect(created.json()).toMatchObject({ tileSize: 256, regionSlugs: [REGION_SLUG] })

    const invalid = await callTool(client, 'private_backgrounds_create', {
      slug: `${PRIVATE_BACKGROUND_SLUG}-2`,
      name: 'No placeholders',
      tilesUrl: 'https://tiles.example.com/tile.jpg',
    })
    expect(invalid.isError).toBe(true)
    const zooms = await callTool(client, 'private_backgrounds_update', {
      slug: PRIVATE_BACKGROUND_SLUG,
      name: 'Zooms',
      minzoom: 18,
      maxzoom: 10,
    })
    expect(zooms.isError).toBe(true)

    // Without tilesUrl the stored URL stays; everything else is replaced.
    const updated = await callTool(client, 'private_backgrounds_update', {
      slug: PRIVATE_BACKGROUND_SLUG,
      name: 'Vitest MCP background renamed',
      maxzoom: 21,
      regionSlugs: [],
    })
    expect(updated.json()).toMatchObject({
      name: 'Vitest MCP background renamed',
      regionSlugs: [],
    })
    const stored = await db.privateBackgroundSource.findUniqueOrThrow({
      where: { slug: PRIVATE_BACKGROUND_SLUG },
    })
    expect(stored).toMatchObject({ tilesUrl, maxzoom: 21 })

    // Rotating the token shows up in the audit log as a changed marker, never as the URL.
    await callTool(client, 'private_backgrounds_update', {
      slug: PRIVATE_BACKGROUND_SLUG,
      name: 'Vitest MCP background renamed',
      tilesUrl: `${tilesUrl}_ROTATED`,
    })
    const rotated = await db.privateBackgroundSource.findUniqueOrThrow({
      where: { slug: PRIVATE_BACKGROUND_SLUG },
    })
    expect(rotated.tilesUrlChangedAt.getTime()).toBeGreaterThan(stored.tilesUrlChangedAt.getTime())

    const list = await callTool(client, 'private_backgrounds_list')
    expect(list.text).toContain(PRIVATE_BACKGROUND_SLUG)
    const audit = await db.auditLog.findMany({
      where: { model: 'PrivateBackgroundSource', recordId: String(stored.id) },
    })
    expect(audit.length).toBeGreaterThan(0)
    // Unlinking the region is recorded: the regions decide who may load the tiles.
    const regionLinkRows = audit.filter((row) =>
      JSON.stringify(row.newData).includes('regionSlugs'),
    )
    expect(regionLinkRows.map((row) => row.newData)).toEqual(
      expect.arrayContaining([{ regionSlugs: [REGION_SLUG] }, { regionSlugs: [] }]),
    )
    expect(regionLinkRows).toHaveLength(2)
    expect([created.text, updated.text, list.text, JSON.stringify(audit)].join()).not.toContain(
      'VITEST_SECRET',
    )

    const deleted = await callTool(client, 'private_backgrounds_delete', {
      slug: PRIVATE_BACKGROUND_SLUG,
    })
    expect(deleted.isError).toBe(false)
  })

  test('note_folders_* / notes_* / note_comments_* round-trip', async () => {
    const folder = await callTool(client, 'note_folders_create', {
      regionSlug: REGION_SLUG,
      name: 'MCP folder',
    })
    expect(folder.isError).toBe(false)
    const folderId = folder.json().id as number

    const linked = await callTool(client, 'note_folders_update', {
      id: folderId,
      name: 'MCP folder renamed',
      regionSlugs: [REGION_SLUG, SECOND_REGION_SLUG],
    })
    expect(linked.isError).toBe(false)
    const inSecondRegion = await callTool(client, 'note_folders_list', {
      regionSlug: SECOND_REGION_SLUG,
    })
    expect(JSON.parse(inSecondRegion.text)).toEqual([
      expect.objectContaining({ id: folderId, name: 'MCP folder renamed' }),
    ])
    const sharedDelete = await callTool(client, 'note_folders_delete', {
      regionSlug: REGION_SLUG,
      id: folderId,
    })
    expect(sharedDelete.text).toContain('mehreren Regionen')
    expect(sharedDelete.text).toContain('Unlink the other regions with note_folders_update')

    const unknownRegion = await callTool(client, 'note_folders_update', {
      id: folderId,
      name: 'MCP folder renamed',
      regionSlugs: ['vitest-mcp-missing'],
    })
    expect(unknownRegion.isError).toBe(true)
    expect(unknownRegion.text).toMatch(
      /^Error: An operation failed because .* check that the id and every region slug exist/,
    )
    const unlinked = await callTool(client, 'note_folders_update', {
      id: folderId,
      name: 'MCP folder renamed',
      regionSlugs: [REGION_SLUG],
    })
    expect(unlinked.json()).toMatchObject({ id: folderId, regionSlugs: [REGION_SLUG] })

    const created = await callTool(client, 'notes_create', {
      regionSlug: REGION_SLUG,
      folderId,
      subject: 'MCP note',
      body: 'Body',
      latitude: 52.5,
      longitude: 13.4,
    })
    expect(created.isError).toBe(false)
    const noteId = created.json().id as number

    const audit = await db.auditLog.findFirst({
      where: { model: 'Note', recordId: String(noteId) },
    })
    expect(audit).toMatchObject({
      userId: ADMIN_USER_ID,
      metadata: { changeSource: 'API', adminTokenId: 'vitest-mcp-token' },
    })

    const comment = await callTool(client, 'note_comments_create', {
      regionSlug: REGION_SLUG,
      noteId,
      body: 'Comment',
    })
    const commentId = comment.json().id as number
    const editedComment = await callTool(client, 'note_comments_update', {
      regionSlug: REGION_SLUG,
      commentId,
      body: 'Comment edited',
    })
    expect(editedComment.isError).toBe(false)

    const updated = await callTool(client, 'notes_update', {
      regionSlug: REGION_SLUG,
      noteId,
      subject: 'MCP note edited',
      body: 'Body edited',
      resolved: true,
    })
    expect(updated.isError).toBe(false)

    const got = await callTool(client, 'notes_get', { regionSlug: REGION_SLUG, noteId })
    expect(got.json()).toMatchObject({
      subject: 'MCP note edited',
      noteComments: [{ body: 'Comment edited' }],
    })
    expect(got.json().resolvedAt).not.toBeNull()

    const closed = await callTool(client, 'notes_list', {
      regionSlug: REGION_SLUG,
      folderId,
      status: 'closed',
    })
    expect(closed.text).toContain('MCP note edited')
    const open = await callTool(client, 'notes_list', {
      regionSlug: REGION_SLUG,
      folderId,
      status: 'open',
    })
    expect(open.text).not.toContain('MCP note edited')

    const blockedFolderDelete = await callTool(client, 'note_folders_delete', {
      regionSlug: REGION_SLUG,
      id: folderId,
    })
    expect(blockedFolderDelete.text).toContain('Nur leere Ordner')
    expect(blockedFolderDelete.text).toContain('notes_move')

    const second = await callTool(client, 'note_folders_create', {
      regionSlug: REGION_SLUG,
      name: 'MCP second folder',
    })
    const secondFolderId = second.json().id as number
    const moved = await callTool(client, 'notes_move', {
      regionSlug: REGION_SLUG,
      noteId,
      folderId: secondFolderId,
    })
    expect(moved.json()).toMatchObject({ folderId: secondFolderId })

    const folders = await callTool(client, 'note_folders_list', { regionSlug: REGION_SLUG })
    expect(JSON.parse(folders.text)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: folderId, noteCount: 0 }),
        expect.objectContaining({ id: secondFolderId, noteCount: 1 }),
      ]),
    )

    const deletedComment = await callTool(client, 'note_comments_delete', {
      regionSlug: REGION_SLUG,
      commentId,
    })
    expect(deletedComment.isError).toBe(false)
    const deletedNote = await callTool(client, 'notes_delete', { regionSlug: REGION_SLUG, noteId })
    expect(deletedNote.isError).toBe(false)
    for (const id of [folderId, secondFolderId]) {
      const deleted = await callTool(client, 'note_folders_delete', {
        regionSlug: REGION_SLUG,
        id,
      })
      expect(deleted.isError).toBe(false)
    }
  })

  test('notes of another author: resolve works, edit and delete are rejected', async () => {
    const folder = await db.noteFolder.create({
      data: { name: 'MCP foreign', regions: { connect: { slug: REGION_SLUG } } },
    })
    const note = await db.note.create({
      data: {
        folderId: folder.id,
        userId: OTHER_USER_ID,
        subject: 'Foreign',
        latitude: 52.5,
        longitude: 13.4,
      },
    })
    const target = { regionSlug: REGION_SLUG, noteId: note.id }

    const resolved = await callTool(client, 'notes_set_resolved', { ...target, resolved: true })
    expect(resolved.isError).toBe(false)

    const edited = await callTool(client, 'notes_update', {
      ...target,
      subject: 'Hijacked',
      body: '',
      resolved: false,
    })
    expect(edited.isError).toBe(true)
    expect(edited.text).toContain('Not allowed: Only the author can update this note')
    expect(edited.text).toContain('admins get no bypass')
    const deleted = await callTool(client, 'notes_delete', target)
    expect(deleted.text).toContain('Not allowed: Only the author can delete this note')
    expect(await db.note.count({ where: { id: note.id, subject: 'Foreign' } })).toBe(1)

    const wrongRegion = { ...target, regionSlug: SECOND_REGION_SLUG }
    const getWrongRegion = await callTool(client, 'notes_get', wrongRegion)
    expect(getWrongRegion.text).toContain('Not allowed: Note does not belong to this region')
    const deleteWrongRegion = await callTool(client, 'notes_delete', wrongRegion)
    expect(deleteWrongRegion.text).toBe(
      'Error: Not found in this region (check the id and regionSlug)',
    )
  })

  test('review_lists_* / review_entries_* / review_entry_comments_* round-trip', async () => {
    const list = await callTool(client, 'review_lists_create', {
      regionSlug: REGION_SLUG,
      name: 'MCP list',
    })
    expect(list.isError).toBe(false)
    const listId = list.json().id as number

    const linked = await callTool(client, 'review_lists_update', {
      id: listId,
      name: 'MCP list renamed',
      regionSlugs: [REGION_SLUG, SECOND_REGION_SLUG],
    })
    expect(linked.json()).toMatchObject({ name: 'MCP list renamed' })
    const inSecondRegion = await callTool(client, 'review_lists_list', {
      regionSlug: SECOND_REGION_SLUG,
    })
    expect(JSON.parse(inSecondRegion.text)).toEqual([
      expect.objectContaining({ id: listId, name: 'MCP list renamed' }),
    ])
    await callTool(client, 'review_lists_update', {
      id: listId,
      name: 'MCP list renamed',
      regionSlugs: [REGION_SLUG],
    })

    const invalid = await callTool(client, 'review_entries_create', {
      regionSlug: REGION_SLUG,
      listId,
      geometry: { type: 'GeometryCollection', coordinates: [] },
    })
    expect(invalid.isError).toBe(true)

    const created = await callTool(client, 'review_entries_create', {
      regionSlug: REGION_SLUG,
      listId,
      geometry: { type: 'Point', coordinates: [13.4, 52.5] },
      properties: { name: 'Spot' },
    })
    expect(created.isError).toBe(false)
    const entryId = created.json().id as number

    const updated = await callTool(client, 'review_entries_update', {
      regionSlug: REGION_SLUG,
      entryId,
      status: 'PROBLEM',
    })
    expect(updated.json()).toMatchObject({ id: entryId, status: 'PROBLEM' })

    const comment = await callTool(client, 'review_entry_comments_create', {
      regionSlug: REGION_SLUG,
      entryId,
      body: 'Comment',
    })
    const editedComment = await callTool(client, 'review_entry_comments_update', {
      regionSlug: REGION_SLUG,
      commentId: comment.json().id,
      body: 'Comment edited',
    })
    expect(editedComment.isError).toBe(false)

    const got = await callTool(client, 'review_entries_get', { regionSlug: REGION_SLUG, entryId })
    expect(got.json()).toMatchObject({
      status: 'PROBLEM',
      properties: { name: 'Spot' },
      comments: [{ body: 'Comment edited' }],
    })

    const entries = await callTool(client, 'review_entries_list', {
      regionSlug: REGION_SLUG,
      listId,
    })
    expect(entries.json()).toMatchObject({
      featureCollection: {
        features: [{ geometry: { type: 'Point' }, properties: { id: entryId, commentCount: 1 } }],
      },
    })

    const blockedListDelete = await callTool(client, 'review_lists_delete', {
      regionSlug: REGION_SLUG,
      id: listId,
    })
    expect(blockedListDelete.isError).toBe(true)
    expect(blockedListDelete.text).toContain(`/admin/review-lists/${listId}/edit`)

    const missingListDelete = await callTool(client, 'review_lists_delete', {
      regionSlug: REGION_SLUG,
      id: 999_999_999,
    })
    expect(missingListDelete.text).toContain('Not found')
    expect(missingListDelete.text).not.toContain('/admin/review-lists/')

    const deletedComment = await callTool(client, 'review_entry_comments_delete', {
      regionSlug: REGION_SLUG,
      commentId: comment.json().id,
    })
    expect(deletedComment.isError).toBe(false)
    const withoutComment = await callTool(client, 'review_entries_get', {
      regionSlug: REGION_SLUG,
      entryId,
    })
    expect(withoutComment.json()).toMatchObject({ comments: [] })

    const deletedEntry = await callTool(client, 'review_entries_delete', {
      regionSlug: REGION_SLUG,
      entryId,
    })
    expect(deletedEntry.isError).toBe(false)
    const missing = await callTool(client, 'review_entries_get', {
      regionSlug: REGION_SLUG,
      entryId,
    })
    expect(missing.text).toBe('Error: Not found')

    const deletedList = await callTool(client, 'review_lists_delete', {
      regionSlug: REGION_SLUG,
      id: listId,
    })
    expect(deletedList.isError).toBe(false)
    const lists = await callTool(client, 'review_lists_list', { regionSlug: REGION_SLUG })
    expect(JSON.parse(lists.text)).toEqual([])
  })

  test('qa_configs_* / qa_areas_list / qa_evaluations_* round-trip', async () => {
    // What processing writes for one cell with one indicator.
    await db.$executeRawUnsafe(`CREATE TABLE ${QA_AREA_TABLE} (id text)`)
    await db.$executeRawUnsafe(
      `CREATE TABLE ${QA_MAP_TABLE} AS
       SELECT 'cell-1'::text AS id, public.ST_Buffer(public.ST_SetSRID(public.ST_MakePoint(1492000, 6894000), 3857), 50) AS geom`,
    )
    await db.$executeRawUnsafe(
      `CREATE TABLE ${QA_MAP_TABLE}_indicators AS
       SELECT 'cell-1'::text AS area_id, 'category'::text AS indicator_key, 100::numeric AS reference,
              160::numeric AS current, 60::numeric AS difference, 0.6::numeric AS deviation,
              '{"cycleway": {"reference": 100, "current": 160}}'::jsonb AS breakdown`,
    )
    const region = await db.region.findUniqueOrThrow({ where: { slug: REGION_SLUG } })
    const indicator = {
      key: 'category',
      label: 'Kategorie',
      goodThreshold: '10',
      needsReviewThreshold: '20',
      absoluteDifferenceThreshold: '50',
    }
    const config = {
      slug: 'vitest-mcp-qa',
      label: 'MCP QA',
      isActive: 'true',
      mapTable: QA_MAP_TABLE,
      dataset: 'bikelanes',
      areaTable: QA_AREA_TABLE,
      referenceTable: 'data.vitest_mcp_qa_reference',
      indicators: [indicator],
      regionId: region.id,
      trustedOsmUsernames: 'Mapper A\nmapper a',
      referenceFrozenAt: '2026-01-15',
    }

    const unknownTag = await callTool(client, 'qa_configs_create', {
      ...config,
      indicators: [{ ...indicator, key: 'not_a_bikelanes_tag' }],
    })
    expect(unknownTag.isError).toBe(true)
    expect(unknownTag.text).toContain('Merkmal "not_a_bikelanes_tag"')

    const created = await callTool(client, 'qa_configs_create', config)
    expect(created.isError).toBe(false)
    const id = created.json().id as number
    const audit = await db.auditLog.findFirst({
      where: { model: 'QaConfig', recordId: String(id), userId: ADMIN_USER_ID },
    })
    expect(audit?.metadata).toMatchObject({ changeSource: 'API' })

    const got = await callTool(client, 'qa_configs_get', { id })
    expect(got.json()).toMatchObject({
      qaConfig: {
        indicators: [{ key: 'category', goodThreshold: 0.1, needsReviewThreshold: 0.2 }],
        trustedOsmUsernames: ['mapper a'],
      },
      config: { ...config, regionId: String(region.id), trustedOsmUsernames: 'mapper a' },
    })
    const updated = await callTool(client, 'qa_configs_update', {
      ...(got.json().config as object),
      id,
      label: 'MCP QA renamed',
    })
    expect(updated.isError).toBe(false)
    const list = await callTool(client, 'qa_configs_list', { regionSlug: REGION_SLUG })
    expect(JSON.parse(list.text)).toEqual([
      expect.objectContaining({ id, label: 'MCP QA renamed', areaTable: QA_AREA_TABLE }),
    ])

    const cell = { regionSlug: REGION_SLUG, configSlug: config.slug, areaId: 'cell-1' }
    const wrongRegion = await callTool(client, 'qa_evaluations_list', {
      ...cell,
      regionSlug: SECOND_REGION_SLUG,
    })
    expect(wrongRegion.text).toBe('Error: Not found')

    const unknownIndicator = await callTool(client, 'qa_evaluations_create', {
      ...cell,
      decisions: [{ indicatorKey: 'oneway', userStatus: 'OK_REFERENCE_ERROR' }],
    })
    expect(unknownIndicator.isError).toBe(true)
    const decided = await callTool(client, 'qa_evaluations_create', {
      ...cell,
      body: 'Checked',
      decisions: [{ indicatorKey: 'category', userStatus: 'OK_REFERENCE_ERROR' }],
    })
    expect(JSON.parse(decided.text)).toEqual([
      expect.objectContaining({
        systemStatus: 'PROBLEMATIC',
        userStatus: 'OK_REFERENCE_ERROR',
        userId: ADMIN_USER_ID,
      }),
    ])
    const [{ id: evaluationId }] = JSON.parse(decided.text) as [{ id: number }]
    const edited = await callTool(client, 'qa_evaluations_update', {
      regionSlug: REGION_SLUG,
      evaluationId,
      body: 'Checked twice',
    })
    expect(edited.isError).toBe(false)

    const areas = await callTool(client, 'qa_areas_list', {
      regionSlug: REGION_SLUG,
      configSlug: config.slug,
    })
    expect(areas.json()).toMatchObject({
      totalCount: 1,
      items: [{ areaId: 'cell-1', userStatus: 'OK_REFERENCE_ERROR' }],
    })
    const gotCell = await callTool(client, 'qa_evaluations_list', cell)
    expect(gotCell.json()).toMatchObject({
      indicators: [
        {
          key: 'category',
          userStatus: 'OK_REFERENCE_ERROR',
          decisionData: { reference: 100, current: 160, difference: 60, deviation: 0.6 },
          history: [{ id: evaluationId, body: 'Checked twice' }],
        },
      ],
    })

    const systemEvaluation = await db.qaEvaluation.create({
      data: { configId: id, areaId: 'cell-1', indicatorKey: 'category', systemStatus: 'GOOD' },
    })
    const foreign = await callTool(client, 'qa_evaluations_update', {
      regionSlug: REGION_SLUG,
      evaluationId: systemEvaluation.id,
      body: 'Hijacked',
    })
    expect(foreign.text).toContain('Not allowed: Only the author can update this comment')

    const blockedDelete = await callTool(client, 'qa_configs_delete', { id })
    expect(blockedDelete.isError).toBe(true)
    await db.qaEvaluation.deleteMany({ where: { configId: id } })
    const deleted = await callTool(client, 'qa_configs_delete', { id })
    expect(deleted.isError).toBe(false)
    const missing = await callTool(client, 'qa_configs_get', { id })
    expect(missing.text).toBe('Error: Not found')
  })

  test('space_finder_* round-trip', async () => {
    const polygon = (size: number) => ({
      type: 'Polygon',
      coordinates: [
        [
          [13.4, 52.5],
          [13.4 + size, 52.5],
          [13.4 + size, 52.5 + size],
          [13.4, 52.5 + size],
          [13.4, 52.5],
        ],
      ],
    })
    const area = { regionSlug: REGION_SLUG, title: 'MCP Gebiet', studyArea: polygon(0.01) }

    const disabled = await callTool(client, 'space_finder_areas_create', area)
    expect(disabled.text).toContain('Not allowed: Flächenfinder is not enabled for this region')
    await db.region.update({ where: { slug: REGION_SLUG }, data: { spaceFinderEnabled: true } })

    const withoutArea = await callTool(client, 'space_finder_areas_create', {
      regionSlug: REGION_SLUG,
      title: 'MCP Gebiet',
    })
    expect(withoutArea.isError).toBe(true)
    const tooLarge = await callTool(client, 'space_finder_areas_create', {
      ...area,
      studyArea: polygon(0.2),
    })
    expect(tooLarge.text).toContain('26 km²')
    const typo = await callTool(client, 'space_finder_areas_create', {
      ...area,
      factorConfig: { weights: { w_cycleway: 0.2 } },
    })
    expect(typo.isError).toBe(true)
    expect(await db.spaceFinderArea.count({ where: { region: { slug: REGION_SLUG } } })).toBe(0)

    const created = await callTool(client, 'space_finder_areas_create', {
      ...area,
      userDatasets: [
        { id: 'wish', name: 'Wünsche', mode: 'bonus', geojson: polygon(0.001) },
        { id: 'tabu', name: 'Tabu', mode: 'exclude_inside', geojson: polygon(0.002) },
      ],
      variantTitle: 'Basis',
      factorConfig: { weights: { w_parken: 0.3 } },
    })
    expect(created.isError).toBe(false)
    const { areaId, variantId, url } = created.json() as {
      areaId: number
      variantId: number
      url: string
    }
    expect(url).toContain(`/regionen/${REGION_SLUG}/flaechenfinder?`)
    const audit = await db.auditLog.findFirst({
      where: { model: 'SpaceFinderArea', recordId: String(areaId), userId: ADMIN_USER_ID },
    })
    expect(audit?.metadata).toMatchObject({ changeSource: 'API' })

    const first = await callTool(client, 'space_finder_variants_get', { variantId })
    expect(first.json()).toMatchObject({
      title: 'Basis',
      url,
      factorConfig: {
        weights: { w_parken: 0.3, w_cyclepath: 0.2 },
        eigendaten_weights: { wish: 0.1, tabu: 0.1 },
        min_area_m2: 2,
        min_score_threshold: 60,
      },
      latestJob: null,
    })
    expect(first.text).not.toContain('coordinates')

    const second = await callTool(client, 'space_finder_variants_create', {
      areaId,
      title: 'Ohne Parken',
      factorConfig: { weights: { w_parken: 0 }, bewohnerbedarf_saettigung_ew: 50 },
    })
    expect(second.json()).toMatchObject({
      title: 'Ohne Parken',
      factorConfig: { weights: { w_parken: 0 }, bewohnerbedarf_saettigung_auto: false },
    })

    const secondId = second.json().id as number

    // Without factorConfig: the default factors, and the datasets of the Planungsgebiet.
    const defaults = await callTool(client, 'space_finder_variants_create', {
      areaId,
      title: 'Standard',
    })
    expect(defaults.json()).toMatchObject({
      title: 'Standard',
      area: { title: 'MCP Gebiet', userDatasets: [{ id: 'wish' }, { id: 'tabu' }] },
      factorConfig: {
        ...DEFAULT_FACTOR_TEMPLATE,
        eigendaten_weights: { wish: 0.1, tabu: 0.1 },
      },
    })
    const defaultId = defaults.json().id as number

    const updated = await callTool(client, 'space_finder_variants_update', {
      variantId: secondId,
      factorConfig: { weights: { w_slope: 0.5 }, min_area_m2: 12 },
    })
    expect(updated.json()).toMatchObject({
      title: 'Ohne Parken',
      factorConfig: {
        weights: { w_parken: 0, w_slope: 0.5, w_cyclepath: 0.2 },
        bewohnerbedarf_saettigung_ew: 50,
        min_area_m2: 12,
      },
    })
    // The area belongs to the Planungsgebiet and must not leak into the stored variant.
    const row = await db.spaceFinderVariant.findUniqueOrThrow({ where: { id: secondId } })
    expect(row.factorConfig).not.toHaveProperty('study_area')
    expect(row.factorConfig).not.toHaveProperty('user_datasets')
    expect(row.updatedById).toBe(ADMIN_USER_ID)

    // One dataset renamed without sending its geometry, the other one removed.
    const areaUpdated = await callTool(client, 'space_finder_areas_update', {
      areaId,
      title: 'MCP Gebiet 2',
      userDatasets: [{ id: 'wish', name: 'Bürgerwünsche', mode: 'bonus' }],
    })
    expect(areaUpdated.isError).toBe(false)
    const gotArea = await callTool(client, 'space_finder_areas_get', { areaId })
    expect(gotArea.json()).toMatchObject({
      title: 'MCP Gebiet 2',
      regionSlug: REGION_SLUG,
      userDatasets: [{ id: 'wish', name: 'Bürgerwünsche', mode: 'bonus', featureCount: 1 }],
      variants: [{ id: variantId }, { id: secondId }, { id: defaultId }],
    })
    expect(gotArea.text).not.toContain('coordinates')
    const synced = await callTool(client, 'space_finder_variants_get', { variantId })
    expect((synced.json().factorConfig as object | undefined) ?? {}).toMatchObject({
      eigendaten_weights: { wish: 0.1 },
    })
    expect(synced.text).not.toContain('tabu')

    const list = await callTool(client, 'space_finder_areas_list', { regionSlug: REGION_SLUG })
    expect(JSON.parse(list.text)).toEqual([expect.objectContaining({ id: areaId })])

    // A running job blocks a second one. Created directly: the tool would wake a local worker.
    await db.spaceFinderJob.create({ data: { variantId, status: 'RUNNING' } })
    const blocked = await callTool(client, 'space_finder_variants_run', { variantId })
    expect(blocked.text).toContain('already RUNNING')
  })
})
