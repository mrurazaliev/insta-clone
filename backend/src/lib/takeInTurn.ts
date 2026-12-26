// The order of the feed (R-068): so many of those the viewer follows, then one of a stranger.
export const followedInTurn = 2;

// Takes `size` rows from the two queues in turn. `turn` is how many of the followed were shown since the last stranger.
// When one queue is empty, the other goes on alone.
export function takeInTurn<Row>(followed: Row[], strangers: Row[], turn: number, size: number) {
  const shown: Row[] = [];
  let [mine, others] = [0, 0];
  while (shown.length < size && (mine < followed.length || others < strangers.length)) {
    if (others < strangers.length && (turn === followedInTurn || mine === followed.length)) {
      shown.push(strangers[others++]!);
      turn = 0;
    } else {
      shown.push(followed[mine++]!);
      turn = Math.min(turn + 1, followedInTurn);
    }
  }
  return { shown, mine, others, turn, more: mine < followed.length || others < strangers.length };
}
