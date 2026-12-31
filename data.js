// GCET (CVM University) — B.Tech IT Semester 6 (Div A) Timetable Data
// Academic Year 2026-2027 (Even Semester) | Effective from 01st January 2027

const META = {
  college: 'G H Patel College of Engineering & Technology',
  shortCollege: 'GCET · CVM University',
  program: 'B.TECH. IT',
  semester: 'Semester 6',
  division: 'Div A',
  facultyCode: '02',
  programCode: '08',
  defaultRoom: 'A314',
  effectiveFrom: '01 Jan 2027',
  academicYear: '2026–2027',
  preparedBy: 'Mr. Rahul Patel / Ms. Komal Rohit',
  hod: 'Dr. Nikhil Gondaliya',
  principal: 'Dr. Kaushik Nath'
};

const FACULTY = {
  NNG: 'Dr. Nikhil Gondaliya',
  NC: 'Dr. Narendra Chauhan',
  HTC: 'Dr. Hetal Chudasama',
  PB: 'Dr. Prem Balani',
  VSP: 'Mr. Vishal Prajapati',
  RP: 'Mr. Rahul Patel',
  KP: 'Mr. Kush Patel',
  VP: 'Ms. Vagmita Pandya',
  MG: 'Mr. Mahek Gohil',
  JP: 'Mr. Jay Pandya',
  SB: 'Mr. Sulabh Bhatt',
  DVM: 'Mr. Digvijaysing Mahida',
  KR: 'Faculty KR (CVIP)',
  SS: 'Faculty SS (MPR)'
};

const HERO_CHARACTERS = {
  spiderman: {
    id: 'spiderman',
    name: 'Spider-Man',
    tagline: 'Friendly Neighborhood Scheduler',
    sfx: 'THWIP!',
    color: '#e23636',
    accent: '#2563eb',
    img: './assets/char-spiderman.jpg',
    subjects: ['DMBI', 'AWD', 'CVIP'],
    quote: "You can't save everyone? That's exactly what I'm gonna do!"
  },
  thor: {
    id: 'thor',
    name: 'Thor',
    tagline: 'God of ML & Thunder',
    sfx: 'KRAAK!',
    color: '#38bdf8',
    accent: '#0284c7',
    img: './assets/char-thor.jpg',
    subjects: ['ML', 'IOT'],
    quote: "I'm not even surprised Loki is alive. I'm surprised he has a job!"
  },
  ironman: {
    id: 'ironman',
    name: 'Iron Man',
    tagline: 'Armor & Mini Project Lead',
    sfx: 'ZOOM!',
    color: '#f59e0b',
    accent: '#dc2626',
    img: './assets/char-ironman.jpg',
    subjects: ['MPR', 'INS'],
    quote: 'He does what needs to be done.'
  },
  doom: {
    id: 'doom',
    name: 'Doctor Doom',
    tagline: 'Master of Supply Chains',
    sfx: 'DOOM!',
    color: '#10b981',
    accent: '#047857',
    img: './assets/char-doom.jpg',
    subjects: ['OE', 'OE_LAB', 'MINOR'],
    quote: 'Hell answers to me! For I am DOOM!'
  }
};

// Daily rotating quotes from Avengers: Doomsday (2026) — one fresh quote every day
const DOOMSDAY_QUOTES = [
  { text: "That's exactly what I'm gonna do!", speaker: 'Spider-Man', hero: 'spiderman' },
  { text: "Hell answers to me! For I am DOOM!", speaker: 'Doctor Doom', hero: 'doom' },
  { text: "I'm not even surprised Loki is alive. I'm surprised he has a job!", speaker: 'Thor', hero: 'thor' },
  { text: "Death comes for us all. The question isn't 'Are you prepared to die?' — it's 'Who will you be when you close your eyes?'", speaker: 'Magneto', hero: 'doom' },
  { text: "I'm not your bub.", speaker: 'Spider-Man', hero: 'spiderman' },
  { text: "I am the Flood, but I am also the Ark.", speaker: 'Doctor Doom', hero: 'doom' },
  { text: "So just accept that 'impossible' is merely our day-to-day.", speaker: 'Loki', hero: 'thor' },
  { text: "To me, my X-Men!", speaker: 'Cyclops', hero: 'ironman' },
  { text: "I swear, you will beg for Hel long before I grant it!", speaker: 'Thor', hero: 'thor' },
  { text: "You call yourself heroes? You shall all kneel before Doom.", speaker: 'Doctor Doom', hero: 'doom' },
  { text: "The sun shines on your friend in Valhalla, he was worthy to the end.", speaker: 'Doctor Doom', hero: 'doom' },
  { text: "Young? I'm pushin' fifty!", speaker: 'Spider-Man', hero: 'spiderman' },
  { text: "I'm not a man! I'm a mutant. And I will be your end.", speaker: 'Magneto', hero: 'ironman' },
  { text: "You knew one Stark. But Doom has buried… thousands.", speaker: 'Doctor Doom', hero: 'doom' }
];

