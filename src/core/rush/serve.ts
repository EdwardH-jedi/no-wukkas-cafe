// Day 2 at the pass: handing a made drink to a customer, judging it against their order, hand-backs
// (wrong drink, wrong milk) and setting a misheard ticket straight, and the reactions from the
// customer and Gaz. Split out of core/rush.ts and core/rushListening.ts with no behaviour change.

import { answerFor, wrongFields } from '../../sim/listening';
import { addFrustration } from '../../sim/owner';
import { PERFECT_TIP } from '../../sim/bench';
import { evaluateServe, reactionFor, REJECT_PENALTY, type MadeDrink } from '../../sim/rush';
import { aboutDrink, isMilkDrink } from '../../sim/recipes';
import { returnReady, takeReady } from '../barista';
import { eventHandedBack, regularServed } from './events';
import { customerSay, forgetCustomer, gaz, varsFor } from './speech';
import { customerByKey, setState, type Rush, type RushCustomer } from './state';

/**
 * A handed-back drink that matches its ticket means the ticket was wrong: a listening mistake.
 * They set you straight at the pass (naming the milk if that was it) and the ticket is
 * corrected; the cost was the wasted drink, the time and their patience. Returns false when the
 * drink simply didn't match the ticket (a making mistake, not a listening one).
 */
export function fixMisheardTicket(
  r: Rush,
  c: RushCustomer,
  drink: MadeDrink,
  wrongMilk: boolean,
): boolean {
  const t = c.heard;
  if (!t) return false;
  const matchesTicket =
    drink.type === t.type && (!isMilkDrink(drink.type) || drink.milkType === (t.milk ?? 'full'));
  if (!matchesTicket || wrongFields(t, c.order).length === 0) return false;
  if (wrongMilk) {
    const text = answerFor(c.def.answers, c.order, 'milk');
    customerSay(r, c, `${c.def.id}.answer.milk`, text, 'annoyed', 'order');
  }
  c.heard = { ...c.order };
  r.events.push({ type: 'ticketFixed', customer: c.key });
  gaz(r, 'rush.misheard', 'react', varsFor(c, drink.type));
  return true;
}

/** "That's not mine, I ordered a …", about the drink they did order. */
function rejectedLine(c: RushCustomer): string {
  const { type } = c.order;
  const { rejected } = c.def.lines;
  if (type === 'flatWhite' || type === 'longBlack') return rejected[type];
  return aboutDrink(rejected[isMilkDrink(type) ? 'flatWhite' : 'longBlack'], type);
}

/** Hand the drink on the pass to the customer with this key. */
export function serve(r: Rush, key: string): void {
  const b = r.barista;
  const c = customerByKey(r, key);
  if (!b.ready || !c || c.state !== 'waiting') return;
  const drink = takeReady(b, []);
  if (!drink) return;
  const judged = evaluateServe(c.order, drink, {
    waited: r.time - (c.registerAt ?? r.time),
    patience: c.maxPatience,
    tolerance: c.def.tolerance,
    tipCents: c.def.tipCents,
  });
  // Shift events (week mode) leave them a little happier or crosser with the same drink.
  const result =
    judged.accepted && c.eventSatisfaction !== 0
      ? {
          ...judged,
          satisfaction: Math.round(
            Math.min(100, Math.max(0, judged.satisfaction + c.eventSatisfaction)),
          ),
        }
      : judged;
  if (!result.accepted) {
    // They hand it back: it stays on the pass, still cooling, and their patience takes a hit
    // (past zero, they walk out this step, as if they had run out waiting).
    returnReady(b, drink);
    c.rejected++;
    c.patience -= c.maxPatience * REJECT_PENALTY;
    c.reaction = 'annoyed';
    const wrongMilk = result.complaints.includes('wrongMilk');
    customerSay(
      r,
      c,
      wrongMilk ? `${c.def.id}.rejectedMilk` : `${c.def.id}.rejected`,
      wrongMilk ? c.def.lines.rejectedMilk : rejectedLine(c),
      'annoyed',
      'order',
    );
    // A listening mistake, the wrong milk (drink made for someone else), or the wrong drink.
    if (!fixMisheardTicket(r, c, drink, wrongMilk))
      gaz(r, wrongMilk ? 'rush.wrongMilk' : 'rush.wrongDrink', 'react', varsFor(c, drink.type));
    // Not for someone this hand-back sends out: their event would be dropped before it showed.
    if (wrongMilk && c.patience > 0) eventHandedBack(r, c);
    addFrustration(r.owner, 0.8);
    r.streak.good = 0;
    r.streak.bad++;
    if (r.streak.bad === 2) gaz(r, 'rush.streakBad', 'react');
    r.events.push({ type: 'rejected', customer: c.key });
    return;
  }
  c.outcome = 'served';
  if (drink.perfectShot && result.correct) result.tipCents += PERFECT_TIP;
  c.result = result;
  regularServed(r, c, result.correct);
  setState(c, 'leaving');
  forgetCustomer(r, c, true);
  r.records.push({
    customer: c.def.id,
    accepted: true,
    correct: result.correct,
    waited: r.time - (c.registerAt ?? r.time),
    satisfaction: result.satisfaction,
    tipCents: result.tipCents,
  });
  r.events.push({ type: 'served', customer: c.key, result });
  r.events.push({ type: 'sfx', id: result.satisfaction >= 60 ? 'good' : 'bad' });

  // What the customer says: delighted, a specific grumble, or a shrug.
  const lines = c.def.lines;
  // Their "no heart" lines are about hearts: a missed tulip or rosetta gets a shrug and the card.
  const otherArt = c.order.art !== undefined && c.order.art !== 'heart';
  const grumble = result.complaints
    .filter((k) => !(k === 'noHeart' && otherArt))
    .map((k) => lines.complaint[k])
    .find((t) => t !== undefined);
  const good = result.satisfaction >= 75 && result.correct;
  c.reaction = good ? 'pleased' : result.satisfaction < 45 ? 'annoyed' : 'neutral';
  if (good) {
    const k = reactionFor(drink, c.order);
    customerSay(r, c, `${c.def.id}.happy.${k}`, lines.happy[k], 'pleased', 'order');
  } else if (grumble) customerSay(r, c, `${c.def.id}.complaint`, grumble, 'annoyed', 'order');
  else customerSay(r, c, `${c.def.id}.okay`, lines.okay, 'neutral', 'order');

  // Gaz: the specific miss first, then quality, then the occasional compliment.
  const v = varsFor(c, drink.type);
  if (result.complaints.includes('notHotEnough')) gaz(r, 'rush.notHotEnough', 'react', v);
  else if (result.complaints.includes('noHeart') && !otherArt) gaz(r, 'rush.noHeart', 'react', v);
  else if (result.complaints.includes('lukewarm')) gaz(r, 'rush.coldDrink', 'react', v);
  else if (result.satisfaction < 45) gaz(r, 'rush.poorServe', 'react', v);
  else if (result.satisfaction >= 85 && r.praised++ % 2 === 0) gaz(r, 'rush.goodServe', 'react', v);

  if (good) {
    r.streak.good++;
    r.streak.bad = 0;
    addFrustration(r.owner, -0.5);
    if (r.streak.good === 3) gaz(r, 'rush.streakGood', 'react');
  } else if (result.satisfaction < 50) {
    r.streak.good = 0;
    r.streak.bad++;
    addFrustration(r.owner, 0.6);
    if (r.streak.bad === 2) gaz(r, 'rush.streakBad', 'react');
  }
}
