/**
 * `dsh workspace` — manage Workspaces and their Sessions on the running Web host.
 *
 * The command is a thin client over the Host workspace Remote API. It finds the
 * current host through the owner-only `$DSH_HOME/run/web-launch.json` file the
 * Web runtime writes, exchanges the launch token for an API cookie, and calls
 * unary Remote methods. Workspace ids are authoritative; a title or folder path
 * is accepted when it names exactly one Workspace.
 * @module @deepseek-ai/dsh/workspace
 */

import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { request as httpRequest, type IncomingHttpHeaders } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { join } from 'node:path'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'

/** One Session as a Workspace management command reports it. */
interface WorkspaceSession {
  readonly id: string
  readonly title: string
  readonly running: boolean
  readonly cwd?: string
}

/** One Workspace as a Workspace management command reports it. */
interface WorkspaceSummary {
  readonly id: string
  readonly title: string
  readonly path: string
  readonly sessions: readonly WorkspaceSession[]
}

/** Workspace listing returned by `list --json` and consumed by the other commands. */
interface WorkspaceListing {
  readonly schema: 'dsh.workspaces.v1'
  readonly workspaces: readonly WorkspaceSummary[]
  readonly unassigned: readonly WorkspaceSession[]
}

/** Host workspace projection returned by `workspace/list`. */
interface WorkspaceView {
  readonly workspaceId: string
  readonly defaultEnvironmentId: string
  readonly path: string
  readonly title: string
  readonly sessionIds: readonly string[]
  readonly createdAt: string
  readonly updatedAt: string
}

/** Host baseline returned by `workspace/list`. */
interface WorkspaceBaseline {
  readonly items: readonly WorkspaceView[]
  readonly environments: readonly unknown[]
  readonly archivedSessionIds: readonly string[]
  readonly pinnedSessionIds: readonly string[]
}

/** Session summary fields this command reads from `session/list`. */
interface SessionListValue {
  readonly items?: readonly {
    readonly sessionId?: string
    readonly running?: boolean
    readonly cwd?: string
    readonly projections?: { readonly values?: { readonly title?: unknown } }
  }[]
}

/** Host workspace command results. */
interface WorkspaceCreateValue { readonly workspace: WorkspaceView; readonly created: boolean }
interface WorkspaceValue { readonly workspace: WorkspaceView }
interface WorkspaceDeleteValue { readonly deleted: true }
interface WorkspaceMoveSessionValue { readonly workspace: WorkspaceView }

/** A Remote call that returned a business error. */
class RemoteCallError extends Error {
  constructor(readonly code: string, message: string) {
    super(`${code}: ${message}`)
    this.name = 'RemoteCallError'
  }
}

/** A local usage error, reported without a stack trace. */
class UsageError extends Error {}

interface HttpResponse {
  readonly status: number
  readonly headers: IncomingHttpHeaders
  readonly body: string
}

const MAX_RESPONSE_BYTES = 8 * 1024 * 1024

/** Read the CA bundle a collection uses for an HTTPS Web host. */
function caCertificate(): Buffer | undefined {
  const path = process.env.DSH_CA_CERT ?? process.env.PARALLAX_CA_CERT
  if (path === undefined || path === '') return undefined
  if (!existsSync(path)) throw new UsageError(`CA certificate not found: ${path}`)
  return readFileSync(path)
}

/** Perform one unredirected HTTP(S) request with a bounded response. */
function send(url: URL, method: string, headers: Record<string, string>, body?: string): Promise<HttpResponse> {
  return new Promise((resolve, reject) => {
    const request = url.protocol === 'https:' ? httpsRequest : httpRequest
    const options = {
      method,
      headers: { ...headers, ...(body === undefined ? {} : { 'content-length': Buffer.byteLength(body) }) },
      ...(url.protocol === 'https:' ? { ca: caCertificate() } : {}),
    }
    const req = request(url, options, (res) => {
      let size = 0
      const chunks: string[] = []
      res.setEncoding('utf8')
      res.on('data', (chunk: string) => {
        size += Buffer.byteLength(chunk)
        if (size > MAX_RESPONSE_BYTES) {
          req.destroy(new Error(`response exceeded ${String(MAX_RESPONSE_BYTES)} bytes`))
          return
        }
        chunks.push(chunk)
      })
      res.on('end', () => {
        resolve({ status: res.statusCode ?? 0, headers: res.headers, body: chunks.join('') })
      })
      res.on('error', reject)
    })
    req.on('error', (error) => { reject(new Error(`could not reach ${url.origin}: ${error.message}`)) })
    if (body !== undefined) req.write(body)
    req.end()
  })
}

