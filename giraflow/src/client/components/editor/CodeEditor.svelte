<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { Compartment, EditorState } from '@codemirror/state';
  import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars, drawSelection, highlightActiveLine } from '@codemirror/view';
  import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
  import { HighlightStyle, syntaxHighlighting, defaultHighlightStyle, bracketMatching, foldGutter, foldKeymap } from '@codemirror/language';
  import { lintGutter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
  import { search, searchKeymap } from '@codemirror/search';
  import { html } from '@codemirror/lang-html';
  import { json, jsonParseLinter } from '@codemirror/lang-json';
  import { tags } from '@lezer/highlight';
  import { theme } from '../../lib/theme.svelte';
  import { nodeAt } from '../../lib/json-position';
  import type { Finding } from '../../lib/validation';

  interface Props {
    language: 'json' | 'html';
    value: string;
    onChange: (value: string) => void;
    onSave?: () => void;
    /** Underlined in the text. For JSON only */
    findings?: Finding[];
  }

  let { language, value, onChange, onSave, findings = [] }: Props = $props();

  let container: HTMLDivElement;
  let view: EditorView | null = null;

  // Track if we're currently updating from external
  let isUpdatingFromExternal = false;

  /** As on the cards. The colours that CodeMirror brings are too dark for a dark page */
  const darkStyle = HighlightStyle.define([
    { tag: [tags.string, tags.attributeValue], color: 'var(--text-warning)' },
    { tag: [tags.number, tags.tagName], color: 'var(--text-command)' },
    { tag: [tags.bool, tags.attributeName], color: 'var(--text-state)' },
    { tag: [tags.null, tags.comment, tags.meta, tags.angleBracket], color: 'var(--text-secondary)' },
  ]);

  const colors = new Compartment();
  const colorsOf = (isDark: boolean) => [
    syntaxHighlighting(isDark ? darkStyle : defaultHighlightStyle, { fallback: true }),
    EditorView.darkTheme.of(isDark),
  ];
  $effect(() => {
    // Read before the editor is there, or nobody would tell about the next change
    const style = colorsOf(theme.isDark);
    view?.dispatch({ effects: colors.reconfigure(style) });
  });

  function createEditor() {
    const extensions = [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightSpecialChars(),
      history(),
      foldGutter(),
      drawSelection(),
      EditorState.allowMultipleSelections.of(true),
      colors.of(colorsOf(theme.isDark)),
      bracketMatching(),
      highlightActiveLine(),
      keymap.of([
        ...defaultKeymap,
        ...historyKeymap,
        ...foldKeymap,
        ...searchKeymap,
        // Ctrl+S / Cmd+S to save
        {
          key: 'Mod-s',
          run: () => {
            onSave?.();
            // Otherwise the browser would offer to save the page
            return true;
          },
        },
      ]),
      language === 'html' ? html() : json(),
      search({ top: true }),
      language === 'json' ? lintGutter() : [],
      EditorView.updateListener.of((update) => {
        if (update.docChanged && !isUpdatingFromExternal) {
          const newValue = update.state.doc.toString();
          onChange(newValue);
        }
      }),
      EditorView.theme({
        '&': {
          height: '100%',
          fontSize: '13px',
        },
        '.cm-scroller': {
          overflow: 'auto',
          fontFamily: 'var(--font-mono)',
        },
        '.cm-content': {
          padding: '0.5rem 0',
        },
        '.cm-gutters': {
          backgroundColor: 'var(--bg-card)',
          borderRight: '1px solid var(--border)',
          color: 'var(--text-tertiary)',
        },
        '.cm-activeLineGutter': {
          backgroundColor: 'var(--bg-secondary)',
        },
        '.cm-activeLine': {
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
        },
        '.cm-selectionBackground': {
          backgroundColor: 'rgba(100, 150, 255, 0.2) !important',
        },
        '&.cm-focused .cm-selectionBackground': {
          backgroundColor: 'rgba(100, 150, 255, 0.3) !important',
        },
        '.cm-cursor': {
          borderLeftColor: 'var(--text-primary)',
        },
      }),
    ];

    const state = EditorState.create({
      doc: value,
      extensions,
    });

    view = new EditorView({
      state,
      parent: container,
    });
  }

  /** Only what differs, so that the cursor and the scroll position stay */
  function difference(before: string, after: string) {
    const shorter = Math.min(before.length, after.length);
    let from = 0;
    while (from < shorter && before[from] === after[from]) from++;
    let same = 0;
    while (same < shorter - from && before.at(-1 - same) === after.at(-1 - same)) same++;
    return { from, to: before.length - same, insert: after.slice(from, after.length - same) };
  }

  onMount(() => {
    createEditor();
  });

  /** Puts the cursor where something was found */
  export function goTo(path: Finding['path']) {
    if (!view) return;
    const { from, to } = nodeAt(view.state, path);
    view.dispatch({
      selection: { anchor: from, head: to },
      effects: EditorView.scrollIntoView(from, { y: 'center' }),
    });
    view.focus();
  }

  onDestroy(() => {
    view?.destroy();
  });

  // Update editor content when value changes externally
  $effect(() => {
    if (view && value !== view.state.doc.toString()) {
      isUpdatingFromExternal = true;
      view.dispatch({ changes: difference(view.state.doc.toString(), value) });
      isUpdatingFromExternal = false;
    }
  });

  // After the text has changed: underline what the list below the editor says, or the place where the JSON breaks
  $effect(() => {
    if (!view || language !== 'json') return;
    void value;
    const { state } = view;
    const broken = jsonParseLinter()(view);
    const diagnostics: Diagnostic[] =
      broken.length > 0
        ? broken
        : findings.map(({ path, message, severity }) => ({
            ...nodeAt(state, path),
            message,
            severity: ({ error: 'error', hint: 'warning', question: 'info' } as const)[severity],
          }));
    view.dispatch(setDiagnostics(state, diagnostics));
  });
</script>

<div class="editor-container" bind:this={container}></div>

<style>
  .editor-container {
    height: 100%;
    width: 100%;
    overflow: hidden;
    background: var(--bg-primary);
    border-radius: 0.375rem;
    border: 1px solid var(--border);
  }

  .editor-container :global(.cm-editor) {
    height: 100%;
  }
</style>
