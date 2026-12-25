/* openLitfass config: the words of the result bar (assets/resultbar.js).
   No DOM. */

/* how long the count has to stay the same until it is announced */
const ANNOUNCE_DELAY = 1000;

const counted = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * The status in the bar.
 *
 * @param {number} problems
 * @param {number} notes
 * @param {boolean} untouched the form is empty and the user has not typed into
 *   it: its problems are what is still to fill in, not errors
 */
function statusText(problems, notes, untouched) {
	if (problems && untouched) return `${counted(problems, 'required field')} to fill in`;
	if (problems) return counted(problems, 'problem');
	if (notes) return counted(notes, 'note');
	return 'Ready';
}

/**
 * What the bar says about the file.
 *
 * @param {{ instance: boolean, saved: boolean }} now whether an instance is
 *   loaded and the changes are saved to it
 */
function fileState(now) {
	if (now.saved) return 'changes saved to the loaded instance';
	return now.instance ? 'not in the loaded instance' : 'changes kept in this browser';
}

export { ANNOUNCE_DELAY, fileState, statusText };
