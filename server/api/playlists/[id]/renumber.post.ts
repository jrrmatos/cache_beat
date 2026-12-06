import { eq } from 'drizzle-orm'
import { playlists, folders } from '../../../database/schema'
import { db } from '../../../database/index'
import { renumberFolderFiles } from '../../../utils/trackFiles'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (! id) {
    throw createError({ statusCode: 400, message: 'id is required' })
  }

  const playlist = db.select().from(playlists).where(eq(playlists.id, id)).get()
  if (! playlist) {
    throw createError({ statusCode: 404, message: 'Playlist not found' })
  }

  const folder = db.select().from(folders).where(eq(folders.playlistId, id)).get()
  if (! folder) {
    throw createError({ statusCode: 404, message: 'No folder linked to playlist' })
  }

  return { renamed: renumberFolderFiles(folder.id) }
})
