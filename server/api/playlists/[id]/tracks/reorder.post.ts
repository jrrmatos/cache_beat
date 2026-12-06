import { z } from 'zod/v4'
import { eq } from 'drizzle-orm'
import { playlists, tracks, folders } from '../../../../database/schema'
import { db } from '../../../../database/index'
import { renumberFolderFiles } from '../../../../utils/trackFiles'

const bodySchema = z.object({
  trackIds: z.array(z.string()).min(1),
})

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (! id) {
    throw createError({ statusCode: 400, message: 'id is required' })
  }

  const playlist = db.select().from(playlists).where(eq(playlists.id, id)).get()
  if (! playlist) {
    throw createError({ statusCode: 404, message: 'Playlist not found' })
  }
  if (! playlist.isCustom) {
    throw createError({ statusCode: 400, message: 'Can only reorder tracks in custom playlists' })
  }

  const folder = db.select().from(folders).where(eq(folders.playlistId, id)).get()
  if (! folder) {
    throw createError({ statusCode: 404, message: 'No folder linked to playlist' })
  }

  const { trackIds } = await readValidatedBody(event, bodySchema.parse)
  const now = Date.now()

  for (let index = 0; index < trackIds.length; index ++) {
    const trackId = trackIds[index]
    if (! trackId) {
      continue
    }
    const track = db.select().from(tracks).where(eq(tracks.id, trackId)).get()
    if (! track || track.folderId !== folder.id) {
      continue
    }

    db.update(tracks)
      .set({ position: index, updatedAt: now })
      .where(eq(tracks.id, trackId))
      .run()
  }

  renumberFolderFiles(folder.id)

  return { success: true }
})
