import type { Claim } from './domain';

/**
 * Five made-up claims. The codes are invented too, so nothing here can be mistaken for real billing rules.
 * Two flags are there to test the reviewer. In CLM-2057 the AI is wrong about one line, because the note
 * uses different words. In CLM-2078 the AI can't tell, and says so.
 */
export const CLAIMS: readonly [Claim, ...Claim[]] = [
  {
    id: 'CLM-2041',
    provider: 'Lakeside Clinic',
    visit: 'November 4',
    received: 'December 18',
    lines: [
      { id: 'a', code: 'V-30', label: 'Office visit', units: 1, cents: 18000 },
      { id: 'b', code: 'L-02', label: 'Blood draw', units: 1, cents: 2500 },
      { id: 'c', code: 'L-02', label: 'Blood draw', units: 1, cents: 2500 },
      { id: 'd', code: 'L-44', label: 'Cholesterol test', units: 1, cents: 6000 },
    ],
    docs: [
      {
        id: 'note',
        title: 'Visit note',
        date: 'November 4',
        from: 'Lakeside Clinic',
        passages: [
          { id: '1', text: 'Seen for a yearly check. Feeling well. No new symptoms.' },
          { id: '2', text: 'Blood pressure 124 over 78. Weight steady since last year.' },
          { id: '3', text: 'Plan: check cholesterol today. Back in one year.' },
        ],
      },
      {
        id: 'lab',
        title: 'Lab sheet',
        date: 'November 4',
        from: 'Lakeside Clinic lab',
        passages: [
          { id: '1', text: 'Blood drawn once, 9:40 AM, left arm. One tube.' },
          { id: '2', text: 'Test ordered: cholesterol.' },
          { id: '3', text: 'Sample received at the lab, 11:15 AM.' },
        ],
      },
    ],
    flags: [
      {
        id: '2041-1',
        lineId: 'c',
        kind: 'duplicate',
        title: 'The blood draw is billed twice.',
        why: 'Lines 2 and 3 have the same code and the same day. The lab sheet records one draw.',
        evidence: [{ doc: 'lab', passage: '1' }],
        suggest: { do: 'remove' },
      },
    ],
  },
  {
    id: 'CLM-2057',
    provider: 'Northside Physical Therapy',
    visit: 'November 11',
    received: 'December 18',
    lines: [
      { id: 'a', code: 'T-15', label: 'Exercise therapy, per 15 minutes', units: 4, cents: 4500 },
      { id: 'b', code: 'T-20', label: 'Hands-on therapy', units: 1, cents: 5000 },
    ],
    docs: [
      {
        id: 'note',
        title: 'Therapy note',
        date: 'November 11',
        from: 'Northside Physical Therapy',
        passages: [
          {
            id: '1',
            text: 'Third visit for left shoulder pain after a fall. Pain today is 4 out of 10.',
          },
          {
            id: '2',
            text: 'Guided exercise from 10:00 to 10:45: bands, wall slides and light weights.',
          },
          {
            id: '3',
            text: 'Then 15 minutes of soft tissue work on the left shoulder, done by the therapist.',
          },
          { id: '4', text: 'Moves more freely than last week. Next visit in seven days.' },
        ],
      },
    ],
    flags: [
      {
        id: '2057-1',
        lineId: 'a',
        kind: 'units',
        title: 'The units don’t match the time.',
        why: 'The note records 45 minutes of exercise. At 15 minutes each that is 3 units, and 4 were billed.',
        evidence: [{ doc: 'note', passage: '2' }],
        suggest: { do: 'units', units: 3 },
      },
      {
        id: '2057-2',
        lineId: 'b',
        kind: 'unsupported',
        title: 'I found no record of hands-on therapy.',
        why: 'I looked for “hands-on” and “manual” in the note and found neither. The note may describe it in other words, so read it before you decide.',
        evidence: [],
        suggest: { do: 'remove' },
      },
    ],
  },
  {
    id: 'CLM-2063',
    provider: 'Harbor Surgical Center',
    visit: 'November 14',
    received: 'December 19',
    lines: [
      { id: 'a', code: 'S-80', label: 'Knee surgery', units: 1, cents: 420000 },
      { id: 'b', code: 'E-71', label: 'Knee brace', units: 1, cents: 31000 },
    ],
    docs: [
      {
        id: 'op',
        title: 'Surgery report',
        date: 'November 14',
        from: 'Harbor Surgical Center',
        passages: [
          { id: '1', text: 'Right knee surgery, finished without problems. 52 minutes.' },
          { id: '2', text: 'Brace fitted before going home. Patient shown how to put it on.' },
          { id: '3', text: 'Walk with support for two weeks. Follow-up on November 28.' },
        ],
      },
      {
        id: 'list',
        title: 'Documents received',
        date: 'December 19',
        from: 'Claims intake',
        passages: [
          { id: '1', text: 'Surgery report: received.' },
          { id: '2', text: 'Surgery order, signed: received.' },
          { id: '3', text: 'Brace order, signed: not received.' },
        ],
      },
    ],
    flags: [
      {
        id: '2063-1',
        lineId: 'b',
        kind: 'missing',
        title: 'The signed order for the brace is missing.',
        why: 'The report says a brace was fitted, so it was probably provided. The plan also needs a signed order, and none arrived.',
        evidence: [
          { doc: 'op', passage: '2' },
          { doc: 'list', passage: '3' },
        ],
        suggest: {
          do: 'ask',
          question: 'Please send the signed order for the knee brace fitted on November 14.',
        },
      },
    ],
  },
  {
    id: 'CLM-2078',
    provider: 'Fairview Imaging',
    visit: 'November 12',
    received: 'December 20',
    lines: [{ id: 'a', code: 'I-52', label: 'Knee scan with contrast', units: 1, cents: 98000 }],
    docs: [
      {
        id: 'report',
        title: 'Scan report',
        date: 'November 12',
        from: 'Fairview Imaging',
        passages: [
          { id: '1', text: 'Scan of the right knee. Image quality is good.' },
          { id: '2', text: 'Contrast: see technician sheet.' },
          { id: '3', text: 'Small tear in the inner cartilage. No fracture.' },
        ],
      },
      {
        id: 'tech',
        title: 'Technician sheet',
        date: 'November 12',
        from: 'Fairview Imaging',
        passages: [
          { id: '1', text: 'Patient positioned, right knee. Start 2:10 PM, end 2:42 PM.' },
          { id: '2', text: 'Contrast given: [handwriting can’t be read]' },
        ],
      },
    ],
    flags: [
      {
        id: '2078-1',
        lineId: 'a',
        kind: 'unsure',
        title: 'I can’t tell whether contrast was used.',
        why: 'The report points to the technician sheet, and that part of the sheet can’t be read. I have no suggestion. This one needs you.',
        evidence: [
          { doc: 'report', passage: '2' },
          { doc: 'tech', passage: '2' },
        ],
        suggest: null,
      },
    ],
  },
  {
    id: 'CLM-2085',
    provider: 'Elm Street Family Practice',
    visit: 'November 20',
    received: 'December 21',
    lines: [
      { id: 'a', code: 'V-20', label: 'Short office visit', units: 1, cents: 11000 },
      { id: 'b', code: 'M-05', label: 'Flu shot', units: 1, cents: 4200 },
    ],
    docs: [
      {
        id: 'note',
        title: 'Visit note',
        date: 'November 20',
        from: 'Elm Street Family Practice',
        passages: [
          { id: '1', text: 'Here for a mild cough, five days. No fever. Lungs clear.' },
          { id: '2', text: 'Rest and fluids. Call if it lasts another week.' },
          { id: '3', text: 'Flu shot given in the right arm.' },
        ],
      },
    ],
    flags: [],
  },
];

export const claimById = (id: string) => CLAIMS.find((c) => c.id === id);
