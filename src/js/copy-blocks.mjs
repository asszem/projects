const bullet = /^ {0,3}-[^\S\r\n]+(\S.*)$/;

export function copyBlocks(copy) {
  const blocks = [];
  for (const text of [].concat(copy)) {
    let block;
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) {
        block = undefined;
        continue;
      }
      const item = line.match(bullet);
      const tag = item ? 'ul' : 'p';
      if (block?.tag !== tag) {
        block = { tag, lines: [] };
        blocks.push(block);
      }
      block.lines.push(item ? item[1] : line);
    }
  }
  return blocks;
}

export function withoutBulletMarker(line) {
  return line.replace(bullet, '$1');
}
