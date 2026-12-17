import { useMemo, useState } from 'react'
import { catalog } from '@/games/registry'

type GameMeta = (typeof catalog)[number]
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const pilotCovers: Partial<Record<string, string>> = Object.fromEntries(
  catalog.map(meta => [meta.id, '/art/catalog/' + meta.id + '.webp']),
)

type SurfaceFilter = 'all' | GameMeta['surface']
type GroupFilter = 'all' | GameMeta['group']

type LibraryProps = {
  onPlay: (id: string) => void
}

function matchesSearch(meta: GameMeta, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return (
    meta.title.toLowerCase().includes(q) ||
    meta.blurb.toLowerCase().includes(q) ||
    meta.id.toLowerCase().includes(q)
  )
}

export function Library({ onPlay }: LibraryProps) {
  const [search, setSearch] = useState('')
  const [surface, setSurface] = useState<SurfaceFilter>('all')
  const [group, setGroup] = useState<GroupFilter>('all')

  const filtered = useMemo(() => {
    return catalog.filter((meta) => {
      if (surface !== 'all' && meta.surface !== surface) return false
      if (group !== 'all' && meta.group !== group) return false
      return matchesSearch(meta, search)
    })
  }, [search, surface, group])

  return (
    <div className="library-page mx-auto flex min-h-dvh max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="space-y-3">
        <h1 className="font-heading text-4xl tracking-tight text-foreground sm:text-5xl">
          Stepworks
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          A floor and wall arcade that answers to a body.
        </p>
      </header>

      <SessionFilters
        search={search}
        onSearchChange={setSearch}
        surface={surface}
        onSurfaceChange={setSurface}
        group={group}
        onGroupChange={setGroup}
      />

      {filtered.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          Nothing in the dish matches that.
        </p>
      ) : (
        <ul className="library-grid list-none p-0">
          {filtered.map((meta) => (
            <li key={meta.id}>
              <button
                type="button"
                className="h-full w-full rounded-xl text-left transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => onPlay(meta.id)}
              >
                <Card className={pilotCovers[meta.id] ? 'pilot-game-card h-full border-border/80 bg-card/90' : 'h-full border-border/80 bg-card/90'}>
                  {pilotCovers[meta.id] ? (
                    <img
                      data-pilot-cover={meta.id}
                      className="pilot-cover"
                      src={pilotCovers[meta.id]}
                      alt=""
                      width={960}
                      height={540}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : null}
                  <CardHeader className="gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="font-heading text-xl">
                        {meta.title}
                      </CardTitle>
                      <Badge variant="secondary" className="capitalize">
                        {meta.surface}
                      </Badge>
                      <Badge variant="outline" className="capitalize">
                        {meta.group === 'sports' ? 'POV sports' : meta.group}
                      </Badge>
                    </div>
                    <CardDescription>{meta.blurb}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {meta.howTo}
                    </p>
                  </CardContent>
                </Card>
              </button>
            </li>
          ))}
        </ul>
      )}

      <footer className="mt-auto border-t border-border/60 pt-8 text-sm text-muted-foreground">
        Themed reskins in a commercial floor catalog are the same rules in a
        different costume.
      </footer>
    </div>
  )
}

type SessionFiltersProps = {
  search: string
  onSearchChange: (value: string) => void
  surface: SurfaceFilter
  onSurfaceChange: (value: SurfaceFilter) => void
  group: GroupFilter
  onGroupChange: (value: GroupFilter) => void
}

function SessionFilters({
  search,
  onSearchChange,
  surface,
  onSurfaceChange,
  group,
  onGroupChange,
}: SessionFiltersProps) {
  return (
    <div className="flex flex-col gap-4">
      <Input
        type="search"
        placeholder="Search the dish"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        aria-label="Search games"
        className="max-w-md bg-background/60"
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <span className="text-sm text-muted-foreground">Surface</span>
          <ToggleGroup
            type="single"
            value={surface}
            onValueChange={(value) => {
              if (value) onSurfaceChange(value as SurfaceFilter)
            }}
            variant="outline"
            size="sm"
          >
            <ToggleGroupItem value="all" aria-label="All surfaces">
              All
            </ToggleGroupItem>
            <ToggleGroupItem value="floor" aria-label="Floor">
              Floor
            </ToggleGroupItem>
            <ToggleGroupItem value="wall" aria-label="Wall">
              Wall
            </ToggleGroupItem>
            <ToggleGroupItem value="table" aria-label="Table">
              Table
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <span className="text-sm text-muted-foreground">Group</span>
          <ToggleGroup
            className="flex-wrap"
            type="single"
            value={group}
            onValueChange={(value) => {
              if (value) onGroupChange(value as GroupFilter)
            }}
            variant="outline"
            size="sm"
          >
            <ToggleGroupItem value="all" aria-label="All groups">
              All
            </ToggleGroupItem>
            <ToggleGroupItem value="sports" aria-label="POV sports">
              POV sports
            </ToggleGroupItem>
            <ToggleGroupItem value="mechanic" aria-label="Mechanics">
              Mechanics
            </ToggleGroupItem>
            <ToggleGroupItem value="slime" aria-label="Slime">
              Slime
            </ToggleGroupItem>
            <ToggleGroupItem value="original" aria-label="Originals">
              Originals
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>
    </div>
  )
}
