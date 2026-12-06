import { existsSync, renameSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { and, count, eq, max } from 'drizzle-orm'
import { tracks } from '../database/schema'
import { db } from '../database/index'

const MIN_POSITION_WIDTH = 2

export function stripNumberPrefix(filename: string): string {
  return filename.replace(/^\d+\s*-\s*/, '')
}

export function positionWidth(total: number): number {
  return Math.max(MIN_POSITION_WIDTH, String(total).length)
}

export function formatPosition(position: number, width: number): string {
  return String(position + 1).padStart(width, '0')
}

export function numberedFilename(position: number, width: number, name: string): string {
  return `${formatPosition(position, width)} - ${name}`
}

/**
 * Single source of truth for file number width in a folder:
 * 2 digits by default, 3 once the folder holds more than 99 tracks, etc.
 * Uses the highest number that will be printed, so position gaps are covered too.
 */
export function folderPositionWidth(folderId: string): number {
  const row = db.select({ total: count(), maxPosition: max(tracks.position) })
    .from(tracks)
    .where(and(eq(tracks.folderId, folderId), eq(tracks.removedFromSource, 0)))
    .get()
  const highest = Math.max(row?.total ?? 0, (row?.maxPosition ?? - 1) + 1)
  return positionWidth(highest)
}

/** Renames every active track file in the folder to match its position + folder width. */
export function renumberFolderFiles(folderId: string): number {
  const width = folderPositionWidth(folderId)
  const folderTracks = db.select().from(tracks)
    .where(and(eq(tracks.folderId, folderId), eq(tracks.removedFromSource, 0)))
    .orderBy(tracks.position)
    .all()

  const now = Date.now()
  let renamed = 0

  for (const track of folderTracks) {
    if (! track.filePath || ! existsSync(track.filePath)) {
      continue
    }
    const oldName = basename(track.filePath)
    const newName = numberedFilename(track.position, width, stripNumberPrefix(oldName))
    if (oldName === newName) {
      continue
    }
    const newPath = resolve(dirname(track.filePath), newName)
    if (existsSync(newPath)) {
      console.warn(`[renumber] skipped "${oldName}": "${newName}" already exists`)
      continue
    }
    renameSync(track.filePath, newPath)
    db.update(tracks)
      .set({ filePath: newPath, updatedAt: now })
      .where(eq(tracks.id, track.id))
      .run()
    renamed ++
  }

  return renamed
}

/** Renumbers the folder only if adding/removing tracks changed the width (e.g. 99 -> 100). */
export function renumberIfWidthChanged(folderId: string, previousWidth: number): void {
  if (folderPositionWidth(folderId) !== previousWidth) {
    renumberFolderFiles(folderId)
  }
}
