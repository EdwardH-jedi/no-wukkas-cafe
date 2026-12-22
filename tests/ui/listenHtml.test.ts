import { describe, expect, it } from 'vitest';
import { ORDER_LINES } from '../../src/data/orders';
import { cueSpans, type OrderLine } from '../../src/sim/listening';
import type { Order } from '../../src/sim/rush';
import { marked as posMarked } from '../../src/ui/pos';
import {
  choiceOrder,
  feedbackHtml,
  freshChoice,
  listensText,
  marked,
  missedText,
  resultHtml,
  roundHtml,
} from '../../src/ui/listenHtml';

const line = (id: string): OrderLine =>
  Object.values(ORDER_LINES)
    .flat()
    .find((l) => l.id === id) as OrderLine;
const FW: Order = { type: 'flatWhite', milk: 'full', extraHot: false, heart: false };

describe('the choice', () => {
  it('has no drink at first, and leaves the rest as unsaid', () => {
    expect(choiceOrder(freshChoice())).toBeNull();
    expect(choiceOrder({ ...freshChoice(), drink: 'flatWhite' })).toEqual(FW);
  });

  it('drops the milk, heat and heart picked before switching to a long black', () => {
    expect(
      choiceOrder({ drink: 'longBlack', milk: 'oat', temp: 'extraHot', heart: 'yes' }),
    ).toEqual({ type: 'longBlack', milk: null, extraHot: false, heart: false });
  });
});

describe('feedback', () => {
  it('says it was right, with the key words marked and nothing missed', () => {
    const html = feedbackHtml(line('mei.4'), line('mei.4').order, 'Mei');
    expect(html).toContain('data-wrong=""');
    expect(html).toContain('Spot on');
    expect(html).toContain('<mark class="">extra hot</mark>');
    expect(html).not.toContain('class="miss"');
  });

  it('names each missed part and marks its words', () => {
    const html = feedbackHtml(line('priya.6'), FW, 'Priya');
    expect(html).toContain('data-wrong="milk,temp,heart"');
    expect(html).toContain('You missed the milk, the temperature and the heart.');
    expect(html).toContain('<mark class="miss">Soy</mark>');
    expect(html).toContain('<b>soy</b>, not full cream');
  });

  it('a wrong drink is the only miss', () => {
    const html = feedbackHtml(line('karen.2'), FW, 'Karen');
    expect(html).toContain('data-wrong="drink"');
    expect(html).toContain('<b>long black</b>, not a flat white');
  });

  it('marks every order the way the register does', () => {
    for (const l of Object.values(ORDER_LINES).flat())
      for (const wrong of [[], ['drink'], ['milk', 'temp', 'heart']] as const)
        expect(marked(l.text, cueSpans(l), wrong)).toBe(posMarked(l.text, cueSpans(l), wrong));
  });

  it('holds the whole sentence, word for word', () => {
    for (const l of Object.values(ORDER_LINES).flat()) {
      const said = /data-said>(.*?)<\/span>”/s.exec(feedbackHtml(l, FW, 'x'))?.[1] ?? '';
      const text = said
        .replace(/<[^>]+>/g, '')
        .replaceAll('&#39;', "'")
        .replaceAll('&quot;', '"')
        .replaceAll('&amp;', '&');
      expect(text).toBe(l.text);
    }
  });
});

describe('the words on the screen', () => {
  it('counts the listens', () => {
    expect(listensText(1)).toContain('Listened once');
    expect(listensText(2)).toContain('Listened twice');
    expect(listensText(5)).toContain('Listened 5 times');
  });

  it('lists what was missed', () => {
    expect(missedText(['milk'])).toBe('the milk');
    expect(missedText(['milk', 'heart'])).toBe('the milk and the heart');
  });

  it('says the voice is the browser’s, not a recording', () => {
    expect(roundHtml()).toContain('your browser’s own voice, not a recording');
  });

  it('owns up in the result when orders were read, not heard', () => {
    expect(resultHtml(2, 0, '/')).not.toContain('read');
    expect(resultHtml(2, 1, '/')).toContain('You read 1 of them');
    expect(resultHtml(2, 3, '/')).toContain('You read them all');
  });
});
