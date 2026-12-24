// Question engine: maths is generated, word magic comes from a bank.
// Levels run 1 (Year 6 core) to 5 (Year 8 to 9 stretch).
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[R(0, a.length - 1)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = R(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
const isPrime = n => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
const factorPair = n => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return [i, n / i]; return null; };
const frac = (n, d) => { const g = gcd(n, d) || 1; n /= g; d /= g; return d === 1 ? String(n) : n + '/' + d; };
const neg = n => n < 0 ? '−' + Math.abs(n) : String(n);

// Numeric question: a = answer, near = likely mistakes
function num(topic, q, a, near, why, hint, unit = '') {
  const set = new Set();
  for (const n of near) if (Number.isInteger(n) && n !== a && (a < 0 || n >= 0 || topic === 'Negative numbers')) set.add(n);
  let k = 1;
  while (set.size < 3) { for (const n of [a + k, a - k]) if (set.size < 3 && n !== a && (n >= 0 || a < 0)) set.add(n); k += Math.max(1, Math.round(Math.abs(a) / 12)); }
  return { kind: 'maths', topic, q, num: a, unit, a: neg(a) + unit, wrong: shuffle([...set]).slice(0, 3).map(n => neg(n) + unit), why, hint };
}
function frq(topic, q, n, d, near, why, hint) {
  const a = frac(n, d), set = new Set();
  for (const [x, y] of near) { const f = frac(x, y); if (f !== a && y > 0 && x > 0) set.add(f); }
  let k = 1; while (set.size < 3) { const f = frac(n + k, d + k + 1); if (f !== a) set.add(f); k++; }
  return { kind: 'maths', topic, q, a, wrong: [...set].slice(0, 3), why, hint };
}

const MATHS = [
  l => { // multiplication
    const a = l < 2 ? R(12, 19) : l < 4 ? R(13, 39) : R(34, 89), b = l < 2 ? R(6, 9) : l < 4 ? R(11, 19) : R(21, 49);
    const t = Math.floor(b / 10) * 10, u = b - t;
    return num('Multiplication', `${a} × ${b}`, a * b, [a * b + 10, a * b - a, a * b + a, a * b - 10],
      t && u ? `Split it: ${a} × ${t} = ${a * t}, and ${a} × ${u} = ${a * u}. Together that is ${a * b}.` : `${a} × ${b} = ${a * b}.`,
      t && u ? `Try ${a} × ${t} first, then add ${a} × ${u}.` : `Split ${a} into tens and ones.`);
  },
  l => { // percentages
    if (l >= 4) {
      const p = pick([10, 20, 25, 50]), o = R(3, 16) * 20, f = o * (100 + p) / 100;
      return num('Percentages', `A dragon egg's price rises by ${p}% to ${f} petals. What did it cost before?`, o, [f - f * p / 100, f - p, o + 20],
        `${f} is ${100 + p}% of the old price. ${f} ÷ ${100 + p} × 100 = ${o}. Taking ${p}% off ${f} is the classic trap, because that is ${p}% of the wrong number.`, `The new price is ${100 + p}% of the old one.`);
    }
    const p = l < 2 ? pick([10, 20, 25, 50, 75]) : pick([5, 15, 30, 35, 45, 65]), n = R(3, 15) * 20;
    return num('Percentages', `What is ${p}% of ${n}?`, n * p / 100, [n * p / 100 + n / 10, n * p / 10, n - n * p / 100, n / p],
      `10% of ${n} is ${n / 10}. Build ${p}% from that to get ${n * p / 100}.`, `10% of ${n} is ${n / 10}.`);
  },
  l => { // fractions
    if (l < 3) {
      const d = R(3, 9), n = R(2, d - 1), m = R(3, 12);
      return num('Fractions', `${n}/${d} of the ${d * m} lanterns are lit. How many is that?`, n * m, [m, d * m - n * m, n * m + m],
        `${d * m} ÷ ${d} = ${m}, so each part is ${m}. Take ${n} of them: ${n * m}.`, `Divide by ${d} first.`);
    }
    const b = R(2, 7), d = pick([3, 4, 5, 6, 7, 8].filter(x => x !== b)), a = R(1, b - 1) || 1, c = R(1, d - 1);
    if (l < 5) return frq('Fractions', `${a}/${b} + ${c}/${d}  (simplest form)`, a * d + c * b, b * d, [[a + c, b + d], [a + c, b * d], [a * d + c * b + 1, b * d], [a * c, b * d]],
      `Use a common denominator of ${b * d}: ${a * d}/${b * d} + ${c * b}/${b * d} = ${frac(a * d + c * b, b * d)}.`, `Turn both into parts out of ${b * d}.`);
    return frq('Fractions', `${a}/${b} ÷ ${c}/${d}  (simplest form)`, a * d, b * c, [[a * c, b * d], [b * c, a * d], [a * d + 1, b * c], [a * d, b * c + 1]],
      `Dividing by ${c}/${d} is the same as multiplying by ${d}/${c}. In simplest form that is ${frac(a * d, b * c)}.`, `Flip the second fraction and multiply.`);
  },
  l => { // algebra
    const x = R(2, 12);
    if (l < 3) { const a = R(2, 7), b = R(2, 15); return num('Algebra', `${a}x + ${b} = ${a * x + b}. Find x.`, x, [x + 1, x - 1, a * x, x + b], `Take ${b} from both sides: ${a}x = ${a * x}. Divide by ${a}: x = ${x}.`, `Undo the + ${b} first.`); }
    if (l < 5) { const c = R(1, 4), a = c + R(2, 5), d = R(1, 12), e = (a - c) * x + d; return num('Algebra', `${a}x + ${d} = ${c === 1 ? '' : c}x + ${e}. Find x.`, x, [x + 1, x + 2, x - 1], `Take ${c === 1 ? '' : c}x from both sides: ${a - c}x + ${d} = ${e}. So ${a - c}x = ${e - d} and x = ${x}.`, `Gather the x terms on one side.`); }
    const a = R(2, 5), b = R(1, 6), c = R(2, 9), t = a * (x + b) - c;
    return num('Algebra', `${a}(x + ${b}) − ${c} = ${t}. Find x.`, x, [x + b, x - 1, x + 1], `Add ${c}: ${a}(x + ${b}) = ${t + c}. Divide by ${a}: x + ${b} = ${x + b}. So x = ${x}.`, `Add ${c} to both sides first.`);
  },
  l => { // sequences
    if (l < 3) { const s = R(2, 20), d = R(4, 13); return num('Sequences', `${[0, 1, 2, 3].map(i => s + i * d).join(', ')}, … What comes next?`, s + 4 * d, [s + 5 * d, s + 4 * d + 1, s + 3 * d + 2], `The gap is always ${d}, so add ${d} to ${s + 3 * d}.`, `Look at the gaps.`); }
    if (l < 4) { const s = R(1, 9), g = R(2, 4); const t = [s]; for (let i = 1; i < 6; i++) t.push(t[i - 1] + g + i - 1); return num('Sequences', `${t.slice(0, 5).join(', ')}, … What comes next?`, t[5], [t[5] - 1, t[5] + 1, t[4] + g], `The gaps grow by one each time: ${t.slice(1, 6).map((v, i) => v - t[i]).join(', ')}.`, `The gaps are changing too.`); }
    const a = R(3, 9), b = R(1, 8), n = pick([20, 25, 30, 50]);
    return num('Sequences', `A sequence begins ${[1, 2, 3, 4].map(i => a * i + b).join(', ')}, … What is the ${n}th term?`, a * n + b, [a * n, a * (n - 1) + b, a * (n + 1) + b], `It goes up in ${a}s, so the rule is ${a}n + ${b}. When n = ${n}: ${a * n} + ${b} = ${a * n + b}.`, `Find a rule using ${a} × n.`);
  },
  l => { // negatives
    const a = R(3, 12), b = R(4, 14);
    if (l < 3) return num('Negative numbers', `The temperature is ${neg(-a)}°C. It falls by ${b} degrees. What is it now?`, -a - b, [b - a, a - b, a + b, -a - b + 2], `Falling moves further below zero: ${neg(-a)} − ${b} = ${neg(-a - b)}.`, `Picture a number line.`, '°C');
    if (l < 4) return num('Negative numbers', `${neg(-a)} − (${neg(-b)})`, b - a, [-a - b, a + b, a - b], `Subtracting a negative is the same as adding: ${neg(-a)} + ${b} = ${neg(b - a)}.`, `Two minus signs side by side become a plus.`);
    const c = R(2, 6), d = R(3, 9), e = R(2, 9); return num('Negative numbers', `${neg(-c)} × ${neg(-d)} − ${c * d + e}`, -e, [e, -2 * c * d - e, -e - 1, -e + 1], `${neg(-c)} × ${neg(-d)} = ${c * d}, because two negatives multiply to a positive. Then ${c * d} − ${c * d + e} = ${neg(-e)}.`, `Two negatives multiplied make a positive.`);
  },
  l => { // powers and order of operations
    if (l < 3) { const a = R(3, 12), b = R(2, 9), c = R(3, 9); return num('Order of operations', `${a} + ${b} × ${c}`, a + b * c, [(a + b) * c, a * b + c, a + b + c], `Multiply first: ${b} × ${c} = ${b * c}. Then add ${a}.`, `Which operation goes first?`); }
    if (l < 5) { const a = R(4, 12), b = R(2, 5), c = R(2, 9); return num('Powers and roots', `${a}² − ${b}³ + ${c}`, a * a - b ** 3 + c, [2 * a - 3 * b + c, a * a - 3 * b + c, a * a - b ** 3 - c], `${a}² = ${a * a} and ${b}³ = ${b ** 3}. So ${a * a} − ${b ** 3} + ${c} = ${neg(a * a - b ** 3 + c)}.`, `b³ means b × b × b, not b × 3.`); }
    const [x, y, z] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]]);
    return num('Powers and roots', `√(${x}² + ${y}²)`, z, [x + y, z + 1, z - 1], `${x * x} + ${y * y} = ${z * z}, and √${z * z} = ${z}. This is Pythagoras at work.`, `Work inside the root first.`);
  },
  l => { // ratio
    const a = R(1, 5), b = pick([2, 3, 4, 5, 7].filter(x => x !== a)), m = R(3, 9);
    if (l < 4) return num('Ratio', `${(a + b) * m} acorns are shared in the ratio ${a}:${b}. How many are in the ${b > a ? 'larger' : 'smaller'} share?`, b * m, [a * m, (a + b) * m / 2, b * m + m], `${a} + ${b} = ${a + b} parts. Each part is ${m}, so ${b} parts is ${b * m}.`, `How many equal parts are there altogether?`);
    const hi = Math.max(a, b), lo = Math.min(a, b);
    return num('Ratio', `Moss and Fern split some acorns ${hi}:${lo}. Moss gets ${(hi - lo) * m} more than Fern. How many acorns are there altogether?`, (hi + lo) * m, [hi * m, (hi - lo) * m * 2, lo * m], `The difference is ${hi - lo} part${hi - lo > 1 ? 's' : ''}, worth ${(hi - lo) * m}, so one part is ${m}. There are ${hi + lo} parts: ${(hi + lo) * m}.`, `How many parts is the difference?`);
  },
  l => { // angles
    if (l < 3) { const a = R(5, 16) * 5, b = R(5, 16) * 5; return num('Angles', `Two angles of a triangle are ${a}° and ${b}°. What is the third?`, 180 - a - b, [360 - a - b, a + b, 190 - a - b, 90], `A triangle's angles total 180°. 180 − ${a} − ${b} = ${180 - a - b}.`, `A triangle's angles always total 180°.`, '°'); }
    if (l < 5) { const v = R(4, 16) * 10; return num('Angles', `An isosceles triangle has a ${v}° angle between its two equal sides. How big is each of the other angles?`, (180 - v) / 2, [180 - v, v, 90 - v / 4], `180 − ${v} = ${180 - v}, shared equally between two angles: ${(180 - v) / 2}°.`, `The other two angles are equal.`, '°'); }
    const n = pick([5, 6, 8, 9, 10, 12]); return num('Angles', `How big is each interior angle of a regular ${n}-sided shape?`, 180 - 360 / n, [360 / n, 180, 180 - 360 / n + 10, 120], `Each exterior angle is 360 ÷ ${n} = ${360 / n}°. Interior is 180 − ${360 / n} = ${180 - 360 / n}°.`, `Exterior angles always total 360°.`, '°');
  },
  l => { // area
    const w = R(4, 12), h = R(5, 14);
    if (l < 3) return num('Area and perimeter', `A rectangular garden has an area of ${w * h} m² and is ${w} m wide. What is its perimeter?`, 2 * (w + h), [w + h, w * h, 2 * w + h], `Length = ${w * h} ÷ ${w} = ${h}. Perimeter = 2 × (${w} + ${h}) = ${2 * (w + h)}.`, `Find the length first.`, ' m');
    const a = R(3, 9), b = a + R(1, 4) * 2, k = R(2, 6) * 2; return num('Area and perimeter', `A trapezium has parallel sides of ${a} cm and ${b} cm, and a height of ${k} cm. What is its area?`, (a + b) / 2 * k, [(a + b) * k, a * b, a * b * k / 2, a * k], `Average the parallel sides: ${(a + b) / 2}. Times the height, ${k}, gives ${(a + b) / 2 * k}.`, `Average the two parallel sides.`, ' cm²');
  },
  l => { // mean
    const m = R(6, 20), a = R(1, 5), b = R(1, 5), v = [m - a, m + b, m + a, m - b];
    if (l < 3) return num('Averages', `What is the mean of ${v.slice(0, 2).join(', ')}, ${v[2]} and ${v[3]}?`, m, [m + 1, m - 1, 4 * m], `The total is ${4 * m}. Divided by 4, that is ${m}.`, `Total, then divide by how many.`);
    const k = m + R(1, 4), x = 5 * k - 4 * m; return num('Averages', `Four scores have a mean of ${m}. After a fifth score the mean is ${k}. What was the fifth score?`, x, [k, k + (k - m), 5 * k - m, x - 1], `Four scores total ${4 * m}. Five scores total ${5 * k}. The difference is ${x}.`, `Turn each mean back into a total.`);
  },
  l => { // probability
    const a = R(2, 5), b = R(2, 6), t = a + b;
    if (l < 4) return frq('Probability', `A pouch holds ${a} silver and ${b} gold keys. You draw one without looking. What is the chance it is silver?`, a, t, [[a, b], [b, t], [1, a], [a + 1, t]], `${a} of the ${t} keys are silver: ${frac(a, t)}.`, `Count every key for the bottom number.`);
    return frq('Probability', `A pouch holds ${a} silver and ${b} gold keys. You draw two and keep both. What is the chance both are silver?`, a * (a - 1), t * (t - 1), [[a * a, t * t], [a, t], [2, t], [a - 1, t]], `First silver: ${a}/${t}. Then ${a - 1} silver remain out of ${t - 1}. Multiply: ${frac(a * (a - 1), t * (t - 1))}.`, `The second draw has one key fewer.`);
  },
  l => { // HCF / LCM
    const g = R(2, l < 3 ? 6 : 12), [x, y] = pick([[2, 3], [3, 4], [3, 5], [4, 5], [5, 6], [2, 7], [4, 7]]);
    if (l % 2) return num('Factors and multiples', `What is the highest common factor of ${g * x} and ${g * y}?`, g, [g * 2, g * x * y, g + 1, x], `${g * x} = ${g} × ${x} and ${g * y} = ${g} × ${y}. Nothing larger divides both.`, `The answer must divide the difference, ${g * (y - x)}.`);
    return num('Factors and multiples', `Two bells ring together. One rings every ${g * x} minutes, the other every ${g * y}. After how many minutes do they next ring together?`, g * x * y, [g * x * g * y, g * (x + y), g * x * y * 2, g], `You need the lowest common multiple of ${g * x} and ${g * y}, which is ${g * x * y}.`, `List multiples of ${g * y}.`);
  },
  l => { // speed
    const s = R(3, 14) * 4, q = l < 3 ? R(2, 5) * 4 : pick([3, 5, 6, 7, 9, 10]), d = s * q / 4;
    const hr = Math.floor(q / 4), mn = q % 4 * 15, tm = [hr ? hr + ' hour' + (hr > 1 ? 's' : '') : '', mn ? mn + ' minutes' : ''].filter(Boolean).join(' ');
    return num('Speed and time', `A griffin flies ${d} miles in ${tm}. What is its average speed in mph?`, s, [d * 2, s + 4, s - 4, s + 8], `${q % 4 ? `${tm} is ${q / 4} hours. ` : ''}${d} ÷ ${q / 4} = ${s} mph.`, `Write the time in hours: ${q / 4}.`, ' mph');
  },
];
let lastTopics = [];
function mathsQ(l) { if (l < 1) { let e; do e = R(0, EASY.length - 1); while (e === mathsQ.last); mathsQ.last = e; return EASY[e](); } let i, n = 0; do i = R(0, MATHS.length - 1); while (lastTopics.includes(i) && n++ < 30); lastTopics.push(i); if (lastTopics.length > 6) lastTopics.shift(); return MATHS[i](Math.max(1, Math.min(5, l))); }

