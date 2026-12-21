// Answers whatever the engine is asking the player: a pick of targets or
// cards (blocker, counter, effect targets, costs), an order for cards, a
// yes-or-no such as a [Trigger], or one of several options.
import { useState } from 'react';
import type { PlayerView, ProjectedPrompt } from '@tcg/op-engine';
import { chooseMove, type GameCommand, type Move, type Seat } from '../engine/adapter.ts';
import { Card } from './Card.tsx';
import { optionCardId, visibleCards } from './cards.ts';

interface PromptProps {
  prompt: ProjectedPrompt;
  view: PlayerView;
  moves: Move[];
  seat: Seat;
  /** Puts the engine's words in the board's names for the players. */
  say: (text: string) => string;
  onPlay: (command: GameCommand) => void;
  onFocusCard: (cardId: string) => void;
}

export function Prompt({ prompt, view, moves, seat, say, onPlay, onFocusCard }: PromptProps) {
  const promptMoves = moves.filter((m) => m.command.type === 'resolvePrompt' && m.command.promptId === prompt.id);
  const kind = prompt.choiceKind;
  const picking = kind === 'selectTargets' || kind === 'selectCards' || kind === 'costPayment';
  return (
    <section className="prompt" aria-label="Your decision" data-prompt-kind={kind ?? 'none'}>
      <h2>{say(prompt.label)}</h2>
      {prompt.details && prompt.details !== prompt.label && <p className="prompt-details">{say(prompt.details)}</p>}
      {picking ? (
        <Pick
          key={prompt.id}
          prompt={prompt}
          view={view}
          seat={seat}
          moves={promptMoves}
          onPlay={onPlay}
          onFocusCard={onFocusCard}
        />
      ) : kind === 'orderCards' ? (
        <Order key={prompt.id} prompt={prompt} view={view} seat={seat} onPlay={onPlay} onFocusCard={onFocusCard} />
      ) : (
        <div className="prompt-options">
          {promptMoves.map((m) => (
            <button key={m.id} type="button" onClick={() => onPlay(m.command)}>
              {optionLabel(prompt, m)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function optionLabel(prompt: ProjectedPrompt, move: Move): string {
  const c = move.command;
  if (c.type === 'resolvePrompt' && c.optionId) {
    return prompt.options.find((o) => o.id === c.optionId)?.label ?? move.label;
  }
  if (c.type === 'resolvePrompt' && c.iterations !== undefined) return c.iterations === 0 ? 'Stop' : 'Once more';
  return move.label;
}

interface PickProps {
  prompt: ProjectedPrompt;
  view: PlayerView;
  seat: Seat;
  onPlay: (command: GameCommand) => void;
  onFocusCard: (cardId: string) => void;
}

function Pick({ prompt, view, seat, moves, onPlay, onFocusCard }: PickProps & { moves: Move[] }) {
  const [chosen, setChosen] = useState<string[]>([]);
  // A counter's power goes to the attacked card unless another is picked.
  const [counterTarget, setCounterTarget] = useState<string | null>(null);
  const min = prompt.minSelections;
  const max = prompt.maxSelections;
  const toggle = (id: string) => {
    setCounterTarget(null);
    setChosen((now) => {
      if (now.includes(id)) return now.filter((x) => x !== id);
      if (max === 1) return [id];
      return now.length >= max ? now : [...now, id];
    });
  };
  const spec = { promptId: prompt.id, kind: 'selectCards' as const, label: prompt.label, options: [], min, max };
  const ready = chosen.length >= min && chosen.length <= max;
  // A choice that only declines, such as No block, is the same as choosing
  // none, so it is offered once, as that button.
  const decline = min === 0 ? prompt.options.find((o) => o.id === 'skip' && !optionCardId(view, o.targetId)) : undefined;
  const options = prompt.options.filter((o) => o !== decline);
  // Rule 7-1-3-1-1: the cards the chosen counter may boost besides the one attacked.
  const counterTargets = moves.flatMap((m) =>
    m.command.type === 'resolvePrompt' &&
    m.command.counterTargetId &&
    chosen.length === 1 &&
    m.command.selectedIds?.[0] === chosen[0]
      ? [m.command.counterTargetId]
      : [],
  );
  const cards = visibleCards(view);
  const cardName = (id: string) => {
    const card = cards.get(id);
    return card?.zone === 'leader' ? `Your Leader, ${card.name}` : (card?.name ?? 'a card');
  };
  const attacked = view.battle?.targetId;
  return (
    <>
      <div className="prompt-options">
        <span className="prompt-rule">
          {min === max ? `Choose ${min}.` : min === 0 ? `Choose up to ${max}.` : `Choose ${min} to ${max}.`}
        </span>
        {min === 0 && (
          <button type="button" onClick={() => onPlay(chooseMove(spec, seat, []))}>
            {decline?.label ?? (chosen.length === 0 ? 'Choose none' : 'Clear and choose none')}
          </button>
        )}
        <button
          type="button"
          className="primary"
          disabled={!ready || chosen.length === 0}
          onClick={() =>
            onPlay({ ...chooseMove(spec, seat, chosen), ...(counterTarget ? { counterTargetId: counterTarget } : {}) })
          }
        >
          Confirm {chosen.length} chosen
        </button>
      </div>
      {counterTargets.length > 0 && attacked && (
        <div className="prompt-options counter-target" role="radiogroup" aria-label="Give the counter's power to">
          <span className="prompt-rule">Give the counter's power to:</span>
          {[null, ...counterTargets].map((id) => (
            <button
              key={id ?? 'attacked'}
              type="button"
              role="radio"
              className={`option-chip${counterTarget === id ? ' chosen' : ''}`}
              aria-checked={counterTarget === id}
              onClick={() => setCounterTarget(id)}
            >
              {id === null ? `${cardName(attacked)} (attacked)` : cardName(id)}
            </button>
          ))}
        </div>
      )}
      <div className="prompt-cards">
        {options.map((option) => {
          const cardId = optionCardId(view, option.targetId ?? option.id);
          const enabled = option.enabled !== false;
          // Some picks offer a choice that is not a card, such as No block.
          if (!cardId) {
            return (
              <button
                key={option.id}
                type="button"
                className={`option-chip${chosen.includes(option.id) ? ' chosen' : ''}`}
                aria-pressed={chosen.includes(option.id)}
                disabled={!enabled}
                onClick={() => toggle(option.id)}
              >
                {option.label}
              </button>
            );
          }
          return (
            <figure key={option.id} className="prompt-card">
              <Card
                cardId={cardId}
                size="small"
                label={option.label}
                state={chosen.includes(option.id) ? 'chosen' : null}
                disabled={!enabled}
                onClick={() => toggle(option.id)}
                onFocusCard={onFocusCard}
              />
              <figcaption>{option.label}</figcaption>
            </figure>
          );
        })}
      </div>
    </>
  );
}

function Order({ prompt, view, seat, onPlay, onFocusCard }: PickProps) {
  const [order, setOrder] = useState<string[]>(() => prompt.options.map((o) => o.id));
  const move = (index: number, by: number) =>
    setOrder((now) => {
      const next = [...now];
      const [item] = next.splice(index, 1);
      next.splice(index + by, 0, item!);
      return next;
    });
  const spec = { promptId: prompt.id, kind: 'orderCards' as const, label: prompt.label, options: [], min: 0, max: 0 };
  return (
    <>
      <div className="prompt-options">
        <span className="prompt-rule">Put the cards in order; the first is placed first.</span>
        <button type="button" className="primary" onClick={() => onPlay(chooseMove(spec, seat, order))}>
          Confirm order
        </button>
      </div>
      <ol className="prompt-order">
        {order.map((id, index) => {
          const option = prompt.options.find((o) => o.id === id)!;
          return (
            <li key={id}>
              <Card
                cardId={optionCardId(view, option.targetId ?? option.id)}
                size="small"
                label={option.label}
                onFocusCard={onFocusCard}
              />
              <span className="prompt-order-name">
                {index + 1}. {option.label}
              </span>
              <span className="prompt-order-moves">
                <button
                  type="button"
                  aria-label={`Move ${option.label} earlier`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label={`Move ${option.label} later`}
                  disabled={index === order.length - 1}
                  onClick={() => move(index, 1)}
                >
                  →
                </button>
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );
}
