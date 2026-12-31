import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

export function openMaskedPrompt() {
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (hidden) return callback();
      process.stdout.write(chunk, encoding, callback);
    }
  });
  const prompt = createInterface({ input: process.stdin, output, terminal: true });

  return {
    question: label => prompt.question(label),
    async secret(label) {
      hidden = true;
      process.stdout.write(label);
      try {
        return await prompt.question('');
      } finally {
        process.stdout.write('\n');
        hidden = false;
      }
    },
    close: () => prompt.close()
  };
}
