import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Sessie 509 — Tafelchat scrolt automatisch naar beneden', () => {
  it('koppelt een scroll-ref aan live-chat-messages en zet scrollTop op scrollHeight bij nieuwe berichten', () => {
    const source = readFileSync(
      resolve(__dirname, '../src/network/LiveBridgeTable.tsx'),
      'utf8'
    );
    expect(source).toContain('chatMessagesContainerRef');
    expect(source).toContain('scrollTop = el.scrollHeight');
    expect(source).toContain('ref={chatMessagesContainerRef}');
  });
});