const SUBJECTS = {
  INS: {
    key: 'INS',
    code: '202046708',
    name: 'Information Network Security',
    short: 'INS',
    ltpc: '3-0-2-4',
    credits: 4,
    hero: 'ironman',
    theme: 'ins',
    defaultRoom: 'A314',
    type: 'Core'
  },
  ML: {
    key: 'ML',
    code: '202045609',
    name: 'Machine Learning',
    short: 'ML',
    ltpc: '3-0-2-4',
    credits: 4,
    hero: 'thor',
    theme: 'ml',
    defaultRoom: 'A314',
    type: 'Core'
  },
  IOT: {
    key: 'IOT',
    code: '202046709',
    name: 'Internet of Things',
    short: 'IOT',
    ltpc: '3-0-2-4',
    credits: 4,
    hero: 'thor',
    theme: 'iot',
    defaultRoom: 'A314',
    type: 'Core'
  },
  MPR: {
    key: 'MPR',
    code: '202040601',
    name: 'Mini Project',
    short: 'MPR',
    ltpc: '0-0-4-4',
    credits: 4,
    hero: 'ironman',
    theme: 'mpr',
    defaultRoom: 'Lab',
    type: 'Project'
  },
  DMBI: {
    key: 'DMBI',
    code: '202046706',
    name: 'Data Mining & Business Intelligence',
    short: 'DMBI',
    ltpc: '3-0-2-4',
    credits: 4,
    hero: 'spiderman',
    theme: 'pe',
    defaultRoom: 'A315',
    type: 'Prof. Elective'
  },
  AWD: {
    key: 'AWD',
    code: '202046701',
    name: 'Advanced Web Development',
    short: 'AWD',
    ltpc: '3-0-2-4',
    credits: 4,
    hero: 'spiderman',
    theme: 'pe',
    defaultRoom: 'A119',
    type: 'Prof. Elective'
  },
  CVIP: {
    key: 'CVIP',
    code: '202046705',
    name: 'Computer Vision & Image Processing',
    short: 'CVIP',
    ltpc: '3-0-2-4',
    credits: 4,
    hero: 'spiderman',
    theme: 'pe',
    defaultRoom: 'A314',
    type: 'Prof. Elective'
  },
  OE: {
    key: 'OE',
    code: 'OPEN-EL',
    name: 'Supply Chain Management',
    short: 'SCM (OE)',
    ltpc: '3-0-0-3',
    credits: 3,
    hero: 'doom',
    theme: 'oe',
    defaultRoom: 'Batch A',
    type: 'Open Elective'
  },
  OE_LAB: {
    key: 'OE_LAB',
    code: 'OPEN-LAB',
    name: 'Supply Chain Management Lab',
    short: 'OE LAB',
    ltpc: 'Lab',
    credits: 0,
    hero: 'doom',
    theme: 'oe',
    defaultRoom: 'Batch A · OE Lab',
    type: 'Open Elective'
  },
  MINOR: {
    key: 'MINOR',
    code: 'MINOR',
    name: 'Minor Specialization Lecture',
    short: 'Minor Lect',
    ltpc: '—',
    credits: 0,
    hero: 'doom',
    theme: 'minor',
    defaultRoom: 'Dept',
    type: 'Minor'
  },
  MINOR_LAB: {
    key: 'MINOR_LAB',
    code: 'MINOR-LAB',
    name: 'Minor Specialization Lab',
    short: 'Minor Lab',
    ltpc: '—',
    credits: 0,
    hero: 'doom',
    theme: 'minor',
    defaultRoom: 'Lab',
    type: 'Minor'
  },
  BREAK: {
    key: 'BREAK',
    code: 'BREAK',
    name: 'Lunch & Recharge Break',
    short: 'BREAK',
    hero: 'spiderman',
    theme: 'break',
    defaultRoom: 'Canteen',
    type: 'Break'
  }
};

