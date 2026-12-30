/** Reads an answer that arrives bit by bit, as one piece of JSON per line. */
export async function* readLines(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let unfinished = '';
  for (let done = false; !done;) {
    const piece = await reader.read();
    done = piece.done;
    unfinished += decoder.decode(piece.value, { stream: !done });
    const lines = unfinished.split('\n');
    unfinished = lines.pop();
    for (const line of lines) if (line) yield JSON.parse(line);
  }
}
