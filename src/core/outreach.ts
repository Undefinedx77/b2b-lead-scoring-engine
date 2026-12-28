// A first-touch email draft for a scored lead. Drafts only: nothing in this repo sends email.
//
// Built to the US CAN-SPAM basics: the sender's real name and company, a valid postal address,
// a plain way to opt out, and no subject line that misrepresents the message. Rendering refuses
// to produce a draft that is missing any of them. Opt-out requests must be honored within 10
// business days; that is the sender's process, documented in docs/INDUSTRY-GUIDE.md.

import type { ScoredLead } from './pipeline.js';

export interface SenderIdentity {
  readonly senderName: string;
  readonly senderCompany: string;
  readonly postalAddress: string;
  /** An unsubscribe link. Without one, the draft tells the reader to reply STOP. */
  readonly unsubscribeUrl?: string;
}

export interface OutreachDraft {
  readonly to: string | null;
  readonly subject: string;
  readonly body: string;
}

export class OutreachError extends Error {
  override readonly name = 'OutreachError';
}

const PLACEHOLDER = /\{\{[^}]*\}\}|<[^>]*>|\[[^\]]*\]/;

function required(name: string, value: string): string {
  const v = value.trim();
  if (!v) throw new OutreachError(`${name} is required (CAN-SPAM: the sender must be identified)`);
  if (PLACEHOLDER.test(v)) throw new OutreachError(`${name} still contains a placeholder`);
  return v;
}

export function renderOutreachEmail(s: ScoredLead, sender: SenderIdentity, serviceName: string): OutreachDraft {
  const name = required('senderName', sender.senderName);
  const company = required('senderCompany', sender.senderCompany);
  const address = required('postalAddress', sender.postalAddress);
  let optOut = 'If you would rather not hear from me, reply STOP and I will not contact you again.';
  if (sender.unsubscribeUrl !== undefined) {
    const url = required('unsubscribeUrl', sender.unsubscribeUrl);
    if (!/^https:\/\/\S+$/.test(url)) throw new OutreachError('unsubscribeUrl must be an https:// link');
    optOut = `To stop hearing from me, unsubscribe here: ${url}`;
  }
  const greeting = s.lead.decisionMaker ? `Hi ${s.lead.decisionMaker.split(/\s+/)[0]},` : 'Hello,';
  const reason = s.result.signals[0]?.reason.toLowerCase();
  const hook = reason ? `I noticed a likely fit for ${serviceName}: ${reason}.` : `I work with companies like ${s.lead.company} on ${serviceName}.`;
  const body = [
    greeting,
    '',
    hook,
    `Would a 15-minute call next week be useful to see whether we can help ${s.lead.company}?`,
    '',
    name,
    company,
    address,
    '',
    optOut,
  ].join('\n');
  return { to: s.lead.email, subject: `${serviceName} for ${s.lead.company}`, body };
}
