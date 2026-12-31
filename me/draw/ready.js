// Finished drawings for the questions that come most. They're also what is shown when no AI answers. Every number in them is made up or general knowledge.
// ask: what someone says for it. The one with the longest match is taken.
export const READY = [
  {
    id: 'compound', ask: [/\bcompound(?:ing|ed)?(?: interest)?\b/, /\binterest on interest\b/, /\bhow (?:does|do|will|would) (?:my )?(?:money|sip|savings?) grow\b/, /\bwhat (?:is|s) (?:a |an )?sip\b/],
    scene: {
      v: 1, title: 'How small coins become a tree', form: 'grow', example: true,
      dials: [{ id: 'monthly', label: 'Every month', min: 500, max: 25000, step: 500, value: 5000, unit: '₹' }, { id: 'years', label: 'Years', min: 0, max: 40, step: 1, value: 20, unit: 'years', time: true }, { id: 'rate', label: 'Growth a year', min: 4, max: 16, step: 0.5, value: 12, unit: '%' }],
      sums: [{ id: 'worth', use: 'sip', with: { monthly: 'monthly', rate: 'rate', years: 'years' } }, { id: 'paid', use: 'paid', with: { monthly: 'monthly', years: 'years' } }, { id: 'growth', expr: 'worth-paid' }, { id: 'ten', use: 'sip', with: { monthly: 'monthly', rate: 'rate', years: 10 } }],
      steps: [{ say: 'Plant {monthly} every month. At first it is only a few coins in the ground.' }, { say: 'What you put in grows in a straight line.' }, { say: 'But the money it earns starts to earn as well. That is compounding, and the line bends up.' }, { say: 'After ten years you have {ten}.' }, { say: 'After {years} it is {worth}, and {growth} of that is growth you never paid in.' }],
      parts: [
        { id: 'tree', is: 'thing', of: 'money-tree', grow: 'worth', step: 0, cue: 'plant', more: 'The tree is as big as your money: {worth} after {years}.' },
        { id: 'rain', is: 'particles', kind: 'coin', to: 'tree', step: 0, cue: 'coins' },
        { id: 'in', is: 'curve', sum: 'paid', step: 1, cue: 'straight line', label: 'You put in', tone: 'sky', more: 'You put in {paid} in {years}: the same amount every month.' },
        { id: 'line', is: 'curve', sum: 'worth', step: 2, cue: 'compounding', label: 'It becomes', tone: 'gold', more: 'Growth on growth. The longer it goes on, the steeper it gets.' },
        { id: 'y10', is: 'label', when: '10', step: 3, cue: 'ten years', label: '{ten}', more: 'Half the time, but far less than half the money.' },
        { id: 'total', is: 'number', value: 'worth', step: 4, cue: '{worth}', label: 'after {years}', tone: 'gold', more: '{worth}: {paid} is yours, and {growth} is growth.' },
      ],
    },
  },
  {
    id: 'rag', ask: [/\brag\b/, /\bretrieval(?: augmented)?(?: generation)?\b/, /\bhow (?:does )?(?:ai|chatgpt|gemini|claude|an? (?:ai|llm|model)) (?:looks?|find|search|read)s? (?:up|in|my)\b/],
    scene: {
      v: 1, title: 'How an AI looks things up', form: 'flow',
      steps: [{ say: 'You ask a question.' }, { say: 'It is turned into numbers that stand for its meaning.' }, { say: 'Those numbers search a library of your documents, for pages that mean the same.' }, { say: 'The best few pages are pulled out.' }, { say: 'The model reads them together with your question.' }, { say: 'So the answer comes from your pages, and not from its memory.' }],
      parts: [
        { id: 'ask', is: 'node', of: 'question', label: 'Your question', step: 0, cue: 'question', tone: 'ink', more: 'In plain words, just as you would ask a person.' },
        { id: 'numbers', is: 'node', of: 'vectors', label: 'Meaning as numbers', step: 1, cue: 'numbers', tone: 'sky', more: 'This is called an embedding: texts that mean the same get numbers that lie close together.' },
        { id: 'library', is: 'node', of: 'database', label: 'Your documents', step: 2, cue: 'library', tone: 'mint', more: 'Every page was turned into numbers once before, so searching thousands takes a blink.' },
        { id: 'pages', is: 'node', of: 'document', label: 'The best pages', step: 3, cue: 'pages', tone: 'gold', more: 'Usually three to ten short pieces, the ones closest in meaning.' },
        { id: 'model', is: 'node', of: 'robot', label: 'The model reads', step: 4, cue: 'model', tone: 'mint', more: 'The question and the pages go in as one text.' },
        { id: 'answer', is: 'node', of: 'chat', label: 'An answer with proof', step: 5, cue: 'answer', tone: 'gold', more: 'It can say which page each fact is from, so you can check it.' },
      ],
      links: [{ from: 'ask', to: 'numbers', flow: true }, { from: 'numbers', to: 'library', flow: true }, { from: 'library', to: 'pages', flow: true }, { from: 'pages', to: 'model', flow: true }, { from: 'model', to: 'answer', flow: true }],
    },
  },
  {
    id: 'squat', ask: [/\bmuscles? (?:does|do|in|for|used (?:in|by)) (?:a |the )?(?:barbell )?squats?\b/, /\bsquats?\b.*\bmuscles?\b/, /\bmuscles?\b.*\bsquats?\b/, /\bwhat (?:does|do) (?:a )?squats? (?:work|train|hit|use)\b/],
    scene: {
      v: 1, title: 'What a squat works', form: 'body', source: 'Ballast’s muscle list',
      steps: [{ say: 'A squat is a big push from the legs.' }, { say: 'The front of your thighs, the quads, do most of the work.' }, { say: 'Your glutes drive you up from the bottom.' }, { say: 'The inner thighs and the hamstrings keep the knees and hips steady.' }, { say: 'And your lower back holds the bar still.' }],
      parts: [
        { id: 'move', is: 'move', of: 'squat', step: 0, cue: 'squat', label: 'Squat', more: 'Down until the thighs are level, then push the floor away.' },
        { id: 'quads', is: 'muscle', name: 'quads', level: 1, step: 1, cue: 'quads', label: 'Quads', more: 'They straighten the knee. The deeper you go, the more they work.' },
        { id: 'glutes', is: 'muscle', name: 'glutes', level: 0.9, step: 2, cue: 'glutes', label: 'Glutes', more: 'They open the hip. They work hardest at the bottom.' },
        { id: 'adductors', is: 'muscle', name: 'adductors', level: 0.5, step: 3, cue: 'inner thighs', label: 'Inner thighs', more: 'A wider stance gives them more to do.' },
        { id: 'hamstrings', is: 'muscle', name: 'hamstrings', level: 0.35, step: 3, cue: 'hamstrings', label: 'Hamstrings', more: 'They only help here. Train them with deadlifts or leg curls.' },
        { id: 'back', is: 'muscle', name: 'lower-back', level: 0.4, step: 4, cue: 'lower back', label: 'Lower back', more: 'It doesn’t move. It holds, and that is work too.' },
      ],
    },
  },
  {
    id: 'half', ask: [/\b(?:road|way|plan|path|train(?:ing)?|get(?:ting)?|ready)\b.*\bhalf[ -]?marathon\b/, /\bhalf[ -]?marathon\b/],
    scene: {
      v: 1, title: 'The road to a half marathon', form: 'road', example: true,
      steps: [{ say: 'This is where you start: five kilometres, easy.' }, { say: 'By week four the long run is eight kilometres.' }, { say: 'Week seven brings twelve. That is more than halfway.' }, { say: 'In week ten comes the longest one, sixteen or seventeen.' }, { say: 'Then an easy week, so that your legs are fresh.' }, { say: 'And on race day, twenty-one point one.' }],
      parts: [
        { id: 'now', is: 'milestone', when: 'Now', label: '5 km, easy', here: true, of: 'runner', step: 0, cue: 'start', more: 'You should be able to talk while you run it.' },
        { id: 'w4', is: 'milestone', when: 'Week 4', label: '8 km', step: 1, cue: 'week four', more: 'One long run a week. The others stay short.' },
        { id: 'w7', is: 'milestone', when: 'Week 7', label: '12 km', step: 2, cue: 'week seven', more: 'Drink before you are thirsty from here on.' },
        { id: 'w10', is: 'milestone', when: 'Week 10', label: '16 km', step: 3, cue: 'week ten', more: 'The longest run of the plan. Slow is right.' },
        { id: 'rest', is: 'milestone', when: 'Week 11', label: 'Easy week', step: 4, cue: 'easy week', tone: 'sky', more: 'Half the distance. You don’t get weaker in a week, only fresher.' },
        { id: 'race', is: 'milestone', when: 'Race day', label: '21.1 km', of: 'finish', step: 5, cue: 'race day', tone: 'gold', more: 'Start slower than you want to. The race begins at fifteen.' },
      ],
    },
  },
  {
    id: 'phones', ask: [/\b(?:two|2|both|compare|which) (?:\w+ )?(?:phones?|mobiles?|smartphones?)\b/, /\bphones? side by side\b/, /\b(?:small|big|compact|large) (?:phone )?(?:or|vs|versus|against) (?:a )?(?:small|big|compact|large) phone\b/],
    scene: {
      v: 1, title: 'A small phone and a big one', form: 'compare', example: true,
      steps: [{ say: 'Here are two phones side by side: a small one and a big one.' }, { say: 'The big one has more screen, and a battery that lasts longer.' }, { say: 'It also sees further, with a sharper camera.' }, { say: 'But the small one weighs far less, and it costs less too.' }],
      parts: [
        { id: 'small', is: 'column', of: 'phone', label: 'The small one', step: 0, cue: 'two phones', tone: 'sky', more: 'Fits every pocket, and one hand is enough.' },
        { id: 'big', is: 'column', of: 'phone', label: 'The big one', step: 0, cue: 'side by side', tone: 'mint', size: 1.25, more: 'Better for films and maps. You need both hands.' },
        { id: 'screen', is: 'row', label: 'Screen', values: [6.1, 6.8], unit: 'inches', better: 'high', step: 1, cue: 'screen' },
        { id: 'battery', is: 'row', label: 'Battery', values: [4000, 5000], unit: 'mAh', better: 'high', step: 1, cue: 'battery' },
        { id: 'camera', is: 'row', label: 'Camera', values: [50, 200], unit: 'MP', better: 'high', step: 2, cue: 'camera' },
        { id: 'weight', is: 'row', label: 'Weight', values: [167, 232], unit: 'g', better: 'low', step: 3, cue: 'weighs' },
        { id: 'price', is: 'row', label: 'Price', values: [64999, 109999], unit: '₹', better: 'low', step: 3, cue: 'costs' },
      ],
    },
  },
  {
    id: 'sip-fd', ask: [/\bsip\b.*\b(?:fd|rd|fixed deposits?|recurring deposits?|bank)\b/, /\b(?:fd|rd|fixed deposits?)\b.*\b(?:sip|mutual funds?|funds?)\b/, /\bcompare\b.*\bfixed deposit\b/],
    scene: {
      v: 1, title: 'A fund or a fixed deposit', form: 'compare', example: true,
      dials: [{ id: 'monthly', label: 'Every month', min: 500, max: 25000, step: 500, value: 5000, unit: '₹' }, { id: 'years', label: 'Years', min: 1, max: 30, step: 1, value: 15, unit: 'years', time: true }],
      sums: [{ id: 'fund', use: 'sip', with: { monthly: 'monthly', rate: 12, years: 'years' } }, { id: 'bank', use: 'rd', with: { monthly: 'monthly', rate: 7, years: 'years' } }, { id: 'paid', use: 'paid', with: { monthly: 'monthly', years: 'years' } }, { id: 'fund-more', expr: 'fund-paid' }, { id: 'bank-more', expr: 'bank-paid' }],
      steps: [{ say: 'The same {monthly} every month, once into a fund and once into the bank.' }, { say: 'After {years} you have put in {paid} either way.' }, { say: 'At seven percent the bank makes {bank} of it. At twelve, the fund makes {fund}.' }, { say: 'But nobody promises you the twelve. A fund can fall for years, and a deposit can’t.' }],
      parts: [
        { id: 'sip', is: 'column', of: 'money-tree', grow: 'fund', label: 'Fund, if 12% a year', step: 0, cue: 'fund', tone: 'gold', more: 'Over long times Indian share funds made about this much, with bad years in between.' },
        { id: 'fd', is: 'column', of: 'safe', grow: 'bank', label: 'Bank, at 7% a year', step: 0, cue: 'bank', tone: 'sky', more: 'The bank says beforehand what you get, and insures up to five lakh rupees.' },
        { id: 'in', is: 'row', label: 'You put in', values: ['paid', 'paid'], better: 'none', step: 1, cue: 'put in' },
        { id: 'worth', is: 'row', label: 'It’s worth', values: ['fund', 'bank'], better: 'high', step: 2, cue: 'seven percent' },
        { id: 'gain', is: 'row', label: 'Growth', values: ['fund-more', 'bank-more'], better: 'high', step: 2, cue: 'twelve' },
        { id: 'risk', is: 'row', label: 'Can it fall?', values: ['Yes, for years', 'No'], better: 'none', step: 3, cue: 'fall' },
      ],
    },
  },
  {
    id: 'sleep', ask: [/\bsleep(?:ing)?\b.*\b(?:muscles?|grow|recover\w*|strength|gains?)\b/, /\bmuscles?\b.*\b(?:sleep|grow|recover\w*|rest)\b/, /\brecovery\b/],
    scene: {
      v: 1, title: 'You grow while you sleep', form: 'cycle',
      steps: [{ say: 'Training doesn’t build muscle. It breaks it down a little.' }, { say: 'Food brings what is needed: protein, the bricks.' }, { say: 'Then you sleep, and in deep sleep growth hormone goes up.' }, { say: 'Now the body mends every fibre, a bit thicker than before.' }, { say: 'So you wake up stronger, and can lift a little more.' }],
      parts: [
        { id: 'sleep', is: 'thing', of: 'sleeper', step: 2, cue: 'sleep', label: 'Sleep', tone: 'sky', more: 'Seven to nine hours. With too little of it, the same training builds less.' },
        { id: 'train', is: 'node', of: 'barbell', label: 'Train', step: 0, cue: 'training', tone: 'mint', more: 'Hard sets leave tiny tears in the fibres. That is the signal to build.' },
        { id: 'eat', is: 'node', of: 'plate', label: 'Eat', step: 1, cue: 'food', tone: 'gold', more: 'Protein in every meal, not all of it in one.' },
        { id: 'rest', is: 'node', of: 'moon', label: 'Deep sleep', step: 2, cue: 'deep sleep', tone: 'sky', more: 'Most of it comes in the first half of the night, so a late bedtime costs you the best part.' },
        { id: 'mend', is: 'node', of: 'muscle-fibre', label: 'Repair', step: 3, cue: 'mends', tone: 'rose', more: 'It goes on for one to two days after a hard session.' },
        { id: 'strong', is: 'node', of: 'kettlebell', label: 'Stronger', step: 4, cue: 'stronger', tone: 'mint', more: 'Now add a little weight or one more rep, and the circle starts again.' },
      ],
      links: [{ from: 'train', to: 'eat', flow: true }, { from: 'eat', to: 'rest', flow: true }, { from: 'rest', to: 'mend', flow: true }, { from: 'mend', to: 'strong', flow: true }, { from: 'strong', to: 'train', flow: true }],
    },
  },
  {
    id: 'network', ask: [/\bneural (?:network|net)s?\b/, /\bhow (?:does |do )?(?:an? )?(?:ai|machines?|network|model)s? learns?\b/, /\bdeep learning\b/, /\bback ?propagation\b/],
    scene: {
      v: 1, title: 'How a network learns', form: 'layers',
      steps: [{ say: 'A picture goes in as numbers, one for each dot.' }, { say: 'The first layer finds edges.' }, { say: 'The next one puts edges together into shapes, such as an ear.' }, { say: 'The last layer makes a guess: cat, dog or bird.' }, { say: 'If the guess is wrong, the error runs back, and every connection changes a tiny bit.' }, { say: 'Do that a million times, and it has learned.' }],
      parts: [
        { id: 'in', is: 'layer', count: 6, label: 'A picture', step: 0, cue: 'picture', tone: 'ink', of: 'cat', more: 'Each dot is just a number for how bright it is.' },
        { id: 'edges', is: 'layer', count: 7, label: 'Edges', step: 1, cue: 'edges', tone: 'sky', more: 'Nobody tells it to look for edges. It finds out that they help.' },
        { id: 'shapes', is: 'layer', count: 5, label: 'Shapes', step: 2, cue: 'shapes', tone: 'mint', more: 'Each layer uses what the one before it has found.' },
        { id: 'guess', is: 'layer', count: 3, label: 'Cat, dog or bird?', step: 3, cue: 'guess', tone: 'gold', more: 'The brightest one is the answer.' },
      ],
      links: [{ from: 'in', to: 'edges', flow: true }, { from: 'edges', to: 'shapes', flow: true }, { from: 'shapes', to: 'guess', flow: true }, { from: 'guess', to: 'in', label: 'The error runs back', step: 4, flow: true }],
    },
  },
  {
    id: 'water', ask: [/\bwater cycle\b/, /\b(?:how|why) (?:does )?(?:it )?rains?\b/, /\bwhere (?:does )?(?:the )?rain comes? from\b/, /\bevaporation\b/],
    scene: {
      v: 1, title: 'Where the rain comes from', form: 'scene', ground: 6.9,
      steps: [{ say: 'It begins with the sun, which warms the sea.' }, { say: 'Water rises as vapour that you can’t see.' }, { say: 'High up it is cold, so it turns into drops, and the drops make a cloud.' }, { say: 'The wind blows it to the mountains, and there it rains.' }, { say: 'A river takes the water back to the sea, and it all starts again.' }],
      parts: [
        { id: 'sun', is: 'thing', of: 'sun', at: [2, 1.6], size: 2.3, step: 0, cue: 'sun', label: 'Sun', tone: 'gold', more: 'All of this runs on sunlight. Without it nothing would move.' },
        { id: 'sea', is: 'thing', of: 'sea', at: [4, 7.9], size: 9, step: 0, cue: 'sea', label: 'Sea', tone: 'sky', more: 'Nearly all the water on Earth is here, and it’s salty. The vapour isn’t: the salt stays behind.' },
        { id: 'cloud', is: 'thing', of: 'cloud', at: [7.3, 1.9], size: 3.2, step: 2, cue: 'cloud', label: 'Cloud', tone: 'ink', more: 'A small white cloud weighs hundreds of tonnes. It stays up because its drops are so tiny.' },
        { id: 'hill', is: 'thing', of: 'mountain', at: [12.9, 5.1], size: 5.6, depth: 1, step: 3, cue: 'mountains', label: 'Mountains', tone: 'mint', more: 'They push the air up, where it’s colder. That’s why it rains so much there.' },
        { id: 'storm', is: 'thing', of: 'rain', at: [12.2, 1.9], size: 2.8, step: 3, cue: 'rains', label: 'Rain', tone: 'sky', more: 'A drop stays in the air for about nine days before it falls.' },
      ],
      links: [{ from: 'sea', to: 'cloud', label: 'Vapour rises', step: 1, flow: true }, { from: 'cloud', to: 'storm', label: 'Wind', step: 3, flow: true }, { from: 'hill', to: 'sea', label: 'River', step: 4, flow: true }],
    },
  },
  {
    id: 'overload', ask: [/\bprogressive overload\b/, /\bhow (?:do i|to) (?:get|become) stronger\b/, /\bhow (?:much|fast|often) (?:should i |to )?(?:add|increase) (?:the )?weights?\b/],
    scene: {
      v: 1, title: 'A little more each time', form: 'scale', example: true,
      dials: [{ id: 'start', label: 'You start with', min: 20, max: 140, step: 2.5, value: 40, unit: 'kg' }, { id: 'add', label: 'More each month', min: 1, max: 10, step: 0.5, value: 5, unit: 'kg' }],
      sums: [{ id: 'three', expr: 'start+2*add', unit: 'kg' }, { id: 'six', expr: 'start+5*add', unit: 'kg' }, { id: 'twelve', expr: 'start+11*add', unit: 'kg' }],
      steps: [{ say: 'You start with {start}, and it feels heavy.' }, { say: 'Your body gets used to it. So you add a little: {add} a month.' }, { say: 'After three months it is {three}, after six {six}.' }, { say: 'And after a year you lift {twelve}. No single step was big.' }],
      parts: [
        { id: 'm1', is: 'thing', of: 'barbell', value: 'start', label: 'Today', step: 0, cue: 'start', tone: 'ink', more: 'Pick a weight you can lift eight times with good form.' },
        { id: 'm3', is: 'thing', of: 'barbell', value: 'three', label: 'Month 3', step: 2, cue: 'three months', tone: 'sky', more: 'When you reach the top of your reps in every set, add weight.' },
        { id: 'm6', is: 'thing', of: 'barbell', value: 'six', label: 'Month 6', step: 2, cue: 'six', tone: 'mint', more: 'From here it gets slower. One more rep also counts as more.' },
        { id: 'm12', is: 'thing', of: 'barbell', value: 'twelve', label: 'Month 12', step: 3, cue: 'year', tone: 'gold', more: 'Nobody goes up every month for ever. Easy weeks are part of it.' },
      ],
    },
  },
];