// [level, topic, question, answer, wrong, wrong, wrong, explanation]
const WORDS = [
  [1,'Vocabulary','What does "reluctant" mean?','Unwilling','Exhausted','Grateful','Talkative','From Latin reluctari, to struggle against.'],
  [1,'Vocabulary','Which word is closest to "immense"?','Vast','Sudden','Ancient','Delicate','Immense literally means "not measurable".'],
  [1,'Vocabulary','"The path was treacherous." What was the path like?','Dangerous in ways you might not notice','Long and dull','Beautiful','Newly built','Treacherous is related to treachery, or betrayal.'],
  [1,'Figurative language','"The wind clawed at the shutters." What technique is this?','Personification','Simile','Rhyme','Onomatopoeia','The wind is given the actions of a living thing.'],
  [1,'Figurative language','Which of these is a simile?','Her laugh was like bells','Her laugh was a bell','The bells laughed','Bells, bells, bells','A simile compares using like or as.'],
  [1,'Grammar','Which sentence is punctuated correctly?',"The wolves' eyes shone (many wolves).","The wolve's eyes shone (many wolves).","The wolfs' eyes shone (many wolves).","The wolves eyes' shone (many wolves).",'The plural is wolves, and the apostrophe follows it.'],
  [2,'Vocabulary','What does "luminous" mean?','Giving off light','Very large','Made of glass','Hard to see','From Latin lumen, light. Illuminate is a cousin.'],
  [2,'Vocabulary','If someone is "candid", they are…','Honest and open','Sweet-natured','Easily fooled','Secretive','Candid shares a root with candle: clear and bright.'],
  [2,'Vocabulary','Which word means the opposite of "scarce"?','Plentiful','Frightening','Rare','Careful','Scarce means there is not enough.'],
  [2,'Vocabulary','"He gave a wistful smile." How does he feel?','Sad and longing','Furious','Proud','Mischievous','Wistful holds both longing and a little sorrow.'],
  [2,'Word roots','"Chron" means time. So what is a chronicle?','A record of events in time order','A coloured stone','A kind of clock tower','A sudden illness','Chronological and synchronise share the root.'],
  [2,'Word roots','"Bene" means good. What is a benefactor?','Someone who helps others','Someone who builds factories','A well-made fact','A rival','Bene (good) plus factor (doer). A malefactor is the reverse.'],
  [2,'Word roots','"Sub" means under. What does "subterranean" mean?','Beneath the ground','Under water','Less than usual','Nearly round','Terra means earth.'],
  [2,'Figurative language','"The city was a beehive at noon." What does the metaphor suggest?','It was busy and crowded','It was full of honey','It was dangerous','It was round','A metaphor says one thing is another, to share a quality.'],
  [2,'Grammar','Which word is the adverb? "The old fox crept silently past."','silently','old','crept','past','It describes how the fox crept.'],
  [2,'Grammar','Which sentence uses the passive voice?','The gate was opened by the giant.','The giant opened the gate.','The giant was opening the gate.','Open the gate, giant!','In the passive, the subject has the action done to it.'],
  [2,'Analogies','Page is to book as petal is to…','flower','garden','leaf','read','Each is one part of the larger thing.'],
  [2,'Reading between the lines','"Mira checked the window a fourth time, then straightened the already straight cushions." How does Mira feel?','Anxious, waiting for someone','Bored with tidying','Angry about the mess','Sleepy','The repeated and pointless actions show nerves.'],
  [3,'Vocabulary','What does "ephemeral" mean?','Lasting a very short time','Like a ghost','Extremely expensive','Written by hand','From Greek, "lasting a day". Mayflies are ephemeral.'],
  [3,'Vocabulary','A "tenacious" climber is one who…','refuses to give up','is very tall','fears heights','climbs alone','From Latin tenere, to hold on.'],
  [3,'Vocabulary','What does "ominous" mean?','Hinting that something bad is coming','Seeing everything','Silent','Extremely old','From omen. Do not mix it up with omniscient.'],
  [3,'Vocabulary','If two accounts are "ambiguous", they…','can be understood in more than one way','agree perfectly','are written down','are lies','Ambi means both, as in ambidextrous.'],
  [3,'Vocabulary','Which word best fits? "Her ___ explanation left no room for doubt."','lucid','murky','tentative','rambling','Lucid means clear, from Latin lux, light.'],
  [3,'Word roots','"Omni" means all. An omniscient narrator…','knows everything in the story','tells several stories','is a character in the story','never speaks','Omni (all) plus scient (knowing), like science.'],
  [3,'Word roots','"Voc" means call or voice. What does "revoke" mean?','To call back or cancel','To speak loudly','To awaken','To repeat','Re (back) plus vocare (to call).'],
  [3,'Word roots','Which word comes from the root meaning "to write"?','inscription','inspection','instruction','intuition','Scrib and script mean write, as in scribble.'],
  [3,'Figurative language','"The silence was deafening." What is this called?','An oxymoron','Alliteration','A simile','A pun','Two ideas that seem to contradict are placed together.'],
  [3,'Figurative language','A story opens with a cracked mirror, and later a friendship breaks. What is the mirror doing?','Foreshadowing','Rhyming','Exaggerating','Concluding','Foreshadowing plants a hint of what will come.'],
  [3,'Grammar','Which is correct?','Neither of the wolves was afraid.','Neither of the wolves were afraid.','Neither of the wolf was afraid.','Neither the wolves was afraid.','In formal English, neither is singular: neither one was afraid.'],
  [3,'Grammar','Where does the semicolon belong? "The door closed ___ nobody had touched it."','The door closed; nobody had touched it.','The door; closed nobody had touched it.','The door closed nobody; had touched it.','The; door closed nobody had touched it.','A semicolon joins two complete, related sentences.'],
  [3,'Analogies','Whisper is to shout as drizzle is to…','downpour','cloud','umbrella','puddle','The second is a much stronger version of the first.'],
  [3,'Reading between the lines','"\'What a delightful gift,\' said Aunt Prue, placing it in the cupboard beside all the others." What does Aunt Prue really think?','She does not like it','She loves it','She is saving it for a party','She has lost it','Her actions contradict her words.'],
  [4,'Vocabulary','What does "magnanimous" mean?','Generous, especially to a rival','Extremely large','Attracted to metal','Easily angered','Magnus (great) plus animus (spirit): great-spirited.'],
  [4,'Vocabulary','A "capricious" ruler is…','unpredictable and quick to change','cruel but fair','fond of goats','careful with money','Caprice means a sudden whim.'],
  [4,'Vocabulary','What does "to placate" mean?','To calm someone who is angry','To put in position','To cover with metal','To deceive','It shares a root with placid.'],
  [4,'Vocabulary','Which word means "keeping few words"?','laconic','loquacious','garrulous','verbose','The Spartans of Laconia were famous for short replies. The other three mean talkative.'],
  [4,'Vocabulary','"His nonchalance was convincing, but his knuckles were white." What does nonchalance mean?','Appearing calm and unconcerned','Rudeness','Bravery','Strength','The white knuckles reveal the calm is an act.'],
  [4,'Word roots','"Mal" means bad and "vol" means to wish. A malevolent creature…','wishes harm on others','flies badly','is unwell','has a poor memory','Its opposite is benevolent.'],
  [4,'Word roots','"Path" means feeling. What does "apathy" mean?','A lack of interest or feeling','A shared feeling','A strong dislike','A winding route','A means without. Compare empathy and antipathy.'],
  [4,'Word roots','"Loqu" means speak. What is a soliloquy?','A speech a character makes alone','A quiet song','A conversation between two','A solution to a riddle','Solus (alone) plus loqui (speak).'],
  [4,'Figurative language','A fire station burns down. Which word fits best?','Irony','Metaphor','Hyperbole','Assonance','Situational irony is the opposite of what you would expect.'],
  [4,'Grammar','Which sentence uses the subjunctive?','If I were a wolf, I would sing.','When I was a wolf, I sang.','I am a wolf who sings.','Was I a wolf, singing?','"If I were" imagines something that is not real.'],
  [4,'Grammar','Which sentence has a dangling modifier?','Running for the gate, my hat fell off.','Running for the gate, I lost my hat.','My hat fell off as I ran for the gate.','I ran for the gate and lost my hat.','It accidentally says the hat was running.'],
  [4,'Analogies','Cartographer is to map as lexicographer is to…','dictionary','law','library','lecture','A lexicographer compiles dictionaries.'],
  [4,'Reading between the lines','"The king praised the cook\'s honesty, and asked the guard to see that the cook was honest somewhere further away." What has happened?','The cook has been banished for speaking plainly','The cook has been promoted','The cook has lied','The guard is in trouble','The polite words disguise a punishment.'],
  [5,'Vocabulary','What does "equivocate" mean?','To speak vaguely so as to avoid the truth','To make equal','To call to mind','To shout in unison','Equi (equal) plus voc (voice): speaking in two voices.'],
  [5,'Vocabulary','Which word means "present everywhere"?','ubiquitous','unanimous','obsolete','itinerant','From Latin ubique, everywhere.'],
  [5,'Vocabulary','What does "inexorable" mean?','Impossible to stop','Impossible to explain','Impossible to forgive','Impossible to find','It describes something no pleading can halt, like the tide.'],
  [5,'Vocabulary','A "sagacious" wolf is…','wise and shrewd','fierce and hungry','old and weary','proud and vain','Sagacious is related to sage, a wise person.'],
  [5,'Word roots','"Anachronism" comes from ana (against) and chron (time). Which is one?','A knight checking her wristwatch','A clock running slow','A story told backwards','A very old castle','It is something placed in the wrong time.'],
  [5,'Figurative language','"All hands on deck." Here "hands" means sailors. What is this called?','Synecdoche','Simile','Personification','Alliteration','A part (the hands) stands for the whole (the sailor).'],
  [5,'Reading between the lines','A narrator insists, three times on one page, that they are perfectly calm. What should a careful reader suspect?','The narrator is unreliable','The author forgot','The story is a comedy','The narrator is asleep','Protesting too much is a classic sign of an unreliable narrator.'],
  [5,'Analogies','Prologue is to epilogue as dawn is to…','dusk','sun','morning','midnight','One opens and the other closes.'],
];
function wordQ(l, seen) {
  let best = null, bs = 1e9;
  for (const i of shuffle(WORDS.map((_, i) => i))) { const s = Math.abs(WORDS[i][0] - l) + (seen[i] || 0) * 3; if (s < bs) { bs = s; best = i; } }
  seen[best] = (seen[best] || 0) + 1;
  const w = WORDS[best];
  return { kind: 'words', topic: w[1], q: w[2], a: w[3], wrong: w.slice(4, 7), why: w[7], hint: null };
}
// Word winds: [word, clue about its parts, answer, wrong, wrong]
const WINDS = [
  ['circumspect','circum = around, spect = look','Cautious','Circular','Famous'],
  ['malediction','mal = bad, dict = speak','A curse','A sickness','A mistake'],
  ['introvert','intro = inward, vert = turn','Quiet, inward-looking','A sharp bend','A new arrival'],
  ['incredulous','in = not, cred = believe','Disbelieving','Amazing','Dishonest'],
  ['translucent','trans = through, luc = light','Lets light through','Moves quickly','Very bright'],
];
// Riddles: [question, accepted answers, hint]
const RIDDLES = {
  hollow: ['I have cities but no houses, forests but no trees, and rivers but no water. What am I?', ['map', 'atlas'], 'Travellers fold me.'],
  frost: ['The more of me you take, the more you leave behind. What am I?', ['footsteps', 'footstep', 'steps', 'step', 'footprints', 'footprint'], 'Look behind you in the snow.'],
  cloud: ['I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?', ['echo'], 'Shout into a canyon.'],
  moon: ['I am not alive, yet I grow. I have no lungs, yet I need air. I have no mouth, yet water kills me. What am I?', ['fire', 'flame', 'flames'], 'You would want me on a cold night.'],
};