// Official time slots (minutes since midnight)
const TIME_SLOTS = [
  { id: 0, label: '9:05 – 9:55 AM', short: '9:05', startMin: 545, endMin: 595 },
  { id: 1, label: '10:00 – 10:50 AM', short: '10:00', startMin: 600, endMin: 650 },
  { id: 2, label: '10:55 – 11:45 AM', short: '10:55', startMin: 655, endMin: 705 },
  { id: 3, label: '11:50 AM – 12:40 PM', short: '11:50', startMin: 710, endMin: 760 },
  { id: 4, label: '12:40 – 1:25 PM', short: '12:40', startMin: 760, endMin: 805, isBreak: true },
  { id: 5, label: '1:25 – 2:15 PM', short: '1:25', startMin: 805, endMin: 855 },
  { id: 6, label: '2:20 – 3:10 PM', short: '2:20', startMin: 860, endMin: 910 },
  { id: 7, label: '3:15 – 4:05 PM', short: '3:15', startMin: 915, endMin: 965 },
  { id: 8, label: '4:10 – 5:00 PM', short: '4:10', startMin: 970, endMin: 1020 }
];

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_SHORT = { Monday: 'MON', Tuesday: 'TUE', Wednesday: 'WED', Thursday: 'THU', Friday: 'FRI', Saturday: 'SAT' };

