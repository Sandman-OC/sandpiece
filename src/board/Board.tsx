// The board for one game against the computer or one puzzle, drawn from the
// player's view only: the other seat's side at the top, the player's below, the card zoom
// and the game log at the side, with the Suggestions panel above them when it
// is on. On a phone held sideways the side panel opens from the Log or Plays
// button instead, under the game's seed, and a card pressed and held shows
// enlarged.
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { MatchFinishReason, ProjectedCard, ProjectedPlayerState } from '@tcg/op-engine';
import { otherSeat, type GameCommand, type Move } from '../engine/adapter.ts';
import type { BoardSnapshot, GameSettings } from '../game/protocol.ts';
import { Card, HoldCardContext } from './Card.tsx';
import { catalogCard, moveSource } from './cards.ts';
import type { DealtList } from '../field/deal.ts';
import { DealtListText } from './DealtList.tsx';
import { GameLog } from './GameLog.tsx';
import { boardLog, counterFromTrash, ordinal, speak, type LogLine, type LogNames } from './logWords.ts';
import { Plays, suggestedSource } from './Plays.tsx';
import type { Coach } from '../game/coach.ts';
import { Prompt } from './Prompt.tsx';
import { Zoom } from './Zoom.tsx';

const CHARACTER_SLOTS = 5;

/** A replay overlaps a hand too long for one row by as much as its count needs (replays.css). */
function handCount(cards: number): CSSProperties {
  return { '--hand-count': cards } as CSSProperties;
}

const PHASES: Record<string, string> = {
  setup: 'Setup',
  refresh: 'Refresh phase',
  draw: 'Draw phase',
  don: 'DON!! phase',
  main: 'Main phase',
  battle: 'Battle',
  end: 'End phase',
  finished: 'Finished',
};

// Keyed by the engine's own finish reasons, so a reason it adds fails the
// type check here instead of reaching the screen as a code word.
const FINISH: Record<MatchFinishReason, (loser: string) => string> = {
  leaderDamage: (loser) => `${loser} took damage with no Life left.`,
  emptyDeck: (loser) => `${loser} had no cards left in the deck.`,
  concession: (loser) => `${loser} conceded.`,
  effectWin: () => "A card's effect won the game.",
  judgeDecision: () => "A judge's decision settled the game.",
  draw: () => 'The game ended in a draw.',
};

/**
 * What a mode other than a game against the computer puts on the board in
 * place of the game's own controls, such as a puzzle's.
 */
export interface BoardChrome {
  /** Names the other seat: "The opponent". */
  opponent: string;
  /** Takes the place of the seed, restart, new game and concede controls. */
  controls: ReactNode;
  /** A dialog over the board, in place of the game-over dialog. */
  dialog: { label: string; content: ReactNode } | null;
  /**
   * Set for a replay: the board only shows a position. It offers no moves,
   * shows the player's question without its answers, opens the other side's
   * Life when its cards are face up, and marks the log lines that are new
   * since the step before, the snapshot given here.
   */
  replay?: {
    before: BoardSnapshot | null;
    bar: ReactNode;
    /** Shown at the head of the side panel, above the card zoom, such as a replay review. */
    side?: ReactNode;
    /** The game log to show, for a replay read from elsewhere whose log is not the engine's. */
    log?: { lines: LogLine[]; newLines: ReadonlySet<string> };
  };
}

interface BoardProps {
  snapshot: BoardSnapshot & { settings?: GameSettings };
  received: number;
  onPlay: (command: GameCommand) => void;
  onRestart?: () => void;
  onNewGame?: () => void;
  /** Shown on the game-over dialog when the game's replay is saved. */
  onWatchReplay?: () => void;
  /** The tournament list the computer was dealt, named on the game-over dialog only. */
  computerList?: DealtList | null;
  chrome?: BoardChrome;
  /** Whether the Suggestions switch is on, in a game against the computer; unset, the board offers no switch. */
  suggestions?: boolean;
  onSuggestions?: (on: boolean) => void;
  /** What the Suggestions panel shows while it is on. */
  coach?: Coach | null;
}

