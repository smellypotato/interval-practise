import { useMemo, useState } from 'react';
import { FaCheck, FaPlus, FaTrash } from 'react-icons/fa';
import { GiFClef, GiGClef } from 'react-icons/gi';
import { HiHashtag } from 'react-icons/hi';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NOTE_NAME_OPTIONS = [
  'C#',
  'C',
  'Cb',
  'B#',
  'B',
  'Bb',
  'A#',
  'A',
  'Ab',
  'G#',
  'G',
  'Gb',
  'F#',
  'F',
  'Fb',
  'E#',
  'E',
  'Eb',
  'D#',
  'D',
  'Db',
];
const RANDOM_ACCIDENTALS = ['', '', '#', 'b'];
const DISALLOWED_BASE_NOTES = new Set(['Cb', 'Fb', 'E#', 'B#']);
const ACCIDENTAL_OPTIONS = [
  'F#',
  'C#',
  'G#',
  'D#',
  'A#',
  'E#',
  'B#',
  'Bb',
  'Eb',
  'Ab',
  'Db',
  'Gb',
  'Cb',
  'Fb',
];
const MAJOR_SCALE_STEPS = [2, 2, 1, 2, 2, 2, 1];
const NATURAL_PITCH_CLASS = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const PERFECT_DEGREES = new Set([1, 4, 5, 8]);
const STEP_LABELS = {
  identify: 'Step 1: Name both notes',
  lower: 'Step 2: Click the lower note',
  accidentals: "Step 3: Build the lower note's major scale accidentals",
  scaleNote: 'Step 4: Choose the scale note for the higher note',
  intervalNumber: 'Step 5: Enter the interval number',
  compare: 'Step 6: Compare shown note with the scale note',
  nameInterval: 'Step 7: Name the interval',
  result: 'Correct interval',
};
const STEP_ORDER = ['identify', 'lower', 'accidentals', 'scaleNote', 'intervalNumber', 'compare', 'nameInterval', 'result'];
const SUPPORTED_COMPARISONS = new Set(['higherBy1', 'equal', 'lowerBy1', 'lowerBy2']);
const INTERVAL_QUALITY_OPTIONS = ['Diminished', 'Minor', 'Major', 'Perfect', 'Augmented'];
const INTERVAL_NUMBER_OPTIONS = [2, 3, 4, 5, 6, 7, 8];
const CLEF_RANGES = {
  treble: {
    label: 'Treble clef',
    notes: [
      ['E', 4],
      ['F', 4],
      ['G', 4],
      ['A', 4],
      ['B', 4],
      ['C', 5],
      ['D', 5],
      ['E', 5],
      ['F', 5],
    ],
  },
  bass: {
    label: 'Bass clef',
    notes: [
      ['G', 2],
      ['A', 2],
      ['B', 2],
      ['C', 3],
      ['D', 3],
      ['E', 3],
      ['F', 3],
      ['G', 3],
      ['A', 3],
    ],
  },
};
const NOTE_POSITIONS = [
  { key: 'left', x: 270 },
  { key: 'right', x: 500 },
];

function letterIndex(letter) {
  return LETTERS.indexOf(letter);
}

function diatonicIndex(note) {
  return note.octave * 7 + letterIndex(note.letter);
}

function midiFor(note) {
  return (note.octave + 1) * 12 + pitchClassFor(note);
}

function pitchClassFor(note) {
  return mod12(NATURAL_PITCH_CLASS[note.letter] + (note.accidentalOffset ?? 0));
}

