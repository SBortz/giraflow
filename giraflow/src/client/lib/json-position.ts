import { ensureSyntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';

type Node = NonNullable<ReturnType<typeof ensureSyntaxTree>>['topNode'];

/** Where something is in the text, for example ['timeline', 3, 'producedBy']. If it is missing, where it would be */
export function nodeAt(state: EditorState, path: (string | number)[]): { from: number; to: number } {
  const tree = ensureSyntaxTree(state, state.doc.length, 1000);
  let node: Node | null | undefined = tree?.topNode.firstChild;
  for (const key of path) {
    const next: Node | undefined = node ? childOf(state, node, key) : undefined;
    if (!next) break;
    node = next;
  }
  if (!node) return { from: 0, to: 0 };
  // Not a whole element, only what names it
  if (node.name === 'Object') {
    const named = childOf(state, node, 'name');
    if (named) return { from: named.from, to: named.to };
  }
  return node.name === 'Object' || node.name === 'Array'
    ? { from: node.from, to: node.from + 1 }
    : { from: node.from, to: node.to };
}

function childOf(state: EditorState, node: Node, key: string | number): Node | undefined {
  let index = 0;
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (typeof key === 'number') {
      if (/^(Object|Array|String|Number|True|False|Null)$/.test(child.name) && index++ === key) return child;
    } else if (child.name === 'Property') {
      const name = child.getChild('PropertyName');
      if (name && state.sliceDoc(name.from + 1, name.to - 1) === key) return child.lastChild ?? child;
    }
  }
  return undefined;
}
