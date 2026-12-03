import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { collectLibs, connect, createTypeProject, createTypeService, serve, type TypeProject } from '../src/index.js';

const libDir = dirname(createRequire(import.meta.url).resolve('typescript'));
const read = (name: string) => (existsSync(join(libDir, name)) ? readFileSync(join(libDir, name), 'utf8') : undefined);
const libs = collectLibs(['es2022'], read);

const IMPORTER = "import { total } from './other';\nconst label: string = total;";
const codes = (found: { code: number }[]) => found.map((item) => item.code);
// TypeScript's numbers for "cannot find module" (either form) and "type is not assignable".
const UNRESOLVED = [2307, 2792];
const MISMATCH = 2322;

describe.each([
  ['alone', undefined],
  ['sharing a registry', ts.createDocumentRegistry(true)],
])('a project, %s', (_, registry) => {
  const project = () => createTypeProject({ ts, libs, registry });

  it('resolves imports between its files, whichever came first', () => {
    const files = project();
    const main = files.file('main.ts');
    main.update(IMPORTER);
    expect(UNRESOLVED).toContain(codes(main.diagnostics())[0]);

    const other = files.file('other.ts');
    other.update('export const total = 1;');
    expect(codes(main.diagnostics())).toEqual([MISMATCH]);

    other.update("export const total = 'one';");
    expect(main.diagnostics()).toEqual([]);
    expect(main.hover(IMPORTER.length - 2)?.text).toBe('(alias) const total: "one"\nimport total');
  });

  it('loses a file whose service is disposed, and takes another of its name', () => {
    const files = project();
    const main = files.file('main.ts');
    const other = files.file('other.ts');
    other.update('export const total = 1;');
    main.update(IMPORTER);
    expect(codes(main.diagnostics())).toEqual([MISMATCH]);

    other.dispose();
    expect(UNRESOLVED).toContain(codes(main.diagnostics())[0]);

    // Taken again before TypeScript has been asked anything about its absence.
    const again = files.file('other.ts');
    again.update("export const total = 'one';");
    expect(main.diagnostics()).toEqual([]);
    again.dispose();
    const third = files.file('other.ts');
    third.update('export const total = 3;');
    expect(codes(main.diagnostics())).toEqual([MISMATCH]);

    // A disposed service changes nothing, the file that took its name included.
    other.update('export const total = "ignored";');
    other.dispose();
    expect(codes(main.diagnostics())).toEqual([MISMATCH]);
  });

  it('names a definition in another file, and offers its exports', () => {
    const files = project();
    files.file('other.ts').update('export const total = 1;');
    const main = files.file('main.ts');
    main.update(IMPORTER);
    // Past the import, to where the name was declared.
    expect(main.definition(IMPORTER.length - 2)).toEqual([{ file: 'other.ts', here: false, from: 13, to: 18 }]);
    expect(main.definition(IMPORTER.indexOf("'./other'") + 4)[0]).toMatchObject({ file: 'other.ts', here: false });
    main.update("import { to } from './other';");
    expect(main.completions(11).items.map((item) => item.label)).toContain('total');
  });

  it('keeps global declarations to itself', () => {
    const files = project();
    files.file('other.ts').update('export {};\ndeclare global { const shared: number; }');
    const main = files.file('main.ts');
    main.update('shared;');
    expect(main.diagnostics()).toEqual([]);

    const apart = project().file('main.ts');
    apart.update('shared;');
    expect(codes(apart.diagnostics())).toEqual([2304]);
    const alone = createTypeService({ ts, libs, registry });
    alone.update('shared;');
    expect(codes(alone.diagnostics())).toEqual([2304]);
  });
});

describe('a disposed file', () => {
  it('answers nothing, even once its name is taken again', () => {
    const files = createTypeProject({ ts, libs });
    const old = files.file('main.ts');
    old.update('const a: string = 1;');
    old.dispose();
    const empty = () => {
      expect(old.diagnostics()).toEqual([]);
      expect(old.queries()).toEqual([]);
      expect(old.completions(0)).toEqual({ from: 0, to: 0, items: [] });
      expect(old.hover(6)).toBeNull();
      expect(old.details(6, { label: 'a' })).toBeNull();
      expect(old.signatureHelp(0)).toBeNull();
      expect(old.definition(6)).toEqual([]);
    };
    empty();
    files.file('main.ts').update('const a: string = 1;\n//    ^?');
    empty();
  });

  it('answers nothing once its project, or its only service, is disposed', () => {
    const files = createTypeProject({ ts, libs });
    const only = createTypeService({ ts, libs });
    for (const service of [files.file('main.ts'), only]) {
      service.update('const a: string = 1;\n//    ^?');
      if (service === only) only.dispose();
      else files.dispose();
      service.update('const b = 2;');
      expect(service.diagnostics()).toEqual([]);
      expect(service.queries()).toEqual([]);
      expect(service.hover(6)).toBeNull();
      expect(service.definition(6)).toEqual([]);
    }
  });
});

describe('the names of files', () => {
  const files = createTypeProject({ ts, libs });
  files.file('main.ts');

  it.each(['main.ts', 'MAIN.ts'])('refuses a second %s', (name) => {
    expect(() => files.file(name)).toThrow('is taken');
  });

  it.each(['globals.d.ts', 'globals.ts', 'lib.es5.d.ts', 'a/../b.ts', 'main.js'])('refuses %s', (name) => {
    expect(() => files.file(name)).toThrow('fileName');
  });

  it('adds none to a disposed project', () => {
    const gone = createTypeProject({ ts, libs });
    gone.dispose();
    expect(() => gone.file('main.ts')).toThrow('disposed');
  });
});