/** Extract the `name=value` pairs of every Set-Cookie header. */
function cookieHeader(headers: IncomingHttpHeaders): string {
  const raw = headers['set-cookie']
  const values = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw]
  const pairs: string[] = []
  for (const value of values) {
    const pair = value.split(';', 1)[0]?.trim()
    if (pair !== undefined && pair !== '') pairs.push(pair)
  }
  return pairs.join('; ')
}

/** The host origin and API cookie exchanged from a launch URL. */
interface HostConnection {
  readonly origin: URL
  readonly cookie: string
}

/** Connect to the running Web host named by the launch descriptor. */
async function connect(): Promise<HostConnection> {
  const file = join(resolveDshHome(), 'run', 'web-launch.json')
  if (!existsSync(file)) {
    throw new UsageError(
      `no running DSH Web host found for DSH_HOME=${resolveDshHome()} (missing ${file}); `
      + 'start `dsh web` first',
    )
  }
  let launch: { url?: unknown }
  try {
    launch = JSON.parse(readFileSync(file, 'utf8')) as { url?: unknown }
  } catch (error) {
    throw new UsageError(`cannot read ${file}: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (typeof launch.url !== 'string' || launch.url === '') throw new UsageError(`${file} names no launch URL`)
  const advertised = new URL(launch.url)
  if (advertised.protocol !== 'http:' && advertised.protocol !== 'https:') {
    throw new UsageError(`${file} names a non-HTTP(S) launch URL`)
  }
  const token = advertised.searchParams.get('token')
  if (token === null || token === '') throw new UsageError(`${file} names no launch token`)
  const connectUrl = new URL('/connect', advertised.origin)
  connectUrl.searchParams.set('token', token)
  connectUrl.searchParams.set('interactions', 'none')
  let response: HttpResponse
  try {
    response = await send(connectUrl, 'GET', { accept: 'text/plain', 'user-agent': 'dsh-workspace-cli' })
  } catch (error) {
    throw new UsageError(`cannot reach DSH Web host at ${advertised.origin}: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (response.status === 401) {
    throw new UsageError(`DSH Web host at ${advertised.origin} rejected the launch token; run \`dsh web\` again`)
  }
  if (response.status === 403) throw new UsageError(`DSH Web host at ${advertised.origin} refused the connection (HTTP 403)`)
  if (response.status !== 302 && response.status !== 303) {
    throw new UsageError(`DSH /connect answered HTTP ${String(response.status)} at ${advertised.origin}`)
  }
  const cookie = cookieHeader(response.headers)
  if (cookie === '') throw new UsageError('DSH /connect returned no API cookie')
  return { origin: new URL(advertised.origin), cookie }
}

/** Call one unary Remote method and unwrap its value. */
async function rpc<T>(
  connection: HostConnection,
  method: string,
  args: Record<string, unknown>,
): Promise<T> {
  const rpcId = randomUUID()
  const body = JSON.stringify({
    type: 'client-request',
    rpcId,
    method,
    payload: { args },
  })
  let response: HttpResponse
  try {
    response = await send(
      new URL(`/api/${method}`, connection.origin),
      'POST',
      {
        accept: 'application/json',
        'content-type': 'application/json',
        cookie: connection.cookie,
        'user-agent': 'dsh-workspace-cli',
      },
      body,
    )
  } catch (error) {
    throw new UsageError(`DSH Web host at ${connection.origin.origin} is unreachable: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (response.status === 401) throw new UsageError('DSH Web host rejected the API cookie; retry the command')
  if (response.status === 403) throw new UsageError(`DSH Web host refused ${method} (HTTP 403)`)
  if (response.status < 200 || response.status >= 300) {
    throw new UsageError(`DSH ${method} answered HTTP ${String(response.status)}`)
  }
  let envelope: unknown
  try {
    envelope = JSON.parse(response.body)
  } catch {
    throw new UsageError(`DSH ${method} answered invalid JSON`)
  }
  if (typeof envelope !== 'object' || envelope === null
    || (envelope as { type?: unknown }).type !== 'server-response'
    || (envelope as { rpcId?: unknown }).rpcId !== rpcId) {
    throw new UsageError(`DSH ${method} did not answer the matching server-response`)
  }
  const result = (envelope as { result?: unknown }).result
  if (typeof result !== 'object' || result === null) throw new UsageError(`DSH ${method} carried no result`)
  if ((result as { ok?: unknown }).ok === true) return (result as { value: T }).value
  const error = (result as { error?: { code?: unknown; message?: unknown } }).error
  const code = typeof error?.code === 'string' ? error.code : 'unknown'
  const message = typeof error?.message === 'string' ? error.message : 'request refused'
  throw new RemoteCallError(code, message)
}

/** Read Workspaces, their environments, and Session titles from the host. */
async function loadListing(connection: HostConnection): Promise<WorkspaceListing> {
  const baseline = await rpc<WorkspaceBaseline>(connection, 'workspace/list', { request: {} })
  const sessions = await rpc<SessionListValue>(connection, 'session/list', { _request: {} })
  const byId = new Map<string, WorkspaceSession>()
  for (const item of sessions.items ?? []) {
    if (typeof item.sessionId !== 'string') continue
    const title = item.projections?.values?.title
    byId.set(item.sessionId, {
      id: item.sessionId,
      title: typeof title === 'string' ? title : '',
      running: item.running === true,
      ...(typeof item.cwd === 'string' ? { cwd: item.cwd } : {}),
    })
  }
  const accounted = new Set<string>()
  const workspaces: WorkspaceSummary[] = baseline.items.map((workspace) => {
    const ids = [...workspace.sessionIds]
    for (const id of ids) accounted.add(id)
    return {
      id: workspace.workspaceId,
      title: workspace.title,
      path: workspace.path,
      sessions: ids.map(id => byId.get(id) ?? { id, title: '', running: false }),
    }
  })
  const unassigned: WorkspaceSession[] = []
  for (const session of byId.values()) {
    if (!accounted.has(session.id)) unassigned.push(session)
  }
  return { schema: 'dsh.workspaces.v1', workspaces, unassigned }
}

/** Resolve a Workspace id, title, or folder path to one Workspace. */
function resolveWorkspace(listing: WorkspaceListing, reference: string): WorkspaceSummary {
  const exactId = listing.workspaces.filter(workspace => workspace.id === reference)
  if (exactId.length === 1) return exactId[0] as WorkspaceSummary
  const byTitle = listing.workspaces.filter(workspace => workspace.title === reference)
  if (byTitle.length === 1) return byTitle[0] as WorkspaceSummary
  const byPath = listing.workspaces.filter(workspace => workspace.path === reference)
  if (byPath.length === 1) return byPath[0] as WorkspaceSummary
  const matches = [...new Set([...byTitle, ...byPath])]
  if (matches.length > 1) {
    throw new UsageError(
      `workspace reference "${reference}" is ambiguous; use one id: ${matches.map(workspace => workspace.id).join(', ')}`,
    )
  }
  throw new UsageError(`no Workspace matches "${reference}"`)
}

/** Resolve a Session id or unique title. */
function resolveSession(listing: WorkspaceListing, reference: string): WorkspaceSession {
  const all = [...listing.workspaces.flatMap(workspace => workspace.sessions), ...listing.unassigned]
  const byId = all.filter(session => session.id === reference)
  if (byId.length === 1) return byId[0] as WorkspaceSession
  const byTitle = all.filter(session => session.title === reference)
  if (byTitle.length === 1) return byTitle[0] as WorkspaceSession
  if (byTitle.length > 1) {
    throw new UsageError(
      `session reference "${reference}" is ambiguous; use one id: ${byTitle.map(session => session.id).join(', ')}`,
    )
  }
  throw new UsageError(`no Session matches "${reference}"`)
}

/** Print a human-readable Workspace, its Sessions, and the unassigned warning. */
function printListing(listing: WorkspaceListing): void {
  if (listing.workspaces.length === 0) {
    process.stdout.write('No workspaces yet. Create one with `dsh workspace create <path>`.\n')
  }
  for (const workspace of listing.workspaces) {
    process.stdout.write(`${workspace.title} (${workspace.id})\n  path: ${workspace.path}\n`)
    if (workspace.sessions.length === 0) {
      process.stdout.write('  sessions: (none)\n')
    } else {
      process.stdout.write('  sessions:\n')
      for (const session of workspace.sessions) {
        const title = session.title === '' ? '(untitled)' : session.title
        process.stdout.write(`    - ${title}${session.running ? ' [running]' : ''} (${session.id})\n`)
      }
    }
  }
  if (listing.unassigned.length > 0) {
    process.stderr.write(
      `${String(listing.unassigned.length)} unassigned Session(s) remain; run \`dsh workspace adopt\`.\n`,
    )
  }
}

/** Return true when a token is `--json` in any position. */
function jsonOutput(args: string[]): boolean {
  return args.includes('--json')
}

/** Remove flags this parser owns from an argument list. */
function withoutJson(args: string[]): string[] {
  return args.filter(arg => arg !== '--json')
}

/** Parse a required option value, e.g. `--title NAME`. */
function optionValue(args: string[], name: string): string | undefined {
  const at = args.indexOf(name)
  if (at === -1) return undefined
  const value = args[at + 1]
  if (value === undefined || value.startsWith('--')) throw new UsageError(`${name} needs a value`)
  return value
}

/** Remove `name` and its value from an argument list. */
function withoutOption(args: string[], name: string): string[] {
  const at = args.indexOf(name)
  if (at === -1) return args
  return args.filter((_, index) => index !== at && index !== at + 1)
}

/** Print the command help. */
function printHelp(): void {
  process.stdout.write(`Usage: dsh workspace <command> [options]

Manage Workspaces (project folders) and their Sessions on the running DSH Web host.

Commands:
  list [--json]                                      List Workspaces and their Sessions
  show <workspace> [--json]                          Show one Workspace and its Sessions
  create <path> [--title <name>] [--json]            Register a directory as a Workspace
  rename <workspace> <title> [--json]                Rename a Workspace
  delete <workspace> [--move-sessions-to <workspace>] [--json]
                                                     Delete a Workspace; with --move-sessions-to its
                                                     Sessions move there first, otherwise they become Ungrouped
  move-session <session> <workspace> [--json]        Move a Session into another Workspace
  adopt [--json]                                     Group unassigned Sessions that have a folder into
                                                     that folder's Workspace

A <workspace> reference may be an id, an exact title, or an exact folder path;
a <session> reference may be an id or an exact title.

The command finds the local Web host through $DSH_HOME/run/web-launch.json
(written by the Web profile) and never prints its token. Exit codes: 0 done,
2 usage/validation, 1 host, remote, or lookup failure.
`)
}

/** Run the `dsh workspace` command and return its process exit code. */
export async function runWorkspace(argv: readonly string[]): Promise<number> {
  const args = [...argv]
  if (args.length === 0 || args[0] === 'help' || args.includes('--help') || args.includes('-h')) {
    printHelp()
    return args.length === 0 ? 2 : 0
  }
  const command = args[0]
  const json = jsonOutput(args)
  const rest = withoutJson(args.slice(1))
  try {
    if (command === 'list' || command === 'ls') {
      if (rest.length > 0) throw new UsageError('list takes no arguments')
      const connection = await connect()
      const listing = await loadListing(connection)
      if (json) process.stdout.write(`${JSON.stringify(listing)}\n`)
      else printListing(listing)
      return 0
    }
    if (command === 'show') {
      if (rest.length !== 1) throw new UsageError('show needs one workspace reference')
      const reference = rest[0] as string
      const connection = await connect()
      const listing = await loadListing(connection)
      const workspace = resolveWorkspace(listing, reference)
      const result: WorkspaceListing = {
        schema: 'dsh.workspaces.v1',
        workspaces: [workspace],
        unassigned: [],
      }
      if (json) process.stdout.write(`${JSON.stringify(result)}\n`)
      else printListing(result)
      return 0
    }
    if (command === 'create') {
      const title = optionValue(rest, '--title')
      const positional = withoutOption(rest, '--title')
      if (positional.length !== 1) throw new UsageError('create needs one directory path')
      const path = positional[0] as string
      const connection = await connect()
      const created = await rpc<WorkspaceCreateValue>(connection, 'workspace/create', { request: { path } })
      let workspace = created.workspace
      if (title !== undefined && title !== workspace.title) {
        const renamed = await rpc<WorkspaceValue>(connection, 'workspace/rename', {
          request: { workspaceId: workspace.workspaceId, title },
        })
        workspace = renamed.workspace
      }
      const result = { created: created.created, workspace }
      if (json) process.stdout.write(`${JSON.stringify(result)}\n`)
      else process.stdout.write(`${created.created ? 'Created' : 'Existing'} workspace "${workspace.title}" (${workspace.workspaceId}) at ${workspace.path}\n`)
      return 0
    }
    if (command === 'rename') {
      if (rest.length !== 2) throw new UsageError('rename needs a workspace reference and a title')
      const connection = await connect()
      const listing = await loadListing(connection)
      const workspace = resolveWorkspace(listing, rest[0] as string)
      const renamed = await rpc<WorkspaceValue>(connection, 'workspace/rename', {
        request: { workspaceId: workspace.id, title: rest[1] as string },
      })
      if (json) process.stdout.write(`${JSON.stringify({ workspace: renamed.workspace })}\n`)
      else process.stdout.write(`Renamed workspace ${renamed.workspace.workspaceId} to "${renamed.workspace.title}"\n`)
      return 0
    }
    if (command === 'delete' || command === 'remove' || command === 'rm') {
      const moveTo = optionValue(rest, '--move-sessions-to')
      const positional = withoutOption(rest, '--move-sessions-to')
      if (positional.length !== 1) throw new UsageError('delete needs one workspace reference')
      const connection = await connect()
      const listing = await loadListing(connection)
      const workspace = resolveWorkspace(listing, positional[0] as string)
      const target = moveTo === undefined ? undefined : resolveWorkspace(listing, moveTo)
      if (target !== undefined && target.id === workspace.id) {
        throw new UsageError('a deleted Workspace cannot receive its own Sessions')
      }
      if (target !== undefined) {
        for (const session of workspace.sessions) {
          await rpc<WorkspaceMoveSessionValue>(connection, 'workspace/moveSession', {
            request: { sessionId: session.id, workspaceId: target.id },
          })
        }
      }
      await rpc<WorkspaceDeleteValue>(connection, 'workspace/delete', { request: { workspaceId: workspace.id } })
      const result = {
        deleted: true as const,
        workspaceId: workspace.id,
        ...(target === undefined ? {} : { movedSessionsTo: target.id }),
        movedSessionIds: target === undefined ? [] : workspace.sessions.map(session => session.id),
        ungroupedSessionIds: target === undefined ? workspace.sessions.map(session => session.id) : [],
      }
      if (json) process.stdout.write(`${JSON.stringify(result)}\n`)
      else {
        process.stdout.write(
          `Deleted workspace "${workspace.title}" (${workspace.id}); `
          + `${String(workspace.sessions.length)} Session(s) kept`
          + `${target === undefined ? ' as ungrouped history' : ` and moved to "${target.title}"`}\n`,
        )
      }
      return 0
    }
    if (command === 'move-session') {
      if (rest.length !== 2) throw new UsageError('move-session needs one Session and one workspace reference')
      const connection = await connect()
      const listing = await loadListing(connection)
      const session = resolveSession(listing, rest[0] as string)
      const workspace = resolveWorkspace(listing, rest[1] as string)
      const moved = await rpc<WorkspaceMoveSessionValue>(connection, 'workspace/moveSession', {
        request: { sessionId: session.id, workspaceId: workspace.id },
      })
      const result = { sessionId: session.id, workspace: moved.workspace }
      if (json) process.stdout.write(`${JSON.stringify(result)}\n`)
      else process.stdout.write(`Moved Session ${session.id} to workspace "${workspace.title}" (${workspace.id})\n`)
      return 0
    }
    if (command === 'adopt') {
      if (rest.length > 0) throw new UsageError('adopt takes no arguments')
      const connection = await connect()
      const listing = await loadListing(connection)
      const adoptedSessionIds: string[] = []
      const skippedSessionIds: string[] = []
      for (const session of listing.unassigned) {
        if (session.cwd === undefined || session.cwd === '') {
          skippedSessionIds.push(session.id)
          continue
        }
        const created = await rpc<WorkspaceCreateValue>(connection, 'workspace/create', { request: { path: session.cwd } })
        await rpc<WorkspaceMoveSessionValue>(connection, 'workspace/moveSession', {
          request: { sessionId: session.id, workspaceId: created.workspace.workspaceId },
        })
        adoptedSessionIds.push(session.id)
      }
      if (json) process.stdout.write(`${JSON.stringify({ adoptedSessionIds, skippedSessionIds })}\n`)
      else {
        if (adoptedSessionIds.length === 0) process.stdout.write('No unassigned Sessions with a folder to adopt.\n')
        else process.stdout.write(`Adopted ${String(adoptedSessionIds.length)} Session(s): ${adoptedSessionIds.join(', ')}\n`)
        if (skippedSessionIds.length > 0) process.stderr.write(`${String(skippedSessionIds.length)} unassigned Session(s) have no folder and stay Ungrouped.\n`)
      }
      return 0
    }
    throw new UsageError(`unknown command "${String(command)}"; run \`dsh workspace --help\``)
  } catch (error) {
    if (error instanceof UsageError || error instanceof RemoteCallError) {
      process.stderr.write(`dsh workspace: ${error.message}\n`)
      return error instanceof UsageError ? 2 : 1
    }
    process.stderr.write(`dsh workspace: ${error instanceof Error ? error.message : String(error)}\n`)
    return 1
  }
}
