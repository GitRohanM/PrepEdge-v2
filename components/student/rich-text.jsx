// The coach replies in Markdown. This covers what it uses and never inserts HTML.
function inline(text) {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^\s*](?:[^*\n]*[^\s*])?\*)/g).map((part, i) => {
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;
const DIVIDER = /^\s*([-*_])\1{2,}\s*$/;

function blocks(text) {
  const result = [];
  for (const raw of text.split('\n')) {
    const line = DIVIDER.test(raw) ? '' : raw.replace(/^\s*>\s?/, '');
    const type = BULLET.test(line) ? 'ul' : NUMBER.test(line) ? 'ol' : /^#{1,6}\s/.test(line) ? 'heading' : line.trim() ? 'p' : null;
    const last = result.at(-1);
    if (type === null) result.push({ type });
    else if (type !== 'heading' && last?.type === type) last.lines.push(line);
    else result.push({ type, lines: [line] });
  }
  return result.filter(block => block.type);
}

export function RichText({ text }) {
  // Odd pieces are inside ``` fences. A reply can end before its last fence closes.
  return text.split(/```(?:[\w+#-]*\n)?/).map((piece, i) => {
    if (i % 2) return <pre key={i} tabIndex={0}><code>{piece.replace(/\n$/, '')}</code></pre>;
    return blocks(piece).map(({ type, lines }, j) => {
      const key = i + '-' + j;
      if (type === 'heading') return <p key={key}><strong>{inline(lines[0].replace(/^#+\s*/, '').replaceAll('**', ''))}</strong></p>;
      if (type === 'p') return <p key={key}>{lines.map((line, k) => <span key={k}>{k > 0 && <br />}{inline(line)}</span>)}</p>;
      const List = type;
      return (
        <List key={key} start={type === 'ol' ? Number(lines[0].match(/\d+/)[0]) : undefined}>
          {lines.map((line, k) => <li key={k}>{inline(line.replace(type === 'ol' ? NUMBER : BULLET, ''))}</li>)}
        </List>
      );
    });
  });
}