describe('groups on a worker', () => {
  const channels: MessageChannel[] = [];
  afterEach(() => {
    for (const channel of channels.splice(0)) {
      channel.port1.close();
      channel.port2.close();
    }
  });
  const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

  const worker = (createProject?: (group: string) => TypeProject | Promise<TypeProject>) => {
    const channel = new MessageChannel();
    channels.push(channel);
    const registry = ts.createDocumentRegistry(true);
    serve(channel.port2, () => createTypeService({ ts, libs, registry }), { createProject });
    return connect(channel.port1);
  };
  const real = () => {
    const made: { group: string; disposed: boolean }[] = [];
    const registry = ts.createDocumentRegistry(true);
    const createProject = vi.fn((group: string) => {
      const project = createTypeProject({ ts, libs, registry });
      const record = { group, disposed: false };
      made.push(record);
      return {
        file: (name: string) => project.file(name),
        dispose: () => {
          record.disposed = true;
          project.dispose();
        },
      };
    });
    return { made, createProject };
  };

  it('lets the documents of a group import each other, and says when to look again', async () => {
    const { createProject, made } = real();
    const client = worker(createProject);
    const main = client.open({ group: 'post', name: 'main.ts' });
    const heard = { main: 0, other: 0, apart: 0, own: 0 };
    main.onStale(() => heard.main++);
    main.update(IMPORTER);
    await main.ready;
    expect(UNRESOLVED).toContain(codes(await main.diagnostics())[0]);

    const other = client.open({ group: 'post', name: 'other.ts' });
    const apart = client.open({ group: 'apart', name: 'other.ts' });
    other.onStale(() => heard.other++);
    apart.onStale(() => heard.apart++);
    client.onStale(() => heard.own++);
    other.update('export const total = 1;');
    await Promise.all([other.ready, apart.ready]);
    await settle();
    expect(heard.main).toBeGreaterThan(0);
    expect(codes(await main.diagnostics())).toEqual([MISMATCH]);

    const before = { ...heard };
    other.update("export const total = 'one';");
    await settle();
    expect(heard).toEqual({ ...before, main: before.main + 1 });
    expect(await main.diagnostics()).toEqual([]);

    // The same text again changes nothing.
    other.update("export const total = 'one';");
    await settle();
    expect(heard.main).toBe(before.main + 1);

    other.dispose();
    await settle();
    expect(heard.main).toBe(before.main + 2);
    expect(UNRESOLVED).toContain(codes(await main.diagnostics())[0]);

    expect(createProject.mock.calls).toEqual([['post'], ['apart']]);
    main.dispose();
    await settle();
    expect(made).toEqual([
      { group: 'post', disposed: true },
      { group: 'apart', disposed: false },
    ]);
    client.dispose();
    await settle();
    expect(made.every((project) => project.disposed)).toBe(true);
  });

  it('refuses a name used twice in a group, and frees it when its document closes', async () => {
    const client = worker(real().createProject);
    const first = client.open({ group: 'post', name: 'main.ts' });
    const second = client.open({ group: 'post', name: 'main.ts' });
    await expect(second.ready).rejects.toThrow('is taken');
    await first.ready;
    first.dispose();
    await expect(client.open({ group: 'post', name: 'main.ts' }).ready).resolves.toBeUndefined();
    await expect(client.ready).resolves.toBeUndefined();
  });

  it('refuses a group where serve was given no createProject', async () => {
    const client = worker();
    await expect(client.open({ group: 'post', name: 'main.ts' }).ready).rejects.toThrow('createProject');
    await expect(client.open().ready).resolves.toBeUndefined();
  });

  it('tries again for a project that could not be made', async () => {
    const { createProject } = real();
    createProject.mockImplementationOnce(() => {
      throw new Error('no luck');
    });
    const client = worker(createProject);
    const first = client.open({ group: 'post', name: 'main.ts' });
    await expect(first.ready).rejects.toThrow('no luck');
    await expect(client.open({ group: 'post', name: 'other.ts' }).ready).resolves.toBeUndefined();
  });

  it('makes no project for a document closed before the worker was ready', async () => {
    const { createProject, made } = real();
    const channel = new MessageChannel();
    channels.push(channel);
    let finish = () => {};
    const slow = new Promise<void>((resolve) => {
      finish = resolve;
    });
    serve(
      channel.port2,
      async () => {
        await slow;
        return createTypeService({ ts, libs });
      },
      { createProject },
    );
    const client = connect(channel.port1);
    const document = client.open({ group: 'post', name: 'main.ts' });
    document.ready.catch(() => {});
    document.dispose();
    await settle();
    finish();
    await client.ready;
    await settle();
    expect(made.filter((project) => !project.disposed)).toEqual([]);
  });

  it('disposes of a project whose documents all closed while it was being made', async () => {
    const { createProject, made } = real();
    let finish = () => {};
    const slow = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const client = worker(async (group) => {
      await slow;
      return createProject(group);
    });
    await client.ready;
    const document = client.open({ group: 'post', name: 'main.ts' });
    document.ready.catch(() => {});
    await settle();
    document.dispose();
    await settle();
    finish();
    await settle();
    expect(made).toEqual([{ group: 'post', disposed: true }]);
  });
});
