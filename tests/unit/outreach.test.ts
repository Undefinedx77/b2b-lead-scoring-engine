import { describe, expect, it } from 'vitest';
import { OutreachError, renderOutreachEmail, type SenderIdentity } from '../../src/core/outreach.js';
import { processLead, type ScoredLead } from '../../src/core/pipeline.js';
import { readJson, SECURITY } from '../helpers.js';

const leads = readJson<Record<string, unknown>[]>('examples/sample-data/leads.sample.json');
const lead = (company: string): ScoredLead => {
  const r = processLead(leads.find((l) => l['company'] === company), SECURITY);
  if (!r.ok) throw new Error('bad sample');
  return r.value;
};
const sender: SenderIdentity = { senderName: 'Sam Sender', senderCompany: 'Example Patrol Co', postalAddress: '100 Example St, Sampleton, CA 00000' };

describe('outreach drafts (CAN-SPAM basics)', () => {
  it('identifies the sender, includes the postal address and a reply-STOP opt-out', () => {
    const d = renderOutreachEmail(lead('Greenleaf Wellness Dispensary'), sender, 'physical security services');
    expect(d.to).toBe('ops@greenleaf.example.com');
    expect(d.subject).toBe('physical security services for Greenleaf Wellness Dispensary');
    expect(d.body).toContain('Hi Jordan,');
    expect(d.body).toContain('licensed or regulated premises with a security requirement');
    expect(d.body).toContain('Sam Sender\nExample Patrol Co\n100 Example St, Sampleton, CA 00000');
    expect(d.body).toContain('reply STOP');
  });

  it('uses an https unsubscribe link when given', () => {
    const d = renderOutreachEmail(lead('Greenleaf Wellness Dispensary'), { ...sender, unsubscribeUrl: 'https://example.com/u/1' }, 'x');
    expect(d.body).toContain('unsubscribe here: https://example.com/u/1');
    expect(() => renderOutreachEmail(lead('Greenleaf Wellness Dispensary'), { ...sender, unsubscribeUrl: 'http://example.com/u' }, 'x')).toThrow(/https/);
  });

  it('falls back to a generic greeting and hook when there is no name or signal', () => {
    const d = renderOutreachEmail(lead('Metro Freight Hub'), sender, 'patrol services');
    expect(d.to).toBeNull();
    expect(d.body.startsWith('Hello,\n\nI work with companies like Metro Freight Hub on patrol services.')).toBe(true);
  });

  it.each([
    ['senderName', { senderName: ' ' }],
    ['senderCompany', { senderCompany: '' }],
    ['postalAddress', { postalAddress: '{{postal_address}}' }],
    ['postalAddress', { postalAddress: '<your address>' }],
    ['senderName', { senderName: '[Your Name]' }],
    ['unsubscribeUrl', { unsubscribeUrl: '' }],
  ])('refuses to render with a missing or placeholder %s', (field, patch) => {
    expect(() => renderOutreachEmail(lead('Greenleaf Wellness Dispensary'), { ...sender, ...patch }, 'x')).toThrow(OutreachError);
    expect(() => renderOutreachEmail(lead('Greenleaf Wellness Dispensary'), { ...sender, ...patch }, 'x')).toThrow(field);
  });
});