function formatNote(note) {
  return `${note.letter}${note.accidental ?? ''}`;
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function makeNote(letter, octave, staffPosition, slot) {
  const accidental = randomItem(RANDOM_ACCIDENTALS);
  const accidentalOffset = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;

  return {
    id: `${slot.key}-${letter}${accidental}${octave}`,
    position: slot.key,
    letter,
    accidental,
    accidentalOffset,
    octave,
    x: slot.x,
    y: 158 - staffPosition * 11,
  };
}

function createRound() {
  let round = null;

  while (!round) {
    const clef = Math.random() > 0.5 ? 'treble' : 'bass';
    const range = CLEF_RANGES[clef];
    const firstPosition = Math.floor(Math.random() * range.notes.length);
    let secondPosition = Math.floor(Math.random() * range.notes.length);

    while (secondPosition === firstPosition) {
      secondPosition = Math.floor(Math.random() * range.notes.length);
    }

    const notes = [firstPosition, secondPosition].map((staffPosition, index) => {
      const [letter, octave] = range.notes[staffPosition];
      return makeNote(letter, octave, staffPosition, NOTE_POSITIONS[index]);
    });
    const [lowerNote, higherNote] = [...notes].sort((a, b) => midiFor(a) - midiFor(b));

    const scale = buildMajorScale(lowerNote);
    const scaleNote = scale?.find((item) => item.letter === higherNote.letter);
    const comparison = scaleNote ? comparisonFor(higherNote, { ...scaleNote, octave: higherNote.octave }) : null;
    const number = intervalNumber(lowerNote, higherNote);

    if (
      midiFor(lowerNote) !== midiFor(higherNote) &&
      number >= 2 &&
      number <= 8 &&
      !DISALLOWED_BASE_NOTES.has(formatNote(lowerNote)) &&
      scale &&
      isSupportedIntervalComparison(number, comparison)
    ) {
      round = {
        clef,
        notes,
        lowerNote,
        higherNote,
      };
    }
  }

  return round;
}

function noteWithAccidental(letter, pitchClass) {
  const natural = NATURAL_PITCH_CLASS[letter];
  const offset = normalizePitchDelta(pitchClass - natural);

  if (offset === 0) {
    return { letter, accidental: '', accidentalOffset: 0 };
  }

  if (offset === 1) {
    return { letter, accidental: '#', accidentalOffset: 1 };
  }

  if (offset === -1) {
    return { letter, accidental: 'b', accidentalOffset: -1 };
  }

  return null;
}

function normalizePitchDelta(delta) {
  const wrapped = mod12(delta + 6) - 6;
  return wrapped;
}

function buildMajorScale(rootNote) {
  const rootLetter = typeof rootNote === 'string' ? rootNote : rootNote.letter;
  let pitchClass = typeof rootNote === 'string' ? NATURAL_PITCH_CLASS[rootLetter] : pitchClassFor(rootNote);
  const rootIndex = letterIndex(rootLetter);
  const scale = [];

  for (let degree = 0; degree < 7; degree += 1) {
    const letter = LETTERS[(rootIndex + degree) % LETTERS.length];
    const note = noteWithAccidental(letter, pitchClass);

    if (!note) {
      return null;
    }

    scale.push(note);
    pitchClass = (pitchClass + MAJOR_SCALE_STEPS[degree]) % 12;
  }

  return scale;
}

function mod12(value) {
  return ((value % 12) + 12) % 12;
}

function expectedAccidentals(scale) {
  return scale.filter((note) => note.accidental).map(formatNote);
}

function sameSet(left, right) {
  const cleanLeft = left.filter(Boolean);
  const cleanRight = right.filter(Boolean);

  if (cleanLeft.length !== new Set(cleanLeft).size) {
    return false;
  }

  if (cleanLeft.length !== cleanRight.length) {
    return false;
  }

  return cleanLeft.every((item) => cleanRight.includes(item));
}

function intervalNumber(lowerNote, higherNote) {
  return diatonicIndex(higherNote) - diatonicIndex(lowerNote) + 1;
}

function scaleNoteForHigher(lowerNote, higherNote) {
  const scale = buildMajorScale(lowerNote);
  const note = scale.find((item) => item.letter === higherNote.letter);
  return {
    ...note,
    octave: higherNote.octave,
  };
}

function comparisonFor(higherNote, scaleNote) {
  const semitoneDifference = midiFor(higherNote) - midiFor(scaleNote);

  if (semitoneDifference === 1) {
    return 'higherBy1';
  }

  if (semitoneDifference === 0) {
    return 'equal';
  }

  if (semitoneDifference === -1) {
    return 'lowerBy1';
  }

  if (semitoneDifference === -2) {
    return 'lowerBy2';
  }

  return 'unsupported';
}

function intervalQuality(number, comparison) {
  const simpleNumber = ((number - 1) % 7) + 1;
  const perfectClass = PERFECT_DEGREES.has(simpleNumber) || PERFECT_DEGREES.has(number);

  if (comparison === 'equal') {
    return perfectClass ? 'Perfect' : 'Major';
  }

  if (comparison === 'higherBy1') {
    return 'Augmented';
  }

  if (comparison === 'lowerBy1') {
    return perfectClass ? 'Diminished' : 'Minor';
  }

  return 'Diminished';
}

function intervalName(number, comparison) {
  return `${intervalQuality(number, comparison)} ${formatOrdinal(number)}`;
}

function formatOrdinal(number) {
  if (number === 2) {
    return '2nd';
  }

  if (number === 3) {
    return '3rd';
  }

  return `${number}th`;
}

function isSupportedIntervalComparison(number, comparison) {
  const simpleNumber = ((number - 1) % 7) + 1;
  const perfectClass = PERFECT_DEGREES.has(simpleNumber) || PERFECT_DEGREES.has(number);

  if (!SUPPORTED_COMPARISONS.has(comparison)) {
    return false;
  }

  return !perfectClass || comparison !== 'lowerBy2';
}

function App() {
  const [round, setRound] = useState(() => createRound());
  const [step, setStep] = useState('identify');
  const [noteAnswers, setNoteAnswers] = useState({ left: '', right: '' });
  const [accidentalAnswers, setAccidentalAnswers] = useState([]);
  const [scaleNoteAnswer, setScaleNoteAnswer] = useState('');
  const [intervalAnswer, setIntervalAnswer] = useState('');
  const [comparisonAnswer, setComparisonAnswer] = useState('');
  const [intervalQualityAnswer, setIntervalQualityAnswer] = useState('');
  const [intervalNumberAnswer, setIntervalNumberAnswer] = useState('');
  const [feedback, setFeedback] = useState('Choose each displayed note name, then press Enter.');

  const majorScale = useMemo(() => buildMajorScale(round.lowerNote), [round.lowerNote]);
  const requiredAccidentals = useMemo(() => expectedAccidentals(majorScale), [majorScale]);
  const expectedScaleNote = useMemo(
    () => scaleNoteForHigher(round.lowerNote, round.higherNote),
    [round.lowerNote, round.higherNote],
  );
  const expectedIntervalNumber = useMemo(
    () => intervalNumber(round.lowerNote, round.higherNote),
    [round.lowerNote, round.higherNote],
  );
  const expectedComparison = useMemo(
    () => comparisonFor(round.higherNote, expectedScaleNote),
    [round.higherNote, expectedScaleNote],
  );
  const finalInterval = useMemo(
    () => intervalName(expectedIntervalNumber, expectedComparison),
    [expectedIntervalNumber, expectedComparison],
  );
  const sortedMajorScale = useMemo(() => sortNotesTopToBottom(majorScale), [majorScale]);
  const stepResults = useMemo(
    () =>
      buildStepResults({
        step,
        round,
        requiredAccidentals,
        expectedScaleNote,
        expectedIntervalNumber,
        expectedComparison,
        finalInterval,
      }),
    [step, round, requiredAccidentals, expectedScaleNote, expectedIntervalNumber, expectedComparison, finalInterval],
  );

  function resetForNewRound() {
    setRound(createRound());
    setStep('identify');
    setNoteAnswers({ left: '', right: '' });
    setAccidentalAnswers([]);
    setScaleNoteAnswer('');
    setIntervalAnswer('');
    setComparisonAnswer('');
    setIntervalQualityAnswer('');
    setIntervalNumberAnswer('');
    setFeedback('Choose each displayed note name, then press Enter.');
  }

  function checkNoteNames(event) {
    event.preventDefault();
    const allCorrect = round.notes.every((note) => noteAnswers[note.position] === formatNote(note));

    if (!allCorrect) {
      setFeedback('Try again. Both note names must be correct before moving on.');
      return;
    }

    setStep('lower');
    setFeedback('Correct. Now click the lower note inside the bracket.');
  }

  function chooseLowerNote(note) {
    if (step !== 'lower') {
      return;
    }

    if (note.id !== round.lowerNote.id) {
      setFeedback('That is not the lower note. Try clicking the lower pitch.');
      return;
    }

    setStep('accidentals');
    setFeedback('Correct. Add the sharps or flats in the lower note major scale in any order, then press Enter.');
  }

  function addAccidentalSelect() {
    if (accidentalAnswers.length >= 7) {
      return;
    }

    setAccidentalAnswers([...accidentalAnswers, '']);
  }

  function updateAccidental(index, value) {
    setAccidentalAnswers(
      accidentalAnswers.map((answer, answerIndex) => (answerIndex === index ? value : answer)),
    );
  }

  function removeAccidental(index) {
    setAccidentalAnswers(accidentalAnswers.filter((_, answerIndex) => answerIndex !== index));
  }

  function checkAccidentals(event) {
    event.preventDefault();

    if (!sameSet(accidentalAnswers, requiredAccidentals)) {
      setFeedback('Try again. Match the exact sharps or flats in the lower note major scale. The order does not matter.');
      return;
    }

    setStep('scaleNote');
    setFeedback('Correct. Choose the lower-note major scale member that matches the higher note letter.');
  }

  function checkScaleNote(event) {
    event.preventDefault();

    if (scaleNoteAnswer !== formatNote(expectedScaleNote)) {
      setFeedback('Try again. Pick the scale note with the same letter name as the higher displayed note.');
      return;
    }

    setStep('intervalNumber');
    setFeedback("Correct. Count from the lower note to the higher note's original note letter, including both notes.");
  }

  function checkIntervalNumber(event) {
    event.preventDefault();

    if (Number(intervalAnswer) !== expectedIntervalNumber) {
      setFeedback("Try again. Count letter names from the lower note up to the higher note's original note letter.");
      return;
    }

    setStep('compare');
    setFeedback('Correct. Compare the shown higher note with the original scale note by semitones.');
  }

  function checkComparison(event) {
    event.preventDefault();

    if (comparisonAnswer !== expectedComparison) {
      setFeedback('Try again. Compare the displayed higher note with the original scale note by semitones.');
      return;
    }

    setStep('nameInterval');
    setFeedback('Correct. Use the previous answers as hints to name the interval.');
  }

  function checkIntervalName(event) {
    event.preventDefault();

    if (
      intervalQualityAnswer !== intervalQuality(expectedIntervalNumber, expectedComparison) ||
      intervalNumberAnswer !== formatOrdinal(expectedIntervalNumber)
    ) {
      setFeedback('Try again. Use the Step 6 quality hint and Step 5 number hint to name the interval.');
      return;
    }

    setStep('result');
    setFeedback('Correct. The interval is shown below.');
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <p className="eyebrow">Guided music theory practice</p>
        <h1>Find the interval between two notes</h1>
        <p>
          Work through each checkpoint in order: name the notes, find the lower note, build the
          scale, count the interval, and compare the displayed note with its scale version.
        </p>
      </section>

      <div className="practice-layout">
      <section className="practice-card" aria-label="Interval practice exercise">
        <div className="practice-header">
          <div>
            <p className="step-label">{STEP_LABELS[step]}</p>
          </div>
          <button className="secondary-button" type="button" onClick={resetForNewRound}>
            New random notes
          </button>
        </div>

        {step === 'accidentals' && (
          <form
            className="accidental-builder"
            style={centerOnStaffStyle(round.lowerNote.x)}
            onSubmit={checkAccidentals}
          >
            <span className="small-heading">{formatNote(round.lowerNote)} major accidentals</span>
            <div className="accidental-controls">
              <div className="accidental-select-list">
                {accidentalAnswers.map((answer, index) => (
                  <div className="select-row" key={`${index}-${answer}`}>
                    <select value={answer} onChange={(event) => updateAccidental(index, event.target.value)}>
                      <option value=""></option>
                      {ACCIDENTAL_OPTIONS.map((option) => (
                        <option value={option} key={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    <button
                      className="icon-button remove-button"
                      type="button"
                      onClick={() => removeAccidental(index)}
                      aria-label="Remove accidental"
                      title="Remove accidental"
                    >
                      <FaTrash aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                className="icon-button secondary-button"
                type="button"
                onClick={addAccidentalSelect}
                disabled={accidentalAnswers.length >= 7}
                aria-label="Add accidental"
                title="Add accidental"
              >
                <FaPlus aria-hidden="true" />
              </button>
              <button className="icon-button primary-button" type="submit" aria-label="Enter accidentals" title="Enter">
                <FaCheck aria-hidden="true" />
              </button>
            </div>
          </form>
        )}

        {step === 'scaleNote' && (
          <form
            className="scale-note-builder"
            style={centerOnStaffStyle(round.higherNote.x)}
            onSubmit={checkScaleNote}
          >
            <label>
              <span className="small-heading">Origin of higher note in base major scale</span>
              <select value={scaleNoteAnswer} onChange={(event) => setScaleNoteAnswer(event.target.value)}>
                <option value=""></option>
                {sortedMajorScale.map((note) => (
                  <option value={formatNote(note)} key={formatNote(note)}>
                    {formatNote(note)}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary-button compact" type="submit">
              Enter
            </button>
          </form>
        )}

        <div className="staff-area">
          <Staff
            clef={round.clef}
            notes={round.notes}
            lowerNote={round.lowerNote}
            activeStep={step}
            onNoteClick={chooseLowerNote}
          />

          {step === 'identify' && (
            <form className="note-name-form" onSubmit={checkNoteNames}>
              {round.notes.map((note) => (
                <label className="note-name-control" style={overlayStyle(note.x, 228)} key={note.id}>
                  <span>{note.position === 'left' ? 'Left note' : 'Right note'}</span>
                  <select
                    value={noteAnswers[note.position]}
                    onChange={(event) =>
                      setNoteAnswers({ ...noteAnswers, [note.position]: event.target.value })
                    }
                  >
                    <option value=""></option>
                    {NOTE_NAME_OPTIONS.map((name) => (
                      <option value={name} key={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <button className="primary-button floating-submit" type="submit">
                Enter
              </button>
            </form>
          )}

          {step !== 'identify' && (
            <div className="frozen-note-names" aria-label="Correct note names">
              {round.notes.map((note) => (
                <span className="frozen-note-name" style={overlayStyle(note.x, 228)} key={note.id}>
                  {frozenNoteLabel(note, round.higherNote, expectedScaleNote, step)}
                </span>
              ))}
            </div>
          )}

        </div>

        <div className="feedback-row" role="status">
          {feedback}
        </div>

        {step === 'intervalNumber' && (
          <form className="answer-panel" onSubmit={checkIntervalNumber}>
            <label>
              Interval number
              <input
                min="1"
                max="12"
                type="number"
                value={intervalAnswer}
                onChange={(event) => setIntervalAnswer(event.target.value)}
                placeholder="Example: 5"
              />
            </label>
            <button className="primary-button" type="submit">
              Enter
            </button>
          </form>
        )}

        {step === 'compare' && (
          <form className="answer-panel" onSubmit={checkComparison}>
            <label>
              The shown higher note is...
              <select value={comparisonAnswer} onChange={(event) => setComparisonAnswer(event.target.value)}>
                <option value="">Choose</option>
                <option value="higherBy1">Higher than the original note by 1 semitone</option>
                <option value="equal">Equal to the original note</option>
                <option value="lowerBy1">Lower than the original note by 1 semitone</option>
                <option value="lowerBy2">Lower than the original note by 2 semitones</option>
              </select>
            </label>
            <button className="primary-button" type="submit">
              Enter
            </button>
          </form>
        )}

        {step === 'nameInterval' && (
          <form className="answer-panel interval-name-panel" onSubmit={checkIntervalName}>
            <label>
              Interval quality
              <select
                value={intervalQualityAnswer}
                onChange={(event) => setIntervalQualityAnswer(event.target.value)}
              >
                <option value="">Choose</option>
                {INTERVAL_QUALITY_OPTIONS.map((quality) => (
                  <option value={quality} key={quality}>
                    {quality}
                  </option>
                ))}
              </select>
              <span className="hint-text">Hint from Step 6: {comparisonText(expectedComparison)}.</span>
            </label>
            <label>
              Interval number
              <select value={intervalNumberAnswer} onChange={(event) => setIntervalNumberAnswer(event.target.value)}>
                <option value="">Choose</option>
                {INTERVAL_NUMBER_OPTIONS.map((number) => (
                  <option value={formatOrdinal(number)} key={number}>
                    {formatOrdinal(number)}
                  </option>
                ))}
              </select>
              <span className="hint-text">Hint from Step 5: {formatOrdinal(expectedIntervalNumber)}.</span>
            </label>
            <button className="primary-button" type="submit">
              Enter
            </button>
          </form>
        )}

        {step === 'result' && (
          <div className="result-panel">
            <p>The correct interval is</p>
            <strong>{finalInterval}</strong>
            <button className="primary-button" type="button" onClick={resetForNewRound}>
              Practice another interval
            </button>
          </div>
        )}
      </section>

      <section className="step-results-card" aria-label="Completed step results">
        <p className="step-label">Completed Results</p>
        {stepResults.length > 0 ? (
          <ol>
            {stepResults.map((result) => (
              <li key={result.step}>
                <strong>Step {result.step}:</strong> {result.text}
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty-results">Complete Step 1 to start building the result summary.</p>
        )}
      </section>
      </div>
    </main>
  );
}

function Staff({ clef, notes, lowerNote, activeStep, onNoteClick }) {
  const ClefIcon = clef === 'treble' ? GiGClef : GiFClef;
  const showLowerHighlight = activeStep === 'accidentals';

  return (
    <svg className="staff" viewBox="0 0 760 270" role="img" aria-label={`${CLEF_RANGES[clef].label} with two notes`}>
      {[0, 1, 2, 3, 4].map((line) => (
        <line className="staff-line" x1="130" x2="640" y1={70 + line * 22} y2={70 + line * 22} key={line} />
      ))}
      <foreignObject className="clef-mark" x="130" y={clef === 'treble' ? 48 : 50} width="92" height="122">
        <ClefIcon aria-hidden="true" />
      </foreignObject>
      {notes.map((note) => (
        <g className="note" key={note.id}>
          {note.accidental && (
            <foreignObject className="note-accidental" x={note.x - 54} y={note.y - 22} width="34" height="44">
              {note.accidental === '#' ? (
                <HiHashtag aria-label="Sharp" />
              ) : (
                <span className="flat-accidental" aria-label="Flat">
                  ♭
                </span>
              )}
            </foreignObject>
          )}
          <ellipse cx={note.x} cy={note.y} rx="16" ry="11" transform={`rotate(-18 ${note.x} ${note.y})`} />
          <line className="stem" x1={note.x + 13} x2={note.x + 13} y1={note.y - 3} y2={note.y - 72} />
        </g>
      ))}
      {activeStep === 'lower' &&
        notes.map((note) => (
          <g
            className="note-selector"
            key={`${note.id}-selector`}
            onClick={() => onNoteClick(note)}
            tabIndex="0"
            role="button"
            aria-label={`Select ${note.position} note`}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                onNoteClick(note);
              }
            }}
          >
            <rect className="note-selector-hitbox" x={note.x - 38} y={note.y - 34} width="76" height="68" rx="20" />
            <rect className="single-note-bracket" x={note.x - 32} y={note.y - 28} width="64" height="56" rx="18" />
          </g>
        ))}
      {showLowerHighlight && (
        <rect
          className="single-note-bracket base-note-highlight"
          x={lowerNote.x - 32}
          y={lowerNote.y - 28}
          width="64"
          height="56"
          rx="18"
        />
      )}
    </svg>
  );
}

function overlayStyle(x, y) {
  return {
    left: `${x}px`,
    top: `${y}px`,
  };
}

function centerOnStaffStyle(x) {
  return {
    left: `${x}px`,
  };
}

function frozenNoteLabel(note, higherNote, expectedScaleNote, step) {
  if ((step === 'intervalNumber' || step === 'compare' || step === 'nameInterval') && note.id === higherNote.id) {
    return `${formatNote(note)} (${formatNote(expectedScaleNote)})`;
  }

  return formatNote(note);
}

function buildStepResults({
  step,
  round,
  requiredAccidentals,
  expectedScaleNote,
  expectedIntervalNumber,
  expectedComparison,
  finalInterval,
}) {
  const currentStepIndex = STEP_ORDER.indexOf(step);
  const results = [];

  if (currentStepIndex > STEP_ORDER.indexOf('identify')) {
    results.push({
      step: 1,
      text: `The notes are ${round.notes.map(formatNote).join(' and ')}.`,
    });
  }

  if (currentStepIndex > STEP_ORDER.indexOf('lower')) {
    results.push({
      step: 2,
      text: `The base note is the ${round.lowerNote.position} note (${formatNote(round.lowerNote)}).`,
    });
  }

  if (currentStepIndex > STEP_ORDER.indexOf('accidentals')) {
    results.push({
      step: 3,
      text: `The base note major scale has accidentals ${formatAccidentalList(requiredAccidentals)}.`,
    });
  }

  if (currentStepIndex > STEP_ORDER.indexOf('scaleNote')) {
    results.push({
      step: 4,
      text: `The original note of the high note is ${formatNote(expectedScaleNote)}.`,
    });
  }

  if (currentStepIndex > STEP_ORDER.indexOf('intervalNumber')) {
    results.push({
      step: 5,
      text: `The difference between the base note and the original note of the high note is ${expectedIntervalNumber}.`,
    });
  }

  if (currentStepIndex > STEP_ORDER.indexOf('compare')) {
    results.push({
      step: 6,
      text: `The high note is ${comparisonText(expectedComparison)}.`,
    });
  }

  if (currentStepIndex > STEP_ORDER.indexOf('nameInterval')) {
    results.push({
      step: 7,
      text: `The correct interval is ${finalInterval}.`,
    });
  }

  return results;
}

function formatAccidentalList(accidentals) {
  if (accidentals.length === 0) {
    return 'none';
  }

  return accidentals.join(', ');
}

function comparisonText(comparison) {
  if (comparison === 'equal') {
    return 'equal to the original note';
  }

  if (comparison === 'higherBy1') {
    return 'higher than the original note by 1 semitone';
  }

  if (comparison === 'lowerBy1') {
    return 'lower than the original note by 1 semitone';
  }

  return 'lower than the original note by 2 semitones';
}

function sortNotesTopToBottom(notes) {
  return [...notes].sort(
    (left, right) => NOTE_NAME_OPTIONS.indexOf(formatNote(left)) - NOTE_NAME_OPTIONS.indexOf(formatNote(right)),
  );
}

export default App;
