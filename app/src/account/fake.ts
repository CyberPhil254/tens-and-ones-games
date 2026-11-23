/** A pretend server for the tests of sync: the tables of one family, with the version rule of the real one. */
import type { Remote, RemoteChild, RemoteProgress } from './remote';

export interface FakeServer {
  children: Map<string, RemoteChild>;
  progress: Map<string, { doc: unknown; version: number }>;
  /** Every write, in order, for a test to look at. */
  log: string[];
  /** The account was deleted: no family, and no rows. */
  gone?: boolean;
}
export const fakeServer = (): FakeServer => ({ children: new Map(), progress: new Map(), log: [] });

/** One device's line to the server. `line.up = false` is a device that is offline. */
export function fakeRemote(server: FakeServer, line: { up: boolean } = { up: true }): Remote {
  const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const reach = () => {
    if (!line.up) throw new Error('Failed to fetch');
  };
  return {
    user: async () => ({ id: 'parent-1', email: 'parent@example.com' }),
    sendLink: async () => 'sent',
    verifyCode: async () => 'ok',
    family: async () => { reach(); return server.gone ? null : { consent_at: '2026-11-23T08:00:00Z', consent_version: '1', created_at: '2026-11-23T08:00:00Z' }; },
    join: async () => 'ok',
    children: async () => { reach(); return copy([...server.children.values()]); },
    progress: async () => { reach(); return copy([...server.progress].map(([child_id, r]): RemoteProgress => ({ child_id, doc: r.doc, version: r.version, updated_at: '2026-11-23T08:00:00Z' }))); },
    async putChild(p) {
      reach();
      if (!server.children.has(p.id) && server.children.size >= 8) throw new Error('A family can have up to 8 children');
      server.children.set(p.id, { id: p.id, nickname: p.nickname, picture: p.picture, stage: p.stage });
      server.log.push(`child ${p.id}`);
    },
    async insertProgress(id, doc) {
      reach();
      if (server.progress.has(id)) return null;
      server.progress.set(id, { doc: copy(doc), version: 1 });
      server.log.push(`insert ${id}`);
      return 1;
    },
    async updateProgress(id, doc, version) {
      reach();
      const r = server.progress.get(id);
      if (!r || r.version !== version) return null;
      server.progress.set(id, { doc: copy(doc), version: version + 1 });
      server.log.push(`update ${id} to ${version + 1}`);
      return version + 1;
    },
    async deleteChild(id) {
      reach();
      server.children.delete(id);
      server.progress.delete(id);
      server.log.push(`delete ${id}`);
    },
    deleteAccount: async () => { reach(); server.children.clear(); server.progress.clear(); server.gone = true; },
    signOut: async () => {},
    onChange: () => {},
  };
}
