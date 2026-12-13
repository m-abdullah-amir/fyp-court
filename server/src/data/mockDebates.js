// Canned debates for MOCK_AI=true (UI development and the demo backup plan).
// Three different "personalities" of debate so different ideas don't look identical.
// {title}, {users}, {tech} and {domain} are filled in from the submitted idea.

export const MOCK_DEBATES = [
  // 0: balanced, "Promising with changes"
  {
    messages: [
      "I like {title} because it starts from a pain {users} actually feel, not a solution looking for a problem. The planned stack, {tech}, is realistic for a student team and gives every member something meaty to own. It also demos well: a supervisor can see the core flow working in under two minutes, which matters on presentation day. If the team can show a measurable before-and-after for {users}, this becomes a project examiners remember rather than another app with a fancy name.",
      "My worry with {title} is novelty. Something close to this almost certainly exists already, so the team has to say clearly what they do differently, or the originality marks are gone. The problem statement also needs numbers: how often does it happen, who loses what, and how will you prove you fixed it? And I am wary of scope creep. {domain} projects love to grow extra dashboards, roles and notifications until nothing is finished properly.",
      "From a delivery point of view this is doable in eight to nine months if the team is disciplined. {tech} is a sensible combination, but the risky part is the core feature, not the screens, so build a throwaway prototype of that in the first month. Plan for real test data early, because waiting on data access is what usually sinks these projects. A four-person split of front end, back end, core logic and testing with evaluation would work well here.",
      "Fox, fair point on novelty: if the team cannot name the closest existing product and how they differ, they lose marks, so that comparison table should be written first. But similar apps existing is not a flaw on its own. Most good final year projects improve on something real for a specific group, and here that group is {users}. A focused version with a clear evaluation beats an exotic idea nobody can finish. My position: this deserves to go ahead with a sharper pitch.",
      "Jude, I agree the core feature is the real risk, which is exactly why I want it proven before anyone draws a dashboard. Valeria, a comparison table helps, but it does not fix a vague problem statement. The team should commit to two or three measurable success criteria now, like time saved or error rate, and test them with real {users}. Without that, the evaluation chapter will be opinions. My position: promising, but only with hard numbers and a frozen scope.",
      "Valeria and Fox are pointing at the same fix. Three changes would make {title} a strong FYP. First, build the core feature as an MVP by month three and cut everything that is not on the main user journey. Second, define measurable success criteria and test with at least fifteen real {users}. Third, document a short comparison with existing tools so the originality argument is explicit. Do that, and this is a solid, defensible project.",
    ],
    // The evidence wall, per turn: round 1 pins an exhibit, round 2 concedes and/or challenges one.
    evidence: [
      { exhibit: 'Solves a pain {users} feel today' },
      { exhibit: 'Close alternatives probably exist already' },
      { exhibit: 'Doable if the core is prototyped first' },
      { concede: 'B', challenge: 'B' },
      { concede: 'C', challenge: 'A' },
      { concede: 'B' },
    ],
    verdict: {
      advantages: [
        'It targets a real, recurring problem for {users}, which makes the motivation easy to explain to examiners.',
        'The planned stack ({tech}) is realistic for a student team and splits naturally across four members.',
        'The core flow is short and visual, so the final demo can show value in under two minutes.',
        'A before-and-after measurement with real users would give the report a strong results chapter.',
      ],
      disadvantages: [
        'Similar tools probably exist, and the proposal does not yet say what is different about this one.',
        'The problem statement has no numbers, so it is hard to prove the project actually fixed anything.',
        'Without a frozen scope the team risks spending months on dashboards and settings instead of the core.',
        'Access to realistic test data is not planned yet and could delay development and evaluation.',
      ],
      whyConsider: [
        'It is a practical, buildable project with clear users and a believable demo.',
        'It gives every team member a substantial area to own: interface, back end, core logic, evaluation.',
        'With a clear comparison and metrics it can comfortably reach a solid grade.',
      ],
      whyNotConsider: [
        'If the team cannot name a clear difference from existing tools, originality marks will be low.',
        'Without measurable success criteria the evaluation will rest on opinions.',
        'It may grow into a generic app if scope is not cut early.',
      ],
      improvements: [
        { title: 'Prototype the core feature first', detail: 'Build a rough version of the hardest feature in month one and freeze an MVP by month three; cut everything off the main user journey.', impact: 'high' },
        { title: 'Add measurable success criteria', detail: 'Pick two or three numbers, such as time saved or error rate, and test them with at least fifteen real {users}.', impact: 'high' },
        { title: 'Write a comparison with existing tools', detail: 'Name the three closest products and state in one table what this project does differently and why it matters.', impact: 'medium' },
        { title: 'Plan test data in week one', detail: 'Agree with the supervisor where realistic data will come from and how consent and privacy will be handled.', impact: 'medium' },
        { title: 'Schedule a mid-year usability test', detail: 'Run a short test with five users around month five so there is time to act on the feedback.', impact: 'low' },
      ],
      categoryScores: {
        originality: { score: 11, reason: 'Useful but familiar; the difference from existing tools is not stated yet.' },
        relevance: { score: 15, reason: 'A real, recurring problem for a clear group of users.' },
        technical: { score: 15, reason: 'Reasonable depth if the core feature is more than forms and lists.' },
        feasibility: { score: 15, reason: 'Achievable in a year with a disciplined MVP and early test data.' },
        scope: { score: 8, reason: 'Scope and success criteria are still vague and need to be written down.' },
      },
      summary:
        '{title} is a practical, buildable idea with clear users and a good demo. To score well it needs a sharper statement of what makes it different, measurable success criteria, and an MVP-first plan that keeps the scope under control.',
      // Titan's ruling on each exhibit of the evidence wall.
      rulings: [
        { exhibit: 'A', ruling: 'partly', reason: 'The need is real, but it has to be measured before it counts.' },
        { exhibit: 'B', ruling: 'upheld', reason: 'Similar tools exist, so the comparison must be written early.' },
        { exhibit: 'C', ruling: 'upheld', reason: 'A month-one prototype of the core feature is the right plan.' },
      ],
    },
  },

  // 1: technically strong, "Solid FYP"
  {
    messages: [
      "{title} has the two things I look for: a specific group, {users}, and a problem you can see with your own eyes. That makes it easy to explain to examiners and easy to test with real people. Technically it is not trivial either. With {tech}, the team will touch data, architecture and integration, which is exactly the depth a final year project should show. And there is genuine career value here, because this is the kind of system graduates get hired to build.",
      "I will be the bad news. The weak spot in {title} is data. Whatever the system decides or recommends, it needs realistic input, and student teams usually underestimate how hard that is to collect, clean and label. There are also privacy and consent questions when real {users} are involved, and ethics approval takes time. Finally, if accuracy is the headline claim, the team needs a proper baseline to compare against, or the results chapter will not convince anyone.",
      "This is feasible with the right order of work. Use {tech} as planned, but treat the hardest component as a research spike in month one: prove it works on a small sample before building anything around it. Keep the infrastructure simple and free, deploy early so testing happens on the real thing, and agree a data plan with the supervisor in the first two weeks. Four students can deliver this comfortably if nobody spends three months polishing the interface.",
      "Fox is right that data is the hard part, and I will concede that collecting it properly is real work. But that is a strength for an FYP, not a weakness. A clear data pipeline, consent forms and a measured baseline give the team a meaty methodology chapter that most projects lack, and {users} are reachable, so collection is realistic. My position: the data challenge makes this project more impressive, as long as the team plans it from week one.",
      "Jude, a research spike in month one is exactly the right instinct, and I would make it a go or no-go gate. Valeria, I accept that a good data plan can become a strength, but only if it exists on paper before development starts. My remaining concern is evaluation: the team must compare against a simple baseline and report honest numbers, including failures. My position: a strong idea, and it earns a high score only if the evaluation is rigorous.",
      "Let me turn this into a plan. One: run a four-week proof of concept on the hardest component and set a clear go or no-go result. Two: write the data and consent plan with the supervisor before collecting anything, and keep a held-out test set. Three: define a baseline and two measurable targets so the evaluation chapter almost writes itself. With those three changes, {title} is a strong, well-scoped final year project.",
    ],
    // The evidence wall, per turn: round 1 pins an exhibit, round 2 concedes and/or challenges one.
    evidence: [
      { exhibit: 'Specific users and a visible problem' },
      { exhibit: 'Realistic data will be hard to get' },
      { exhibit: 'Feasible with a month-one research spike' },
      { concede: 'B', challenge: 'B' },
      { concede: 'C', challenge: 'A' },
      { concede: 'B' },
    ],
    verdict: {
      advantages: [
        'A clearly defined user group ({users}) and a visible problem make the motivation convincing.',
        'The stack ({tech}) brings real engineering depth: data handling, architecture and integration.',
        'A strong data pipeline and baseline comparison would give the report an above-average methodology chapter.',
        'The finished system is directly relevant to industry jobs, which helps the team after graduation.',
        'Early deployment makes continuous testing with real users realistic.',
      ],
      disadvantages: [
        'Collecting, cleaning and labelling realistic data will take longer than the team expects.',
        'Working with real users raises privacy and consent issues that need approval time.',
        'Accuracy claims mean nothing without a baseline, which is not in the plan yet.',
        'The hardest component is unproven and could stall everything built on top of it.',
      ],
      whyConsider: [
        'It has enough technical substance to stand out from typical web-app projects.',
        'The evaluation can be quantitative, which examiners reward.',
        'It produces a portfolio piece that matches real industry work.',
        'Users are reachable, so testing with real people is realistic.',
      ],
      whyNotConsider: [
        'If data collection slips, the whole timeline slips with it.',
        'Ethics and consent paperwork could delay user testing.',
        'Without a go or no-go gate the team may sink months into an approach that does not work.',
      ],
      improvements: [
        { title: 'Run a four-week proof of concept', detail: 'Prove the hardest component on a small sample in month one and agree a go or no-go result with the supervisor.', impact: 'high' },
        { title: 'Write the data and consent plan first', detail: 'Before collecting anything, document sources, consent, anonymisation and a held-out test set.', impact: 'high' },
        { title: 'Define a baseline and two targets', detail: 'Compare against a simple baseline and set two measurable targets, then report honest results including failures.', impact: 'medium' },
        { title: 'Deploy a thin version early', detail: 'Put a minimal end-to-end version online by month three so every later test happens on the real system.', impact: 'medium' },
        { title: 'Cap interface polish time', detail: 'Agree a small, simple set of screens early and spend the saved time on testing and evaluation.', impact: 'low' },
      ],
      categoryScores: {
        originality: { score: 14, reason: 'A fresh angle for this user group, though related systems exist.' },
        relevance: { score: 16, reason: 'A specific, visible problem with reachable users.' },
        technical: { score: 19, reason: 'Real depth in data, architecture and integration, well beyond CRUD.' },
        feasibility: { score: 14, reason: 'Feasible, but data collection and ethics approval add real risk.' },
        scope: { score: 10, reason: 'Scope is reasonable; evaluation needs a baseline and explicit targets.' },
      },
      summary:
        '{title} is a technically substantial idea with a clear user group and good career value. Its risks are data collection and evaluation, so a month-one proof of concept, a written data plan and a proper baseline would turn it into a strong, defensible FYP.',
      // Titan's ruling on each exhibit of the evidence wall.
      rulings: [
        { exhibit: 'A', ruling: 'upheld', reason: 'Clear users and a problem examiners can see for themselves.' },
        { exhibit: 'B', ruling: 'partly', reason: 'Data is hard, but a week-one data plan makes it manageable.' },
        { exhibit: 'C', ruling: 'upheld', reason: 'A four-week proof of concept removes the biggest risk early.' },
      ],
    },
  },

  // 2: weaker, scope too thin, "Promising with changes" (low end)
  {
    messages: [
      "There is a good project hiding inside {title}. {users} clearly need something better than what they use today, and the team has picked familiar tools in {tech}, so they can start building from day one instead of learning everything from scratch. I also like that the idea is easy to demo to a non-technical audience. With the right focus, this could become a tidy, useful system that the university or a local organisation might actually adopt.",
      "Right now {title} reads more like a product wishlist than a final year project. The problem is described, but not measured, and I cannot tell what would count as success. My bigger concern is originality: as described, it risks being a standard create, read, update and delete app with a modern stack, which examiners see every year. Where is the hard engineering problem? Without one, the technical depth marks will be low no matter how polished it looks.",
      "I share some of that worry. The plan as written could be finished, but it might be finished too easily, which is its own risk at FYP level. {tech} will handle the basics without trouble. What is missing is one technically demanding component, such as smart matching, recommendations, real-time sync or offline support, that justifies a year of work. I would also want a written scope with must-have and nice-to-have lists before anyone opens an editor.",
      "Fox, I concede the problem needs numbers, and the team should survey {users} before writing the proposal. But calling it a wishlist is harsh. A useful system that people adopt is a perfectly valid outcome, and real adoption is something many flashier projects never achieve. Add one demanding feature, as Jude suggests, and the technical depth question goes away. My position: this is worth pursuing once it has a sharper core.",
      "Jude named the real fix: one hard component that the whole project is built around. Valeria, adoption is valuable, but you cannot measure it inside one academic year, so it cannot be the main success criterion. I want the team to choose the hard component now, explain why it is hard, and show how they will evaluate it. Until then, this is a solid app idea rather than a final year project. My position: not ready yet, but fixable.",
      "Here is how to make {title} FYP-worthy. First, pick one technically demanding feature and make it the centre of the project, with its own evaluation. Second, survey at least twenty {users} to measure the problem and turn the results into success criteria. Third, freeze a must-have scope of four or five features and push everything else to future work. That gives you depth, evidence and a finish line, which is what examiners reward.",
    ],
    // The evidence wall, per turn: round 1 pins an exhibit, round 2 concedes and/or challenges one.
    evidence: [
      { exhibit: 'Familiar tools and an easy demo' },
      { exhibit: 'A CRUD app with no hard problem' },
      { exhibit: 'Needs one technically demanding feature' },
      { concede: 'B', challenge: 'B' },
      { concede: 'C', challenge: 'A' },
      { concede: 'B' },
    ],
    verdict: {
      advantages: [
        '{users} have a genuine need, so the project is easy to motivate.',
        'The familiar stack ({tech}) means the team can be productive from the first week.',
        'The idea is simple to demo to non-technical examiners.',
        'A focused version could realistically be adopted by real users.',
      ],
      disadvantages: [
        'As described it is close to a standard CRUD application, which limits technical depth marks.',
        'The problem is not measured, so success is undefined.',
        'Originality is weak: many similar systems are built as student projects every year.',
        'There is no clear evaluation plan beyond "it works".',
        'Feature ideas read like a wishlist rather than a bounded scope.',
      ],
      whyConsider: [
        'It is low risk to build and easy to demonstrate.',
        'Adding one demanding feature would lift it into a strong project.',
        'A user survey could quickly turn it into an evidence-based proposal.',
      ],
      whyNotConsider: [
        'Without a hard engineering problem it may not justify a full year of work.',
        'Examiners may see it as too similar to existing apps and past projects.',
        'Adoption, its main benefit, is hard to measure within the academic year.',
        'The current scope has no finish line.',
      ],
      improvements: [
        { title: 'Add one technically demanding feature', detail: 'Build the project around something hard, such as smart matching, recommendations, real-time sync or offline support, and evaluate it on its own.', impact: 'high' },
        { title: 'Survey users to measure the problem', detail: 'Survey at least twenty {users} and turn the findings into two or three measurable success criteria.', impact: 'high' },
        { title: 'Freeze a must-have scope', detail: 'Write a list of four or five must-have features and move everything else to a future-work section.', impact: 'medium' },
        { title: 'Benchmark against existing solutions', detail: 'Compare the finished system with how {users} solve the problem today, using time or error counts.', impact: 'medium' },
        { title: 'Plan a small pilot', detail: 'Run a two-week pilot with a handful of real users near the end to gather evidence for the report.', impact: 'low' },
      ],
      categoryScores: {
        originality: { score: 8, reason: 'Close to many existing apps and past projects; no distinctive angle yet.' },
        relevance: { score: 13, reason: 'A real need, but the problem has not been measured.' },
        technical: { score: 11, reason: 'Mostly standard CRUD unless a demanding component is added.' },
        feasibility: { score: 16, reason: 'Very achievable with the familiar stack; low delivery risk.' },
        scope: { score: 7, reason: 'Wishlist-style scope with no measurable success criteria.' },
      },
      summary:
        '{title} is useful and easy to build, but as described it lacks a hard engineering problem and a measurable goal. Adding one demanding feature, measuring the problem with real users and freezing the scope would make it a credible FYP.',
      // Titan's ruling on each exhibit of the evidence wall.
      rulings: [
        { exhibit: 'A', ruling: 'partly', reason: 'Easy to demo, but familiar tools alone earn few marks.' },
        { exhibit: 'B', ruling: 'upheld', reason: 'As described, the project has no hard engineering core yet.' },
        { exhibit: 'C', ruling: 'upheld', reason: 'One demanding feature, properly evaluated, would fix the depth.' },
      ],
    },
  },
];
