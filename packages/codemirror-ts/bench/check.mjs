// The browser checks: `pnpm --filter @laudebugs/codemirror-ts check:browser`. They drive the demo as a reader would.
// Each has a name; any failure exits non-zero.
import { loadDemo, openBrowser, serveDemo, sleep, until } from './chrome.mjs';

const ESCAPE = ['Escape', 27];
const results = [];
const check = (name, passed, seen = '') => {
  results.push(passed);
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${name}${!passed && seen !== '' ? `: saw ${JSON.stringify(seen)}` : ''}`);
};

// Counts what the page asks its workers, and the Escape presses that reach the page.
const SPY = `
  window.asked = [];
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (message, ...rest) {
    if (message?.type === 'ask') window.asked.push(message.question);
    return post.call(this, message, ...rest);
  };
  // On demand, answers the next suggestion request as a worker does when the source changed first, and holds the
  // answer until window.release() is called, after more has been typed.
  const Native = Worker;
  window.Worker = class extends Native {
    postMessage(message, ...rest) {
      if (window.overtake && message?.type === 'ask' && message.question === 'completions') {
        window.overtake = false;
        window.overtaken = message.id;
      }
      return super.postMessage(message, ...rest);
    }
    set onmessage(handler) {
      super.onmessage = handler && ((event) => {
        if (event.data?.type !== 'answer' || event.data.id !== window.overtaken) return handler(event);
        window.overtaken = undefined;
        window.release = () => handler({ data: { type: 'answer', id: event.data.id, superseded: true } });
      });
    }
  };
  window.escapes = 0;
  addEventListener('keydown', (event) => { if (event.key === 'Escape') window.escapes++; });
`;

async function run(browser, url) {
  const { evaluate, send, type, key } = browser;
  const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
  const gone = (selector) => evaluate(`!document.querySelector(${JSON.stringify(selector)})`);
  const completionsAsked = () => evaluate("window.asked.filter((q) => q === 'completions').length");

  await send('Page.addScriptToEvaluateOnNewDocument', { source: SPY });
  await loadDemo(browser, url);
  check('the worker becomes ready', true);

  const underlined = await until(() => text('.cm-lintRange-error'));
  check('the wrong type in the demo is underlined', underlined === 'label', underlined);

  await evaluate(
    'view.focus(); view.dispatch({ selection: { anchor: view.state.doc.length } }); window.asked.length = 0',
  );
  await type('total.');
  const list = await until(async () => /toFixed/.test(await text('.cm-tooltip-autocomplete')));
  check('typing total. offers toFixed', !!list, await text('.cm-tooltip-autocomplete'));

  const before = await completionsAsked();
  await type('toFi');
  await sleep(500);
  const after = await completionsAsked();
  const filtered = await text('.cm-tooltip-autocomplete');
  check(
    'further letters send no further completion request',
    after === before && /toFixed/.test(filtered),
    `${before} then ${after}`,
  );

  await key(...ESCAPE);
  await sleep(300);
  const closed = await gone('.cm-tooltip-autocomplete');
  const escaped = await evaluate('window.escapes');
  check('Escape closes the list and the page does not see the key', closed && escaped === 0, { closed, escaped });

  await key(...ESCAPE);
  await sleep(200);
  const reached = await evaluate('window.escapes');
  check('Escape with no list reaches the page', reached === 1, reached);

  // Two small changes, leaving the underlined name alone: replacing the whole text would drop the underline by itself,
  // whether or not the code were ever checked again.
  await evaluate(`(() => {
    const at = view.state.doc.toString().indexOf('label: string') + 'label: '.length;
    view.dispatch({ changes: { from: at, to: at + 'string'.length, insert: 'number' } });
    const typed = view.state.doc.toString().indexOf('total.toFi');
    view.dispatch({ changes: { from: typed, to: typed + 'total.toFi'.length, insert: '' } });
  })()`);
  check('the underline goes once the code is fixed', !!(await until(() => gone('.cm-lintRange-error'))));

  const spot = await evaluate(`(() => {
    const box = view.coordsAtPos(view.state.doc.toString().indexOf('total: number') + 2);
    return { x: box.left + 2, y: (box.top + box.bottom) / 2 };
  })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...spot });
  const hover = await until(() => text('.cm-ts-hover'));
  check('hovering total shows const total: number', /const total: number/.test(hover ?? ''), hover);

  await evaluate(`(() => {
    view.focus();
    const end = view.state.doc.length;
    view.dispatch({ changes: { from: end, insert: '\\n' }, selection: { anchor: end + 1 } });
  })()`);
  await type('const half = total /');
  await sleep(700);
  check('typing / opens no list', await gone('.cm-tooltip-autocomplete'), await text('.cm-tooltip-autocomplete'));

  await evaluate(`(() => {
    const end = view.state.doc.length;
    view.dispatch({ changes: { from: end, insert: '\\n' }, selection: { anchor: end + 1 } });
  })()`);
  await type('total');
  await key(...ESCAPE);
  await sleep(500);
  await evaluate('window.overtake = true');
  await type('.');
  // Only typing after the request has left can overtake it.
  const left = await until(() => evaluate('window.overtake === false'), 5000);
  await type('t');
  const held = await until(() => evaluate("typeof window.release === 'function'"), 5000);
  await evaluate('window.release?.()');
  const again = await until(async () => /toFixed/.test(await text('.cm-tooltip-autocomplete')), 5000);
  check(
    'a request the typing overtook is asked again',
    !!left && !!held && !!again,
    await text('.cm-tooltip-autocomplete'),
  );

  await loadDemo(browser, `${url}/?editors=2`);
  await evaluate(`(() => {
    const [one, two] = editors.map((editor) => editor.view);
    one.dispatch({ changes: { from: 0, to: one.state.doc.length, insert: 'const here: number = 1;\\n' } });
    two.dispatch({ changes: { from: 0, to: two.state.doc.length, insert: 'const there: string = 2;\\n' } });
  })()`);
  const underlines =
    "editors.map((e) => [...e.view.dom.querySelectorAll('.cm-lintRange-error')].map((n) => n.innerText).join())";
  const apart = await until(async () => JSON.stringify(await evaluate(underlines)) === '["","there"]');
  check('two editors on one worker have errors of their own', !!apart, await evaluate(underlines));

  await evaluate(`(() => {
    const one = editors[0].view;
    one.focus();
    one.dispatch({ selection: { anchor: one.state.doc.length } });
  })()`);
  await type('her');
  const own = await until(async () => /here/.test(await text('.cm-tooltip-autocomplete')), 5000);
  const offered = await text('.cm-tooltip-autocomplete');
  check('and suggestions of their own', !!own && !/there/.test(offered), offered);
  const workers = (await browser.workerHeaps()).length;
  check('from one worker', workers === 1, workers);

  await evaluate('editors[0].view.destroy(); editors[0].client.dispose()');
  const orphan = await evaluate('editors[1].client.hover(7).then(() => "gone", (e) => e.message)');
  check('disposing the first client ends the others', orphan === 'the TypeScript client was disposed', orphan);

  await loadDemo(browser, `${url}/?off=completions,errors,hover`);
  await evaluate(
    'window.asked.length = 0; view.focus(); view.dispatch({ selection: { anchor: view.state.doc.length } })',
  );
  await type('total.');
  const over = await evaluate(`(() => {
    const box = view.coordsAtPos(view.state.doc.toString().indexOf('total: number') + 2);
    return { x: box.left + 2, y: (box.top + box.bottom) / 2 };
  })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...over });
  await sleep(1000);
  const sent = await evaluate('window.asked');
  check('features switched off ask the worker nothing', sent.length === 0, sent);

  const QUESTIONS = { completions: ['completions', 'details'], errors: ['diagnostics'], hover: ['hover'] };
  for (const [feature, question] of Object.entries(QUESTIONS)) {
    await loadDemo(browser, `${url}/?off=${feature}`);
    await evaluate(
      'window.asked.length = 0; view.focus(); view.dispatch({ selection: { anchor: view.state.doc.length } })',
    );
    await type('total.');
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...over });
    const others = Object.values(QUESTIONS)
      .filter((other) => other !== question)
      .flat();
    await until(async () => {
      const asked = await evaluate('window.asked');
      return others.every((other) => asked.includes(other));
    }, 5000);
    // Time for a switched-off feature to ask too, were the switch broken.
    await sleep(1000);
    const asked = [...new Set(await evaluate('window.asked'))].sort();
    check(`with ${feature} off, only the others ask`, asked.join() === others.sort().join(), asked);
  }

  await loadDemo(browser, `${url}/?on=twoslash`);
  const answers = "[...document.querySelectorAll('.cm-ts-query')].map((node) => node.textContent)";
  const shown = await until(async () =>
    /const pair: readonly \[number, string\]/.test(String(await evaluate(answers))),
  );
  check('a // ^? comment shows the type above its caret', !!shown, await evaluate(answers));

  await evaluate(`(() => {
    window.asked.length = 0;
    const at = view.state.doc.toString().indexOf('[total, label]');
    view.dispatch({ changes: { from: at, to: at + '[total, label]'.length, insert: '[total, total]' } });
  })()`);
  const updated = await until(async () => /readonly \[number, number\]/.test(String(await evaluate(answers))));
  check('the answer follows an edit', !!updated, await evaluate(answers));

  const kept = await evaluate(`(() => {
    const end = view.state.doc.toString().indexOf('^?') + 2;
    view.dispatch({ changes: { from: end, insert: '\\n' } });
    return ${answers}.length;
  })()`);
  check('an answer goes at once when its line is edited', kept === 0, kept);

  await evaluate(`(() => {
    window.asked.length = 0;
    const many = Array.from({ length: 50 }, (_, i) => 'const n' + i + ' = ' + i + ';\\n//    ^?\\n').join('');
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: many } });
  })()`);
  const first = await until(async () => /const n0: 0/.test(String(await evaluate(answers))));
  await sleep(1000);
  const queried = await evaluate("window.asked.filter((q) => q === 'queries').length");
  check('fifty queries are asked about at once', !!first && queried === 1, { queried });

  await loadDemo(browser, url);
  await evaluate(`(() => {
    window.asked.length = 0;
    view.dispatch({ changes: { from: view.state.doc.length, insert: 'const x = 1;\\n//    ^?\\n' } });
  })()`);
  await sleep(1000);
  const unasked = await evaluate(`[window.asked.includes('queries'), ${answers}.length]`);
  check('queries are off unless switched on', unasked[0] === false && unasked[1] === 0, unasked);

  await loadDemo(browser, url);
  const DOCUMENTED = [
    '/**',
    ' * Doubles a number. <img src=x onerror=window.pwned=1>',
    ' * @param n what to double',
    ' */',
    'function doubled(n: number) { return n * 2; }',
    '',
  ].join('\n');
  await evaluate(`(() => {
    view.focus();
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(DOCUMENTED)} }, selection: { anchor: ${DOCUMENTED.length} } });
    window.asked.length = 0;
  })()`);
  await type('doubl');
  const info = await until(
    async () => /what to double/.test(await text('.cm-completionInfo')) && text('.cm-completionInfo'),
    5000,
  );
  check(
    'the selected suggestion shows its signature, documentation and tags',
    /function doubled\(n: number\): number/.test(info ?? '') &&
      /Doubles a number/.test(info ?? '') &&
      /@param n what to double/.test(info ?? ''),
    info,
  );
  const injected = await evaluate("[window.pwned ?? null, !!document.querySelector('.cm-completionInfo img')]");
  check(
    'documentation is shown as text, never as HTML',
    /<img/.test(info ?? '') && injected[0] === null && !injected[1],
    injected,
  );

  await key(...ESCAPE);
  await evaluate(`(() => {
    view.dispatch({ changes: { from: view.state.doc.length, insert: '\\nMath' }, selection: { anchor: view.state.doc.length + 5 } });
    window.asked.length = 0;
  })()`);
  await type('.');
  await until(async () => /Math\./.test(await text('.cm-completionInfo')), 5000);
  // CodeMirror leaves the arrows to the editor for a moment after a list opens.
  await sleep(300);
  for (let i = 0; i < 6; i++) await key('ArrowDown', 40);
  const matches = `(() => {
    const label = document.querySelector('.cm-tooltip-autocomplete [aria-selected] .cm-completionLabel')?.textContent;
    const shown = document.querySelector('.cm-completionInfo code')?.textContent ?? '';
    return { label, shown, same: !!label && shown.includes('Math.' + label) };
  })()`;
  const same = await until(async () => (await evaluate(matches)).same, 5000);
  await sleep(500);
  const settled = await evaluate(matches);
  check('moving down the list leaves the details of the selected entry', !!same && settled.same, settled);
  const listed = await evaluate("document.querySelectorAll('.cm-tooltip-autocomplete li').length");
  const detailed = await evaluate("window.asked.filter((q) => q === 'details').length");
  check('details are asked only for entries that were selected', detailed > 0 && detailed <= 7 && listed > 20, {
    detailed,
    listed,
  });

  await loadDemo(browser, `${url}/?off=details`);
  await evaluate(
    'window.asked.length = 0; view.focus(); view.dispatch({ selection: { anchor: view.state.doc.length } })',
  );
  await type('total.');
  const popup = await until(() => text('.cm-tooltip-autocomplete'), 5000);
  await sleep(1000);
  const silent = await evaluate("[window.asked.includes('details'), !!document.querySelector('.cm-completionInfo')]");
  check('with details off, none are asked or shown', !!popup && !silent[0] && !silent[1], { popup: !!popup, silent });

  await loadDemo(browser, url);
  const TWO = 'function pad(text: string, width: number): string { return text.padEnd(width); }\n';
  await evaluate(`(() => {
    view.focus();
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(TWO)} }, selection: { anchor: ${TWO.length} } });
    window.asked.length = 0;
  })()`);
  const signature = () => text('.cm-ts-signature');
  const marked = () => text('.cm-ts-signature strong');
  await sleep(500);
  const early = await evaluate("window.asked.includes('signatureHelp')");
  await type('pad(');
  const opened = await until(async () => (await marked()) === 'text: string', 5000);
  check(
    'typing ( shows the signature with its first parameter marked',
    !early && !!opened && /pad\(text: string, width: number\): string/.test(await signature()),
    { early, signature: await signature() },
  );
  await type("'a', ");
  const next = await until(async () => (await marked()) === 'width: number', 5000);
  check('the next argument marks the next parameter', !!next, await signature());

  // The list first, then the hint.
  await type('Ma');
  await until(() => text('.cm-tooltip-autocomplete'), 5000);
  await evaluate('window.escapes = 0');
  await key(...ESCAPE);
  await sleep(300);
  const afterOne = { list: !(await gone('.cm-tooltip-autocomplete')), hint: !(await gone('.cm-ts-signature')) };
  await key(...ESCAPE);
  await sleep(300);
  const afterTwo = { hint: !(await gone('.cm-ts-signature')), page: await evaluate('window.escapes') };
  check(
    'Escape closes the list first, then the hint, and the page sees neither',
    !afterOne.list && afterOne.hint && !afterTwo.hint && afterTwo.page === 0,
    { afterOne, afterTwo },
  );

  const mod = (await evaluate('/Mac/.test(navigator.platform)')) ? 4 : 2;
  await key(' ', 32, mod | 8);
  const reopened = await until(async () => (await marked()) === 'width: number', 5000);
  check('the keyboard opens the hint again', !!reopened, await signature());

  await evaluate('view.dispatch({ selection: { anchor: 0 } })');
  check(
    'it closes when the cursor leaves the call',
    !!(await until(() => gone('.cm-ts-signature'), 5000)),
    await signature(),
  );

  await evaluate(`(() => {
    view.dispatch({ changes: { from: view.state.doc.length, insert: '\\n' }, selection: { anchor: view.state.doc.length + 1 } });
  })()`);
  await type('new Date(');
  const counted = await until(async () => /^1\/\d+ /.test(await signature()), 5000);
  check('among several signatures the active one is numbered', !!counted, await signature());

  await loadDemo(browser, `${url}/?off=completions&own=completions`);
  await evaluate('view.focus(); view.dispatch({ selection: { anchor: view.state.doc.length } })');
  await type('String(ow');
  const both = await until(
    async () => /ownSuggestion/.test(await text('.cm-tooltip-autocomplete')) && (await signature()),
    5000,
  );
  await sleep(300);
  await key(...ESCAPE);
  await sleep(300);
  const open = { list: !(await gone('.cm-tooltip-autocomplete')), hint: !(await gone('.cm-ts-signature')) };
  await key(...ESCAPE);
  const cleared = await until(() => gone('.cm-ts-signature'), 5000);
  check("Escape closes another extension's list before the hint", !!both && !open.list && open.hint && !!cleared, {
    both: !!both,
    open,
  });

  await loadDemo(browser, url);
  await evaluate('view.focus(); view.dispatch({ selection: { anchor: view.state.doc.length } })');
  await type('String(123456789012345678901234567890');
  await until(() => signature(), 5000);
  await sleep(500);
  // Faster than any worker answers.
  await evaluate(`(() => {
    window.asked.length = 0;
    for (let i = 0; i < 20; i++) view.dispatch({ selection: { anchor: view.state.selection.main.head - 1 } });
  })()`);
  await sleep(1000);
  const moves = await evaluate("window.asked.filter((q) => q === 'signatureHelp').length");
  check('a burst of cursor moves asks for the hint at most twice', moves >= 1 && moves <= 2, moves);

  await loadDemo(browser, url);
  await evaluate('window.escapes = 0; view.focus(); view.dispatch({ selection: { anchor: 0, head: 5 } })');
  await key(...ESCAPE);
  await sleep(300);
  const passed = await evaluate('window.escapes');
  check('with no hint, Escape that another command takes still reaches the page', passed === 1, passed);

  await loadDemo(browser, `${url}/?off=signatureHelp`);
  await evaluate(
    'window.asked.length = 0; view.focus(); view.dispatch({ selection: { anchor: view.state.doc.length } })',
  );
  await type('String(');
  await sleep(800);
  const off = await evaluate("[window.asked.includes('signatureHelp'), !!document.querySelector('.cm-ts-signature')]");
  check('with signature help off, none is asked or shown', !off[0] && !off[1], off);

  // In a block of its own, so that its names do not clash with those above.
  {
    await loadDemo(browser, url);
    const NAMES = 'const answer = 42;\n\n\nconst twice = answer * 2;\nMath.abs(twice);\n';
    await evaluate(
      `view.focus(); view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(NAMES)} } })`,
    );
    const mac = await evaluate('/Mac/.test(navigator.platform)');
    /** Mod-clicks the middle of a piece of the source. */
    const modClick = async (needle, offset = 0) => {
      const point = await evaluate(`(() => {
      const box = view.coordsAtPos(view.state.doc.toString().indexOf(${JSON.stringify(needle)}) + ${offset});
      return { x: box.left + 2, y: (box.top + box.bottom) / 2 };
    })()`);
      await evaluate('window.asked.length = 0; window.elsewhere = undefined');
      await sleep(600); // so that two clicks are never a double click
      for (const type of ['mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', {
          type,
          ...point,
          button: 'left',
          clickCount: 1,
          modifiers: mac ? 4 : 2,
        });
      }
    };
    const selected = () =>
      evaluate(
        '(() => { const { from, to } = view.state.selection.main; return [from, view.state.sliceDoc(from, to)]; })()',
      );

    await modClick('answer * 2', 2);
    const jumped = await until(async () => (await selected()).join() === '6,answer', 5000);
    check('Mod-click selects the definition of a name', !!jumped, await selected());

    await evaluate("view.dispatch({ selection: { anchor: view.state.doc.toString().indexOf('answer * 2') + 3 } })");
    await key('F12', 123);
    const keyed = await until(async () => (await selected()).join() === '6,answer', 5000);
    check('so does F12 at the cursor', !!keyed, await selected());

    await modClick('Math.abs', 1);
    const handed = await until(() => evaluate('window.elsewhere?.file'), 5000);
    const stayed = (await selected())[1];
    check(
      'a definition in a library is handed on, not opened',
      /^lib\..*\.d\.ts$/.test(handed ?? '') && stayed === '',
      { handed, stayed },
    );

    await modClick('const twice', 2);
    await sleep(800);
    // Where the cursor is, counted from the word clicked two characters into, a little either side by font.
    const nothing = await evaluate(`[
      window.asked.includes('definition'),
      window.elsewhere ?? null,
      view.state.selection.main.empty && view.state.selection.main.head - view.state.doc.toString().indexOf('const twice'),
    ]`);
    check(
      'where there is no definition the click only moves the cursor',
      nothing[0] && nothing[1] === null && nothing[2] >= 1 && nothing[2] <= 4,
      nothing,
    );

    const pointAt = (needle, offset) =>
      evaluate(`(() => {
        const box = view.coordsAtPos(view.state.doc.toString().indexOf(${JSON.stringify(needle)}) + ${offset});
        return { x: box.left + 1, y: (box.top + box.bottom) / 2 };
      })()`);
    const start = await pointAt('twice = answer', 0);
    const end = await pointAt('answer * 2', 3);
    await sleep(600);
    const held = { button: 'left', clickCount: 1, modifiers: mac ? 4 : 2 };
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...start, ...held });
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...end, ...held, buttons: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...end, ...held });
    await sleep(800);
    const dragged = (await selected())[1];
    check('a Mod-drag keeps what it selects', dragged === 'twice = ans', dragged);

    const word = await pointAt('answer * 2', 2);
    await sleep(600);
    for (const clickCount of [1, 2]) {
      for (const type of ['mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', { type, ...word, ...held, clickCount });
      }
    }
    await sleep(800);
    const doubled = await selected();
    check('a quick Mod-double-click leaves the word selected', doubled[1] === 'answer' && doubled[0] > 6, doubled);

    await loadDemo(browser, `${url}/?multi`);
    await evaluate(
      `view.focus(); view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(NAMES)} } })`,
    );
    await evaluate(`(() => {
      const from = view.state.doc.toString().indexOf('twice =');
      view.dispatch({ selection: { anchor: from, head: from + 18 } });
    })()`);
    await modClick('answer * 2', 2);
    const within = await until(async () => (await selected()).join() === '6,answer', 5000);
    check('with several selections allowed, a Mod-click inside one still jumps', !!within, await selected());

    await loadDemo(browser, `${url}/?off=definition`);
    await evaluate(
      `view.focus(); view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(NAMES)} } })`,
    );
    await modClick('answer * 2', 2);
    await key('F12', 123);
    await sleep(800);
    const unasked = await evaluate("window.asked.includes('definition')");
    check('with definition off, none is asked', unasked === false, unasked);
  }

  await loadDemo(browser, `${url}/?render=custom`);
  {
    const spot = await evaluate(`(() => {
      const box = view.coordsAtPos(view.state.doc.toString().indexOf('total: number') + 2);
      return { x: box.left + 2, y: (box.top + box.bottom) / 2 };
    })()`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...spot });
    const own = await until(() => text('.demo-hover'));
    const ours = await evaluate("!!document.querySelector('.cm-ts-hover')");
    check("the application's renderer draws the hover", /^Type: const total: number/.test(own ?? '') && !ours, {
      own,
      ours,
    });

    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
    await evaluate(
      `view.focus(); view.dispatch({ changes: { from: view.state.doc.length, insert: '\\n' }, selection: { anchor: view.state.doc.length + 1 } })`,
    );
    await type('total.toFi');
    const about = await until(() => text('.demo-details'));
    check("and a suggestion's details", /^Signature: .*toFixed/.test(about ?? ''), about);
  }

  await loadDemo(browser, `${url}/?linked&on=twoslash`);
  {
    const errors = (i) => evaluate(`editors[${i}].view.dom.querySelectorAll('.cm-lintRange-error').length`);
    const answers = () => evaluate("editors[1].view.dom.querySelector('.cm-ts-query')?.textContent ?? ''");
    await until(async () => /const seen: number/.test(await answers()) && (await errors(1)) === 0, 10000);
    // Long enough for any further check; the importer is then left alone.
    await sleep(900);
    const before = { errors: await errors(1), answer: await answers() };
    check(
      'an editor imports from another of its group',
      before.errors === 0 && /const seen: number/.test(before.answer),
      before,
    );

    const retype = (from, to) =>
      evaluate(`(() => {
        const { view } = editors[0];
        const at = view.state.doc.toString().indexOf(${JSON.stringify(from)});
        view.dispatch({ changes: { from: at, to: at + ${JSON.stringify(from)}.length, insert: ${JSON.stringify(to)} } });
      })()`);
    await retype('number = 1', "string = '1'");
    const broke = await until(async () => (await errors(1)) > 0, 5000);
    check('a change to the file it imports updates its errors while it is idle', !!broke, await errors(1));

    await retype('price:', 'prize:');
    await retype('prize:', 'price:');
    await retype("string = '1'", 'number = 3');
    const mended = await until(async () => (await errors(1)) === 0, 5000);
    check('and clears them when the other is put right', !!mended, await errors(1));

    await retype('number = 3', "string = '3'");
    const asked = await until(async () => /const seen: string/.test(await answers()), 5000);
    check('its queries are answered again too', !!asked, await answers());
    await evaluate('window.asked.length = 0');
    await sleep(1200);
    const quiet = await evaluate('window.asked.length');
    check('and then nothing more is asked', quiet === 0, quiet);
  }

  for (const importsOn of [false, true]) {
    const mac = await evaluate('/Mac/.test(navigator.platform)');
    await loadDemo(browser, `${url}/?linked${importsOn ? '&on=autoImport' : ''}`);
    const source = () => evaluate('editors[1].view.state.doc.toString()');
    await evaluate(`(() => {
      const { view } = editors[1];
      view.focus();
      const end = view.state.doc.length;
      // A name of the editor's own that starts like the other file's export, so that a list opens either way.
      view.dispatch({ changes: { from: end, insert: 'const distance = 1;\\n' }, selection: { anchor: end + 20 } });
    })()`);
    await sleep(900);
    await type(importsOn ? 'disc' : 'dis');
    const listed = () => text('.cm-tooltip-autocomplete');
    if (!importsOn) {
      const open = await until(async () => /distance/.test(await listed()), 5000);
      await sleep(500);
      check(
        'with auto imports off, exports of other files are not offered',
        !!open && !/discount/.test(await listed()),
        await listed(),
      );
      continue;
    }
    const offered = await until(async () => /discount[\s\S]*\.\/prices/.test(await listed()), 5000);
    check('with them on, one is offered with where it comes from', !!offered, await listed());
    const typed = await source();
    await sleep(300);
    await key('Enter', 13);
    const accepted = await until(
      async () => /import \{[^}]*discount[^}]*\} from '\.\/prices'/.test(await source()),
      5000,
    );
    check(
      'accepting it inserts the name and its import',
      !!accepted && (await source()).endsWith('discount'),
      await source(),
    );
    await key('z', 90, mac ? 4 : 2);
    await sleep(200);
    check('and one undo takes both out', (await source()) === typed, await source());
  }

  await loadDemo(browser, url);
  {
    await evaluate(
      `view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: "import { price } from 'shop';\\nconst total: number = price;\\n" } })`,
    );
    const underlined = () => evaluate("view.dom.querySelectorAll('.cm-lintRange-error').length");
    const wrong = await until(async () => (await underlined()) === 1, 5000);
    const wanted = await evaluate('client.imports()');
    check('an import without types is one error, and is listed', !!wrong && wanted.join() === 'shop', {
      underlined: await underlined(),
      wanted,
    });
    await evaluate(`client.addFile('node_modules/shop/index.d.ts', 'export declare const price: number;')`);
    const gone = await until(async () => (await underlined()) === 0, 5000);
    check('the error goes once its types are supplied, with nothing typed', !!gone, await underlined());
    const refused = await evaluate("client.addFile('../shop.d.ts', '').then(() => 'added', (error) => error.message)");
    check('a path that is not relative is refused', /relative/.test(refused), refused);
  }

  {
    const found = await evaluate(`(async () => {
      const document = client.open({ group: 'folders', name: 'examples/a.ts' });
      document.update("import { price } from 'shop';\\nimport { sum } from './lib/sum';\\nconst total: string = sum(price, 1);");
      const diagnostics = await document.diagnostics();
      const [definition] = await document.definition(22);
      document.dispose();
      return { codes: diagnostics.map((item) => item.code), file: definition?.file };
    })()`);
    check(
      'a source in a folder imports a file in a folder below it and a linked package',
      found.codes.join() === '2322',
      found,
    );
    check('and a definition through the link names the real path', found.file === 'store/shop/index.d.ts', found);
  }

  check('the console has no errors', browser.errors.length === 0, browser.errors);
}

const demo = await serveDemo();
let browser;
try {
  browser = await openBrowser();
  await run(browser, demo.url);
} catch (error) {
  check(`the checks ran to the end (${error.message})`, false);
} finally {
  await browser?.close();
  demo.stop();
}
const failed = results.filter((passed) => !passed).length;
console.log(`${results.length - failed} of ${results.length} browser checks passed`);
process.exit(failed === 0 ? 0 : 1);