export function Board({
  snapshot,
  received,
  onPlay,
  onRestart,
  onNewGame,
  onWatchReplay,
  computerList,
  chrome,
  suggestions,
  onSuggestions,
  coach,
}: BoardProps) {
  const { view, seat, moves } = snapshot;
  const [focused, setFocused] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [openTrash, setOpenTrash] = useState<'mine' | 'theirs' | 'their-life' | null>(null);
  const replay = chrome?.replay;
  const [held, setHeld] = useState<string | null>(null);
  // On a phone held sideways, which of the side panel's views is open over the board.
  const [panel, setPanel] = useState<'log' | 'plays' | null>(null);
  const [conceding, setConceding] = useState(false);
  const opponent = chrome?.opponent ?? 'The computer';
  const me = view.players[seat];
  const them = view.players[otherSeat(seat)];
  const prompt = view.prompts.find((p) => p.seat === seat) ?? null;
  const names: LogNames = { me: me.playerName, them: them.playerName, opponent };
  const say = (text: string) => speak(text, names);
  const engineLog = useMemo(
    () =>
      boardLog(view.logs, snapshot.battles, names, counterFromTrash(view.players, catalogCard)),
    [view.logs, view.players, snapshot.battles, opponent],
  );
  const logLines = replay?.log?.lines ?? engineLog;
  // A line is new when the step before had no line with its id and words: a
  // turn's folded start line keeps its id as its draw and DON!! arrive.
  const before = replay?.before;
  const newLines = useMemo(() => {
    if (replay?.log) return replay.log.newLines;
    if (!before) return undefined;
    const old = new Set(
      boardLog(before.view.logs, before.battles, names, counterFromTrash(before.view.players, catalogCard)).map(
        (line) => `${line.id}\n${line.text}`,
      ),
    );
    return new Set(logLines.filter((line) => !old.has(`${line.id}\n${line.text}`)).map((line) => line.id));
  }, [before, logLines, replay?.log]);

  const bySource = useMemo(() => {
    const map = new Map<string, Move[]>();
    for (const m of moves) {
      const source = moveSource(m);
      if (!source) continue;
      map.set(source, [...(map.get(source) ?? []), m]);
    }
    return map;
  }, [moves]);
  const general = moves.filter((m) => moveSource(m) === null && m.command.type !== 'resolvePrompt');
  const selectedMoves = selected ? (bySource.get(selected) ?? []) : [];
  const attacks = new Map<string, Move>();
  for (const m of selectedMoves) if (m.command.type === 'declareAttack') attacks.set(m.command.targetId, m);

  const play = (command: GameCommand) => {
    setSelected(null);
    onPlay(command);
  };
  const select = (instanceId: string | null) => setSelected((now) => (now === instanceId ? null : instanceId));

  // How a card on the board responds to a click: a target of the selected
  // attacker attacks it; a card of the player's with moves is selected.
  // The card the top suggested play uses, edged on the board while it stands for the decision shown.
  const showPlays = !chrome && !!suggestions && !!coach;
  const topPlay = showPlays ? coach.plays?.suggestions?.moves[0] : undefined;
  const suggested = topPlay ? suggestedSource(topPlay.decision, moves) : null;
  const interact = (card: ProjectedCard | null) => {
    if (!card?.instanceId) return {};
    const id = card.instanceId;
    const mark = id === suggested ? { suggested: true } : {};
    const attack = attacks.get(id);
    if (attack) return { state: 'target' as const, onClick: () => play(attack.command), ...mark };
    if (bySource.has(id)) {
      return { state: selected === id ? ('selected' as const) : ('playable' as const), onClick: () => select(id), ...mark };
    }
    return mark;
  };

  const finished = view.status === 'finished';
  const yourTurn = view.activeSeat === seat;
  // Each player's turns are counted on their own: going second, the
  // player's first turn is game turn 2.
  const ownTurn = snapshot.turnsStarted[view.activeSeat];
  const whose = yourTurn ? 'Your' : `${opponent}'s`;
  const turnLabel = `Turn ${view.turnNumber} · ${whose} ${ordinal(ownTurn)} turn · ${PHASES[view.phase] ?? view.phase}`;
  // Rule 6-5-6-1: neither player can battle on their own first turn.
  const firstTurnNote =
    view.status === 'active' && ownTurn === 1
      ? yourTurn
        ? 'No attacks on your first turn'
        : `${opponent} cannot attack on its first turn`
      : null;
  const selectedCard = selected ? catalogCard(findCard(me, selected)?.cardId) : undefined;

  const toggle = (view: 'log' | 'plays') => {
    // On a phone the zoom in the Plays view pushes the plays down, so it shows
    // only a card picked while the view is open.
    if (view === 'plays' && panel !== 'plays') setFocused(null);
    setPanel((open) => (open === view ? null : view));
  };
  const logToggle = (
    <button type="button" className="log-toggle" aria-expanded={panel === 'log'} onClick={() => toggle('log')}>
      Log
    </button>
  );
  // The top bar holds the switch on a wide screen; a phone's top bar has no
  // room for it, so there it sits at the head of the side panel (board.css).
  const suggestSwitch = onSuggestions && (
    <label className="suggest-switch">
      <input type="checkbox" role="switch" checked={!!suggestions} onChange={(e) => onSuggestions(e.target.checked)} />
      Suggestions
    </label>
  );
  const playsToggle = showPlays && (
    <button type="button" className="plays-toggle" aria-expanded={panel === 'plays'} onClick={() => toggle('plays')}>
      Plays
    </button>
  );
  const label = (m: Move) => {
    const words = say(moveLabel(m, view.players));
    if (m.command.type !== 'declareAttack') return words;
    const attacker = findCard(me, m.command.attackerId);
    return attacker ? `${attacker.zone === 'leader' ? `${attacker.name} (Leader)` : attacker.name}: ${words}` : words;
  };

  const board = (
    <div
      className={[
        'game',
        // Plays left open as Suggestions go off shows the log, as Log would.
        (panel === 'log' || (panel === 'plays' && !showPlays)) && 'log-open',
        panel === 'plays' && showPlays && 'plays-open',
        showPlays && 'suggesting',
        replay && 'replaying',
      ]
        .filter(Boolean)
        .join(' ')}
      data-snapshot={received}
    >
      <p className="turn-sideways" role="status">
        Turn your phone sideways to play.
      </p>
      <header className="topbar">
        <p className="status" data-testid="status">
          {view.status === 'setup' ? 'Setup' : finished ? `Turn ${view.turnNumber}` : turnLabel} ·{' '}
          {finished ? 'Game over' : replay ? 'Replay' : snapshot.computerToMove ? `${opponent} is playing` : 'Your move'}
        </p>
        {chrome ? (
          <>
            {chrome.controls}
            {logToggle}
          </>
        ) : (
          <>
            {snapshot.settings && (
              <p className="seed">
                Seed <span className="mono" data-testid="seed">{snapshot.settings.seed}</span>
              </p>
            )}
            {/* The confirmation takes the other buttons' place, so the top bar fits an iPhone's width. */}
            {!(conceding && !finished) && (
              <>
                <button type="button" onClick={onRestart}>
                  Restart this seed
                </button>
                <button type="button" onClick={onNewGame}>
                  New game
                </button>
              </>
            )}
            {suggestSwitch}
            {playsToggle}
            {logToggle}
            {!finished &&
              (conceding ? (
                <span className="concede-confirm" role="group" aria-label="Concede this game?">
                  <span>Concede?</span>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      setConceding(false);
                      play({ type: 'concede', seat });
                    }}
                  >
                    Concede
                  </button>
                  <button type="button" onClick={() => setConceding(false)}>
                    Keep playing
                  </button>
                </span>
              ) : (
                <button type="button" onClick={() => setConceding(true)}>
                  Concede…
                </button>
              ))}
          </>
        )}
      </header>

      <main className="table">
        {view.battle && view.battle.step !== 'complete' && <BattleArrow snapshot={snapshot} />}
        <section className="side theirs" aria-label={`${opponent}'s side`}>
          <div className="hand hand-theirs" aria-label={`${opponent}'s hand: ${them.handCount} cards`} style={handCount(them.hand.length)}>
            {them.hand.map((card, i) => (
              <Card key={i} cardId={card.cardId} size="small" onFocusCard={setFocused} />
            ))}
            <span className="count-badge">{them.handCount} in hand</span>
          </div>
          <Field
            player={them}
            mine={false}
            opponent={opponent}
            interact={interact}
            onFocusCard={setFocused}
            onOpenTrash={() => setOpenTrash(openTrash === 'theirs' ? null : 'theirs')}
            {...(replay && them.life.some((card) => card.cardId)
              ? { onOpenLife: () => setOpenTrash(openTrash === 'their-life' ? null : 'their-life') }
              : {})}
          />
        </section>

        <section className="middle" aria-label="Actions">
          {view.battle && view.battle.step !== 'complete' && <Battle snapshot={snapshot} />}
          {firstTurnNote && (
            <p className="rule-note" data-testid="first-turn">
              {firstTurnNote}
              <span className="rule-why">: neither player may attack on their own first turn.</span>
            </p>
          )}
          {replay ? (
            prompt && (
              // Not a .prompt: on a phone that opens over the board, which a replay keeps in sight.
              <section className="replay-prompt" aria-label="Your decision then">
                <h2>{say(prompt.label)}</h2>
              </section>
            )
          ) : prompt ? (
            <Prompt prompt={prompt} view={view} moves={moves} seat={seat} say={say} onPlay={play} onFocusCard={setFocused} />
          ) : (
            <div className="actions">
              {selected && selectedMoves.length > 0 && (
                <div className="selected-actions" aria-label="Moves for the selected card">
                  <span className="selected-name">{selectedCard?.name ?? 'Selected card'}:</span>
                  {selectedMoves.map((m) => (
                    <button key={m.id} type="button" data-move={m.command.type} onClick={() => play(m.command)}>
                      {moveLabel(m, view.players)}
                    </button>
                  ))}
                  <button type="button" className="quiet" onClick={() => setSelected(null)}>
                    Cancel
                  </button>
                </div>
              )}
              {general.map((m) => (
                <button key={m.id} type="button" className="primary" data-move={m.command.type} onClick={() => play(m.command)}>
                  {m.label}
                </button>
              ))}
              {!selected && moves.length > 0 && bySource.size > 0 && (
                <span className="hint">Pick a card with a gold edge to see its moves.</span>
              )}
              {moves.length === 0 && !finished && <span className="hint">Waiting for {opponent.toLowerCase()}…</span>}
            </div>
          )}
          {snapshot.refusal && (
            <p className="refusal" role="alert">
              {snapshot.refusal}
            </p>
          )}
        </section>

        <section className="side mine" aria-label="Your side">
          <Field
            player={me}
            mine
            opponent={opponent}
            interact={interact}
            onFocusCard={setFocused}
            onOpenTrash={() => setOpenTrash(openTrash === 'mine' ? null : 'mine')}
          />
          <div className="hand hand-mine" aria-label="Your hand" style={handCount(me.hand.length)}>
            {me.hand.map((card) => (
              <Card key={card.instanceId} cardId={card.cardId} {...interact(card)} onFocusCard={setFocused} />
            ))}
          </div>
        </section>
      </main>

      {replay?.bar}

      <aside className="sidebar" aria-label={showPlays ? 'Suggested plays, card and game log' : 'Card and game log'}>
        <div className="sidebar-head">
          {/* A phone's top bar leaves the seed out to give the status line room (board.css). */}
          {!chrome && snapshot.settings && (
            <p className="seed">
              Seed <span className="mono">{snapshot.settings.seed}</span>
            </p>
          )}
          {suggestSwitch}
          <button type="button" className="sidebar-close" onClick={() => setPanel(null)}>
            Close
          </button>
        </div>
        {replay?.side}
        {showPlays && <Plays coach={coach} moves={moves} label={label} />}
        <Zoom cardId={focused} />
        <GameLog lines={logLines} onFocusCard={setFocused} {...(newLines ? { newLines } : {})} />
      </aside>

      {held && <HeldCard cardId={held} onClose={() => setHeld(null)} />}

      {openTrash && (
        <Trash
          cards={openTrash === 'mine' ? me.trash : openTrash === 'theirs' ? them.trash : them.life}
          title={openTrash === 'mine' ? 'Your trash' : openTrash === 'theirs' ? `${opponent}'s trash` : `${opponent}'s Life`}
          onFocusCard={setFocused}
          onClose={() => setOpenTrash(null)}
        />
      )}

      {(chrome ? chrome.dialog : finished) && (
        <div className="game-over" role="dialog" aria-modal="false" aria-label={chrome?.dialog?.label ?? 'Game over'}>
          {chrome?.dialog ? (
            chrome.dialog.content
          ) : (
            <>
              <h2>{view.winner === seat ? 'You win' : view.winner ? `${opponent} wins` : 'Draw'}</h2>
              {view.finishReason && (
                <p data-testid="finish-reason">{FINISH[view.finishReason](view.winner === seat ? opponent : 'You')}</p>
              )}
              {computerList && <DealtListText dealt={computerList} />}
              <div className="prompt-options">
                <button type="button" className="primary" onClick={onRestart}>
                  Restart this seed
                </button>
                <button type="button" onClick={onNewGame}>
                  New game
                </button>
                {onWatchReplay && (
                  <button type="button" onClick={onWatchReplay}>
                    Watch replay
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
  return <HoldCardContext.Provider value={setHeld}>{board}</HoldCardContext.Provider>;
}

// A card pressed and held, enlarged over the board until a tap anywhere.
// The finger that opened it is still down when it opens, so only a press that
// starts on it closes it; otherwise lifting that finger would close it at once.
function HeldCard({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <div
      className="held-card"
      role="dialog"
      aria-label="Enlarged card"
      onPointerDown={() => setArmed(true)}
      onClick={() => armed && onClose()}
    >
      <Zoom cardId={cardId} />
      <button type="button" className="held-close" onClick={onClose}>
        Close
      </button>
    </div>
  );
}

function findCard(player: ProjectedPlayerState, instanceId: string): ProjectedCard | undefined {
  return [player.leader, player.stage, ...player.characters, ...player.hand].find((c) => c?.instanceId === instanceId) ?? undefined;
}

function moveLabel(move: Move, players: Record<string, ProjectedPlayerState>): string {
  const c = move.command;
  if (c.type === 'declareAttack') {
    for (const player of Object.values(players)) {
      const target = findCard(player, c.targetId);
      if (target) return `Attack ${target.zone === 'leader' ? 'the Leader' : (target.name ?? 'a card')}`;
    }
  }
  return move.label;
}

interface FieldProps {
  player: ProjectedPlayerState;
  mine: boolean;
  opponent: string;
  interact: (card: ProjectedCard | null) => { state?: 'target' | 'selected' | 'playable'; onClick?: () => void; suggested?: boolean };
  onFocusCard: (cardId: string) => void;
  onOpenTrash: () => void;
  /** Set when the Life cards are face up to read, as in a replay showing all cards. */
  onOpenLife?: () => void;
}

function Field({ player, mine, opponent, interact, onFocusCard, onOpenTrash, onOpenLife }: FieldProps) {
  const owner = mine ? 'Your' : `${opponent}'s`;
  const slots: (ProjectedCard | null)[] = Array.from({ length: CHARACTER_SLOTS }, (_, i) => player.characters[i] ?? null);
  const faceUpLife = player.life.filter((c) => !c.hidden);
  const topTrash = player.trash[player.trash.length - 1];
  return (
    <div className={`field ${mine ? 'field-mine' : 'field-theirs'}`}>
      <div className="piles">
        {onOpenLife ? (
          <button type="button" className="pile" aria-label={`${owner} Life: ${player.lifeCount}, shown`} data-testid="their-life" onClick={onOpenLife}>
            <span className="pile-name">Life</span>
            <span className="pile-count">{player.lifeCount}</span>
            <span className="pile-note">Shown</span>
          </button>
        ) : (
          <div className="pile" aria-label={`${owner} Life: ${player.lifeCount}`} data-testid={mine ? 'my-life' : 'their-life'}>
            <span className="pile-name">Life</span>
            <span className="pile-count">{player.lifeCount}</span>
            {faceUpLife.length > 0 && <span className="pile-note">{faceUpLife.length} face up</span>}
          </div>
        )}
        <div className="pile" aria-label={`${owner} deck: ${player.deckCount} cards`}>
          <span className="pile-name">Deck</span>
          <span className="pile-count">{player.deckCount}</span>
        </div>
        <button type="button" className="pile" aria-label={`${owner} trash: ${player.trash.length} cards`} onClick={onOpenTrash}>
          <span className="pile-name">Trash</span>
          <span className="pile-count">{player.trash.length}</span>
          {topTrash?.cardId && <span className="pile-note">{catalogCard(topTrash.cardId)?.name}</span>}
        </button>
        <div
          className="pile don"
          aria-label={`${owner} DON!!: ${player.activeDon} active, ${player.restedDon} rested, ${player.donDeckCount} in the DON!! deck`}
          data-testid={mine ? 'my-don' : 'their-don'}
        >
          <span className="pile-name">DON!!</span>
          <span className="pile-count">
            {player.activeDon}
            <span className="pile-sub"> active</span>
          </span>
          <span className="pile-note">
            {player.restedDon} rested · {player.donDeckCount} in deck
          </span>
        </div>
      </div>
      <div className="leader-stage">
        <div className="slot" data-zone="leader">
          <Card
            instanceId={player.leader.instanceId}
            cardId={player.leader.cardId}
            power={player.leader.power}
            rested={player.leader.rested}
            attachedDon={player.leader.attachedDon}
            {...interact(player.leader)}
            onFocusCard={onFocusCard}
          />
        </div>
        <div className="slot" data-zone="stage">
          {player.stage ? (
            <Card cardId={player.stage.cardId} rested={player.stage.rested} {...interact(player.stage)} onFocusCard={onFocusCard} />
          ) : (
            <span className="slot-empty">Stage</span>
          )}
        </div>
      </div>
      <div className="characters" aria-label={`${owner} Characters`}>
        {slots.map((card, i) => (
          <div className="slot" key={i} data-zone="character">
            {card ? (
              <Card
                instanceId={card.instanceId}
                cardId={card.cardId}
                power={card.power}
                rested={card.rested}
                attachedDon={card.attachedDon}
                {...interact(card)}
                onFocusCard={onFocusCard}
              />
            ) : (
              <span className="slot-empty">{i + 1}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// The step a battle is at, named in large type as the battle reaches each one.
const BATTLE_STEPS: Record<string, string> = {
  declare: 'Attack',
  block: 'Block step',
  counter: 'Counter step',
  damage: 'Damage step',
};

/**
 * The battle's step as the players see it. The engine's own step stays at
 * block when no Blocker can block, so the step is read first from the
 * player's open question, then from the battle's newest log line, both of
 * which name it: a [Trigger], a block or the Counter step.
 */
function battleStep(view: BoardSnapshot['view']): string {
  const named = (text: string) =>
    text.includes('[Trigger]')
      ? 'Trigger'
      : / takes the Counter step\.$/.test(text)
        ? BATTLE_STEPS.counter!
        : / may block the attack\.$/.test(text)
          ? BATTLE_STEPS.block!
          : null;
  for (const prompt of view.prompts) {
    const step = named(prompt.label);
    if (step) return step;
  }
  const battle = view.battle!;
  const newest = view.logs.findLast((entry) => entry.eventId === battle.id);
  return (newest && named(newest.message)) ?? BATTLE_STEPS[battle.step] ?? 'Battle';
}

/** Each side's power now: the attacker's, and the target's with the counters given so far. */
function battlePowers(snapshot: BoardSnapshot) {
  const battle = snapshot.view.battle!;
  const cards = new Map<string, ProjectedCard>();
  for (const player of Object.values(snapshot.view.players)) {
    for (const card of [player.leader, ...player.characters]) if (card?.instanceId) cards.set(card.instanceId, card);
  }
  const attacker = cards.get(battle.attackerId);
  const target = cards.get(battle.targetId);
  return {
    attacker,
    target,
    attack: attacker?.power ?? null,
    defense: target?.power != null ? target.power + battle.counterTotal : null,
  };
}

function Battle({ snapshot }: { snapshot: BoardSnapshot }) {
  const battle = snapshot.view.battle!;
  const { attacker, target, attack, defense } = battlePowers(snapshot);
  const name = (card: ProjectedCard | undefined) =>
    !card ? 'a card' : card.zone === 'leader' ? `${card.name} (Leader)` : (card.name ?? 'a card');
  return (
    <div className="battle" data-testid="battle">
      <h2 className="battle-step" data-testid="battle-step">
        {battleStep(snapshot.view)}
      </h2>
      <p className="battle-line">
        <strong>{name(attacker)}</strong> {attack != null && <span className="battle-power">{attack}</span>} attacks{' '}
        <strong>{name(target)}</strong> {defense != null && <span className="battle-power">{defense}</span>}
        {battle.counterTotal > 0 && <> · Counter +{battle.counterTotal}</>}
      </p>
    </div>
  );
}

/**
 * An arrow over the table from the attacker to the card it attacks, with each
 * side's power on a badge where the arrow leaves the attacker and where it
 * meets the target: on the cards' edges, so the names on their faces stay
 * clear. It is drawn from where the two cards are laid out, and measured again
 * whenever the table changes size.
 */
function BattleArrow({ snapshot }: { snapshot: BoardSnapshot }) {
  const battle = snapshot.view.battle!;
  const { attack, defense } = battlePowers(snapshot);
  const svg = useRef<SVGSVGElement | null>(null);
  const [ends, setEnds] = useState<{ x1: number; y1: number; x2: number; y2: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const table = svg.current?.parentElement;
    if (!table) return;
    const measure = () => {
      const box = table.getBoundingClientRect();
      const place = (id: string) => {
        const card = table.querySelector(`[data-instance-id="${CSS.escape(id)}"]`);
        if (!card) return null;
        const r = card.getBoundingClientRect();
        const x = r.left - box.left + table.scrollLeft + r.width / 2;
        const y = r.top - box.top + table.scrollTop + r.height / 2;
        return { x, y, hw: r.width / 2, hh: r.height / 2 };
      };
      const from = place(battle.attackerId);
      const to = place(battle.targetId);
      if (!from || !to) return setEnds(null);
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      // Where the line between the two centres crosses each card's edge.
      const edge = (c: { hw: number; hh: number }) => Math.min(c.hw / Math.abs(dx || 1e-9), c.hh / Math.abs(dy || 1e-9), 0.5);
      const f = edge(from);
      const t = edge(to);
      setEnds({
        x1: from.x + dx * f,
        y1: from.y + dy * f,
        x2: to.x - dx * t,
        y2: to.y - dy * t,
        w: table.scrollWidth,
        h: table.scrollHeight,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(table);
    return () => observer.disconnect();
  }, [battle.attackerId, battle.targetId, snapshot]);
  const badge = (x: number, y: number, power: number | null, kind: string) =>
    power == null ? null : (
      <g className={`arrow-badge ${kind}`} transform={`translate(${x} ${y})`}>
        <rect x={-27} y={-12} width={54} height={24} rx={12} />
        <text textAnchor="middle" dominantBaseline="central">
          {power}
        </text>
      </g>
    );
  let drawn = null;
  if (ends) {
    const dx = ends.x2 - ends.x1;
    const dy = ends.y2 - ends.y1;
    const length = Math.hypot(dx, dy) || 1;
    // The head stops short of the target's badge, so both stay in sight.
    const stop = Math.min(24, length / 3);
    drawn = (
      <>
        <line
          x1={ends.x1}
          y1={ends.y1}
          x2={ends.x2 - (dx / length) * stop}
          y2={ends.y2 - (dy / length) * stop}
          markerEnd="url(#battle-arrow-head)"
        />
        {badge(ends.x1, ends.y1, attack, 'attack')}
        {badge(ends.x2, ends.y2, defense, 'defense')}
      </>
    );
  }
  return (
    <svg
      ref={svg}
      className="battle-arrow"
      data-testid="battle-arrow"
      role="img"
      aria-label={attack != null && defense != null ? `Attack: ${attack} against ${defense}` : 'Attack'}
      width={ends?.w ?? 0}
      height={ends?.h ?? 0}
    >
      <defs>
        <marker id="battle-arrow-head" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" />
        </marker>
      </defs>
      {drawn}
    </svg>
  );
}

function Trash({
  cards,
  title,
  onFocusCard,
  onClose,
}: {
  cards: ProjectedCard[];
  title: string;
  onFocusCard: (cardId: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="trash-view" role="dialog" aria-label={title}>
      <header>
        <h2>
          {title} ({cards.length})
        </h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </header>
      <div className="trash-cards">
        {cards.length === 0 && <p className="muted">Empty.</p>}
        {cards.map((card, i) => (
          <Card key={card.instanceId ?? i} cardId={card.cardId} size="small" onFocusCard={onFocusCard} />
        ))}
      </div>
    </div>
  );
}
