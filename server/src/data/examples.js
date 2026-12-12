// The five "Try an example" ideas (Section 15.4). Served by GET /api/examples;
// the first two are also used as the seeded sample debates.
export const EXAMPLES = [
  {
    id: 'smart-attendance',
    title: 'Smart Attendance using Face Recognition',
    problem:
      'Manual attendance wastes 10 minutes per lecture and proxies are common; classroom cameras can mark attendance automatically and privately.',
    targetUsers: 'University teachers and students',
    techStack: 'React, Node.js, Python, OpenCV, PostgreSQL',
    domain: 'AI/ML',
  },
  {
    id: 'study-buddy',
    title: 'AI Study Buddy for Exam Preparation',
    problem:
      'Students struggle to turn lecture slides into practice questions and revision plans before exams.',
    targetUsers: 'University students',
    techStack: 'React, Express, LLM API, PostgreSQL',
    domain: 'Education',
  },
  {
    id: 'crop-disease',
    title: 'Crop Disease Detection for Local Farmers',
    problem:
      'Small farmers cannot identify leaf diseases early and lose yield; a phone photo could give a diagnosis and treatment advice in Urdu.',
    targetUsers: 'Small-scale farmers',
    techStack: 'React Native, TensorFlow Lite, Node.js',
    domain: 'AI/ML',
  },
  {
    id: 'lost-found',
    title: 'Campus Lost and Found Portal',
    problem:
      'Lost items on campus are reported on scattered chat groups and rarely returned; a central searchable board with image matching would help.',
    targetUsers: 'Students and campus security',
    techStack: 'React, Node.js, Express, MongoDB',
    domain: 'Web',
  },
  {
    id: 'degree-verification',
    title: 'Blockchain Degree Verification',
    problem:
      'Employers spend weeks verifying degrees by post; verifiable hashes of certificates could allow instant checking.',
    targetUsers: 'Universities and employers',
    techStack: 'Solidity, React, Node.js, IPFS',
    domain: 'Blockchain',
  },
];
