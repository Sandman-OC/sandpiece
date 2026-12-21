// A set's printed code, such as OP-01, ST-21 or EB-05: the way players name
// where a card comes from, so it is drawn as a badge that stands out from the
// card number beside it.
import { Fragment, type ReactNode } from 'react';

export function SetCode({ code }: { code: string }) {
  return <span className="set-code">{code}</span>;
}

// Set codes have a dash after the letters (OP-01); card numbers have it after
// the digits (OP01-016) or are promos (P-001).
const SET_CODE = /^(?:OP|ST|EB|PRB)-\d{2}$/;
const CODES = /((?:OP|ST|EB|PRB)-\d{2}(?!\d)|(?:OP|ST|EB|PRB)\d{2}-\d{3}|\bP-\d{3})/;

/**
 * Text such as a legality reason, with each set code in it drawn as a SetCode.
 * Card numbers stay on one line: broken at the dash, ST01-001 reads as two.
 */
export function withSetCodes(text: string): ReactNode {
  return text.split(CODES).map((part, i) =>
    i % 2 === 0 ? (
      <Fragment key={i}>{part}</Fragment>
    ) : SET_CODE.test(part) ? (
      <SetCode key={i} code={part} />
    ) : (
      <span key={i} className="card-number">
        {part}
      </span>
    ),
  );
}
