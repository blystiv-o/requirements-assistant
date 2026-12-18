import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractTextFromADF } from '../src/adf.js';

const paragraph = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

test('returns empty string for missing description', () => {
  assert.equal(extractTextFromADF(null), '');
  assert.equal(extractTextFromADF(undefined), '');
});

test('keeps headings, paragraphs and hard breaks', () => {
  const adf = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Task creation' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Line one' }, { type: 'hardBreak' }, { type: 'text', text: 'Line two' }] },
    ],
  };
  assert.equal(extractTextFromADF(adf), 'Task creation\nLine one\nLine two');
});

test('numbers ordered lists and indents nested lists', () => {
  const adf = {
    type: 'doc',
    content: [{
      type: 'orderedList',
      attrs: { order: 1 },
      content: [
        { type: 'listItem', content: [paragraph('The user can create a task')] },
        {
          type: 'listItem',
          content: [
            paragraph('Title rules'),
            { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph('Max 100 chars')] }] },
          ],
        },
      ],
    }],
  };
  assert.equal(extractTextFromADF(adf), '1. The user can create a task\n2. Title rules\n  - Max 100 chars');
});

test('renders mentions, links and table rows', () => {
  const adf = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'mention', attrs: { text: '@Ann' } }, { type: 'text', text: ' see ' }, { type: 'inlineCard', attrs: { url: 'https://x.test' } }] },
      {
        type: 'table',
        content: [{
          type: 'tableRow',
          content: [
            { type: 'tableHeader', content: [paragraph('Field')] },
            { type: 'tableHeader', content: [paragraph('Rule')] },
          ],
        }],
      },
    ],
  };
  assert.equal(extractTextFromADF(adf), '@Ann see https://x.test\nField | Rule');
});
