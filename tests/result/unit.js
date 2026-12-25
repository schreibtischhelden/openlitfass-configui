/* Unit tests of the words of the result bar (site/assets/resulttext.js). */
import { fileState, statusText } from '../../site/assets/resulttext.js';
import { eq, test } from '../sourcetest/harness.js';

test('result bar: a file without problems is ready, notes are counted', () => {
	eq(statusText(0, 0, false), 'Ready');
	eq(statusText(0, 0, true), 'Ready');
	eq(statusText(0, 2, false), '2 notes');
});

test('result bar: problems are counted, those of an untouched form are still to fill in', () => {
	eq(statusText(1, 0, false), '1 problem');
	eq(statusText(3, 1, false), '3 problems');
	eq(statusText(2, 0, true), '2 required fields to fill in');
});

test('result bar: the state of the file says where the changes are kept', () => {
	eq(fileState({ instance: false, saved: false }), 'changes kept in this browser');
	eq(fileState({ instance: true, saved: false }), 'not in the loaded instance');
	eq(fileState({ instance: true, saved: true }), 'changes saved to the loaded instance');
});
