import { describe, expect, it } from 'vitest';
import { connect, type Port } from '../src/index.js';

/** A port with nobody behind it, to speak to a client as its worker would. */
function mute() {
  const port: Port = { postMessage() {}, onmessage: null };
  return { port, hear: (data: unknown) => port.onmessage?.({ data }) };
}

describe('a client told that its document is out of date', () => {
  it('tells the listeners of that document, until they stop or it is disposed', () => {
    const { port, hear } = mute();
    const client = connect(port);
    const other = client.open({ group: 'post', name: 'main.ts' });
    const heard: string[] = [];
    const stop = client.onStale(() => heard.push('first'));
    other.onStale(() => heard.push('other'));
    hear({ type: 'stale', doc: 1 });
    hear({ type: 'stale', doc: 0 });
    stop();
    hear({ type: 'stale', doc: 0 });
    other.dispose();
    hear({ type: 'stale', doc: 1 });
    expect(heard).toEqual(['other', 'first']);
    client.dispose();
  });
});
