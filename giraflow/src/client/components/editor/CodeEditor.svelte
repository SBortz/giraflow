<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { EditorState } from '@codemirror/state';
  import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars, drawSelection, highlightActiveLine } from '@codemirror/view';
  import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
  import { syntaxHighlighting, defaultHighlightStyle, bracketMatching, foldGutter, foldKeymap } from '@codemirror/language';
  import { search, searchKeymap } from '@codemirror/search';
  import { html } from '@codemirror/lang-html';
  import { json } from '@codemirror/lang-json';

  interface Props {
    language: 'json' | 'html';
    value: string;
    onChange: (value: string) => void;
    onSave?: () => void;
  }

  let { language, value, onChange, onSave }: Props = $props();

  let container: HTMLDivElement;
  let view: EditorView | null = null;

  // Track if we're currently updating from external
  let isUpdatingFromExternal = false;

  function createEditor() {
    const extensions = [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightSpecialChars(),
      history(),
      foldGutter(),
      drawSelection(),
      EditorState.allowMultipleSelections.of(true),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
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
