# Industry guide: B2B lead scoring and cold outreach

Practical notes for using this engine responsibly. Not legal advice.

## What a lead score is for

A score decides **the order of calls**, not whether a business deserves a call. Use it to get to likely buyers first: an expiring contract, a recent incident, a named decision maker you can reach. Look again at COLD leads when their situation changes; the score is only as current as the notes.

## Keeping a rubric honest

- **Points should reflect what predicts a sale.** Start with the team's judgment, then compare tiers with what actually closed. The HVAC rubric in this repo is an example that hasn't been calibrated.
- **Watch for phrases that mean the opposite.** "No incidents reported" and "happy with current vendor" shouldn't score. Negation handling covers the common forms; add a test when you find a new one.
- **Don't score on protected traits or proxies for them.** Score the business situation, not who owns the business.

## Cold email: CAN-SPAM basics (United States)

`lse draft` won't render a draft without these:

- **Who you are.** The sender's real name and company.
- **A valid postal address** for the sender (a street address, a registered PO box or a private mailbox).
- **A clear way to opt out**, either an `https://` unsubscribe link or a reply-STOP line.

What the sender still has to do:

- **Honor opt-outs within 10 business days**, keep them on a suppression list, and don't sell or transfer the addresses.
- **Use a subject line that matches the message.** The default subject is "<service> for <company>"; don't change it to something misleading.
- **Know the rules where your recipients are.** Canada (CASL) and the EU and UK (GDPR, PECR) are stricter than CAN-SPAM about B2B cold email. Some require consent first.

## Data you shouldn't use

- Lead lists bought or scraped from sources whose terms forbid it.
- Personal phone numbers or home addresses of contacts.
- Anything from a breach.