// Every entry references slotStart..slotEnd (inclusive indices into TIME_SLOTS)
// Elective lectures have `elective: { AWD: {...}, DMBI: {...}, CVIP: {...} }`
// Batch labs have `batches: { '1A08': {...}, '1B08': {...}, '1C08': {...}, '1D08': {...} }`
// Elective labs have `electiveLabs: { DMBI: { batch, room, faculty }, ... }`
const SCHEDULE = {
  Monday: [
    {
      slotStart: 2, slotEnd: 2, kind: 'lecture',
      subject: 'IOT', faculty: 'RP', room: 'A314'
    },
    {
      slotStart: 3, slotEnd: 3, kind: 'lecture',
      subject: 'INS', faculty: 'DVM', room: 'A314'
    },
    {
      slotStart: 5, slotEnd: 6, kind: 'lab',
      batches: {
        '1A08': { subject: 'MPR', room: 'D303A', faculty: 'PB' },
        '1B08': { subject: 'MPR', room: 'D303B', faculty: 'HTC' },
        '1C08': { subject: 'INS', room: 'D303D', faculty: 'DVM' },
        '1D08': { subject: 'ML', room: 'D203E', faculty: 'NC' }
      }
    },
    {
      slotStart: 7, slotEnd: 7, kind: 'lecture',
      subject: 'ML', faculty: 'KP', room: 'A314'
    },
    {
      slotStart: 8, slotEnd: 8, kind: 'oe',
      subject: 'OE', faculty: '', room: 'Batch A'
    }
  ],

  Tuesday: [
    {
      slotStart: 2, slotEnd: 2, kind: 'lecture',
      subject: 'INS', faculty: 'DVM', room: 'A314'
    },
    {
      slotStart: 3, slotEnd: 3, kind: 'elective',
      elective: {
        AWD: { subject: 'AWD', faculty: 'VP', room: 'A119' },
        DMBI: { subject: 'DMBI', faculty: 'SB', room: 'A315' },
        CVIP: { subject: 'CVIP', faculty: 'KR', room: 'A314' }
      }
    },
    {
      slotStart: 5, slotEnd: 6, kind: 'lab',
      batches: {
        '1A08': { subject: 'INS', room: 'D303D', faculty: 'DVM' },
        '1B08': { subject: 'INS', room: 'D303B', faculty: 'MG' },
        '1C08': { subject: 'ML', room: 'D203E', faculty: 'KP' },
        '1D08': { subject: 'MPR', room: 'D303A', faculty: 'VSP' }
      }
    },
    {
      slotStart: 7, slotEnd: 8, kind: 'lab',
      batches: {
        '1A08': { subject: 'IOT', room: 'D203D', faculty: 'RP' }
      },
      note: '1A08 Batch Only'
    }
  ],

  Wednesday: [
    {
      slotStart: 2, slotEnd: 3, kind: 'peLab',
      peLabs: [
        { pe: 'AWD', batch: '1A08', subject: 'AWD', room: 'D303A', faculty: 'VP' },
        { pe: 'CVIP', batch: '1B08', subject: 'CVIP', room: 'D303D', faculty: 'KR' },
        { pe: 'CVIP', batch: '1C08', subject: 'CVIP', room: 'D303E', faculty: 'KP' }
      ]
    },
    {
      slotStart: 5, slotEnd: 6, kind: 'lab',
      batches: {
        '1A08': { subject: 'MPR', room: 'D303A', faculty: 'HTC' },
        '1B08': { subject: 'ML', room: 'D203E', faculty: 'JP' },
        '1C08': { subject: 'MPR', room: 'D303B', faculty: 'NC' },
        '1D08': { subject: 'INS', room: 'D303D', faculty: 'DVM' }
      }
    },
    {
      slotStart: 7, slotEnd: 7, kind: 'elective',
      elective: {
        AWD: { subject: 'AWD', faculty: 'VP', room: 'A218' },
        DMBI: { subject: 'DMBI', faculty: 'SB', room: 'A315' },
        CVIP: { subject: 'CVIP', faculty: 'KR', room: 'A314' }
      }
    },
    {
      slotStart: 8, slotEnd: 8, kind: 'oe',
      subject: 'OE', faculty: '', room: 'Batch A'
    }
  ],

  Thursday: [
    {
      slotStart: 1, slotEnd: 1, kind: 'lecture',
      subject: 'ML', faculty: 'KP', room: 'A314'
    },
    {
      slotStart: 2, slotEnd: 3, kind: 'peLab',
      peLabs: [
        { pe: 'CVIP', batch: '1A08', subject: 'CVIP', room: 'D203E', faculty: 'KR' },
        { pe: 'DMBI', batch: '1A08', subject: 'DMBI', room: 'D203B', faculty: 'SB' }
      ]
    },
    {
      slotStart: 5, slotEnd: 6, kind: 'lab',
      batches: {
        '1A08': { subject: 'ML', room: 'D203E', faculty: 'KP' },
        '1B08': { subject: 'MPR', room: 'D303A', faculty: 'SS' },
        '1C08': { subject: 'MPR', room: 'D303B', faculty: 'MG' },
        '1D08': { subject: 'MPR', room: 'D303D', faculty: 'VSP' }
      }
    },
    {
      slotStart: 7, slotEnd: 7, kind: 'lecture',
      subject: 'IOT', faculty: 'RP', room: 'A314'
    }
  ],

  Friday: [
    {
      slotStart: 1, slotEnd: 1, kind: 'lecture',
      subject: 'IOT', faculty: 'RP', room: 'A314'
    },
    {
      slotStart: 2, slotEnd: 2, kind: 'lecture',
      subject: 'ML', faculty: 'KP', room: 'A314'
    },
    {
      slotStart: 3, slotEnd: 3, kind: 'elective',
      elective: {
        AWD: { subject: 'AWD', faculty: 'VP', room: 'A119' },
        DMBI: { subject: 'DMBI', faculty: 'SB', room: 'A315' },
        CVIP: { subject: 'CVIP', faculty: 'KR', room: 'A314' }
      }
    },
    {
      slotStart: 6, slotEnd: 6, kind: 'lecture',
      subject: 'INS', faculty: 'DVM', room: 'A314'
    },
    {
      slotStart: 7, slotEnd: 7, kind: 'oe', optionalOELab: true,
      subject: 'OE_LAB', faculty: '', room: 'OE Lab'
    },
    {
      slotStart: 8, slotEnd: 8, kind: 'oe',
      subject: 'OE', faculty: '', room: 'Batch A'
    }
  ],

  Saturday: [
    {
      slotStart: 0, slotEnd: 0, kind: 'minor',
      subject: 'MINOR', faculty: '', room: 'Dept'
    },
    {
      slotStart: 1, slotEnd: 3, kind: 'minor',
      subject: 'MINOR_LAB', faculty: '', room: 'Lab'
    },
    {
      slotStart: 5, slotEnd: 5, kind: 'minor',
      subject: 'MINOR', faculty: '', room: 'Dept'
    },
    {
      slotStart: 6, slotEnd: 6, kind: 'minor',
      subject: 'MINOR_LAB', faculty: '', room: 'Lab'
    }
  ]
};
